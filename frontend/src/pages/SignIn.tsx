import { useState, type FormEvent } from 'react'
import { Barrier } from '../Barrier'

export function SignIn({ error, onKey }: { error: string | null; onKey: (key: string) => Promise<void> }) {
  const [working, setWorking] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const key = String(new FormData(event.currentTarget).get('key')).trim()
    setWorking(true)
    await onKey(key)
    setWorking(false)
  }

  return (
    <main className="sign-in">
      <Barrier />
      <h1>Veto Ops</h1>
      <p className="lead">AI agents ask for changes to your cluster. Nothing runs until a person lets it through.</p>
      <form className="fields" onSubmit={submit}>
        <label>API key <input name="key" type="password" required autoComplete="current-password" autoFocus /></label>
        <button className="button" disabled={working}>{working ? 'Signing in' : 'Sign in'}</button>
      </form>
      {error && <p className="problem" role="alert">{error}</p>}
      <p>An administrator can make a key for you on the Operators page.</p>
    </main>
  )
}
