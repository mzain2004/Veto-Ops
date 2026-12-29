import { useState, type FormEvent } from 'react'
import { addOperator, listOperators, removeOperator, type Me, type Operator, type Role } from '../api'
import { dateTime } from '../requests'
import { Result } from '../Result'
import { useApi } from '../useApi'

const ROLES: Record<Role, string> = {
  viewer: 'Viewer: can only look',
  approver: 'Approver: can also decide',
  administrator: 'Administrator: can also manage operators',
}

// The proxy finds the operator faster when the key starts with the username
const newKey = (username: string) => `${username}.${[...crypto.getRandomValues(new Uint8Array(24))].map((byte) => byte.toString(16).padStart(2, '0')).join('')}`

export function Operators({ me }: { me: Me }) {
  const operators = useApi(listOperators)
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState<{ name: string; key: string } | null>(null)

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const field = (name: string) => String(new FormData(form).get(name)).trim()
    const key = newKey(field('username'))
    setError(null)
    setAdded(null)
    try {
      const operator = await addOperator({ username: field('username'), display_name: field('display_name'), email: field('email'), role: field('role') as Role, api_key: key })
      setAdded({ name: operator.display_name, key })
      form.reset()
      operators.reload()
    } catch (reason) {
      setError((reason as Error).message)
    }
  }

  async function remove(operator: Operator) {
    if (!window.confirm(`Remove ${operator.display_name}? Their key stops working at once.`)) return
    setError(null)
    try {
      await removeOperator(operator.id)
      operators.reload()
    } catch (reason) {
      setError((reason as Error).message)
    }
  }

  return (
    <>
      <h1>Operators</h1>
      {error && <p className="problem" role="alert">{error}</p>}
      <Result from={operators}>
        {(list) => (
          <ul className="log operators">
            {list.map((operator) => (
              <li key={operator.id}>
                <strong>{operator.display_name}</strong>
                <span>{operator.username}, {operator.role}{!operator.active && ', turned off'}</span>
                <span>{operator.last_login ? `Last used ${dateTime(operator.last_login)}` : 'Never signed in'}</span>
                {operator.id !== me.id && <button type="button" className="link" onClick={() => remove(operator)}>Remove</button>}
              </li>
            ))}
          </ul>
        )}
      </Result>
      <h2>Add an operator</h2>
      <form className="fields row" onSubmit={add}>
        <label>Full name <input name="display_name" required maxLength={100} /></label>
        <label>Username <input name="username" required minLength={3} maxLength={50} autoComplete="off" /></label>
        <label>Email <input name="email" type="email" required /></label>
        <label>Role
          <select name="role" defaultValue="viewer">
            {Object.entries(ROLES).map(([role, text]) => <option key={role} value={role}>{text}</option>)}
          </select>
        </label>
        <button className="button">Add operator</button>
      </form>
      {added && (
        <p className="key" role="status">
          Give {added.name} this key. It is shown only once: <code>{added.key}</code>
        </p>
      )}
    </>
  )
}
