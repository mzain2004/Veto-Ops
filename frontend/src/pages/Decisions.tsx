import { listDecisions, type Decision } from '../api'
import { dateTime, describe, reveal } from '../requests'
import { Result } from '../Result'
import { useApi } from '../useApi'

const OUTCOMES: Record<Decision['outcome'], string> = {
  rejected: 'Refused',
  completed: 'Ran',
  failed: 'Failed',
  approved: 'Approved',
  executing: 'Running',
}

export function Decisions() {
  const decisions = useApi(listDecisions, 10)
  return (
    <>
      <h1>Decisions</h1>
      <Result from={decisions}>
        {(list) => list.length ? (
          <ul className="log">
            {list.map((item) => (
              <li key={item.approval_id}>
                <span className={`outcome ${item.outcome}`}>{OUTCOMES[item.outcome]}</span>
                <div>
                  <strong>{reveal(describe(item))}</strong>
                  {item.reason && <p>{item.reason}</p>}
                </div>
                <span>{item.decided_by}</span>
                <time>{dateTime(item.decided_at)}</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="lead">Nobody has decided anything yet. Approved and refused requests will be listed here.</p>
        )}
      </Result>
    </>
  )
}
