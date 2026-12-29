import { useEffect, useRef, useState, type FormEvent } from 'react'
import { approve, reject, type PendingRequest, type Run } from '../api'
import { Barrier } from '../Barrier'
import { argumentsOf, clock, describe, reveal, secondsLeft, time } from '../requests'
import { Result } from '../Result'
import type { Loaded } from '../useApi'

type Outcome = { request: PendingRequest; run: Run | null } // No run: it was refused

export function Waiting({ pending, mayDecide }: { pending: Loaded<PendingRequest[]>; mayDecide: boolean }) {
  const [now, setNow] = useState(Date.now)
  const [chosen, setChosen] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <Result from={pending}>
      {(all) => {
        const list = all.filter((item) => item.nonce !== outcome?.request.nonce && secondsLeft(item.expires_at, now) > 0)
        const request = list.find((item) => item.nonce === chosen) ?? list[0]
        return (
          <div className="desk">
            <section className="queue" aria-label="Requests that are waiting">
              <h2>{list.length ? `${list.length} waiting` : 'Nothing waiting'}</h2>
              <ul>
                {list.map((item) => (
                  <li key={item.nonce}>
                    <button
                      type="button"
                      aria-current={!outcome && item === request}
                      onClick={() => { setChosen(item.nonce); setOutcome(null) }}
                    >
                      <strong>{reveal(describe(item))}</strong>
                      <span>{clock(secondsLeft(item.expires_at, now))} left</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            {outcome ? (
              <Decided outcome={outcome} more={list.length > 0} onNext={() => setOutcome(null)} />
            ) : request ? (
              <Request
                key={request.nonce}
                request={request}
                now={now}
                mayDecide={mayDecide}
                onDecided={(run) => { setOutcome({ request, run }); pending.reload() }}
              />
            ) : (
              <section className="request">
                <Barrier />
                <h1>No requests</h1>
                <p className="lead">When an agent asks for a change to the cluster, it stops here and waits for you.</p>
              </section>
            )}
          </div>
        )
      }}
    </Result>
  )
}

interface RequestProps {
  request: PendingRequest
  now: number
  mayDecide: boolean
  onDecided: (run: Run | null) => void
}

function Request({ request, now, mayDecide, onDecided }: RequestProps) {
  const [working, setWorking] = useState<'run' | 'refuse' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const refusal = useRef<HTMLDialogElement>(null)
  const left = secondsLeft(request.expires_at, now)
  const args = argumentsOf(request.payload)

  async function decide(kind: 'run' | 'refuse', act: () => Promise<Run | null>) {
    setWorking(kind)
    setError(null)
    try {
      onDecided(await act())
    } catch (reason) {
      setError((reason as Error).message)
      setWorking(null)
      refusal.current?.close()
    }
  }

  function refuse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reason = String(new FormData(event.currentTarget).get('reason')).trim()
    decide('refuse', async () => { await reject(request.nonce, reason); return null })
  }

  return (
    <section className="request">
      <Barrier />
      <h1>{reveal(describe(request))}?</h1>
      <p className="lead">An agent asked for this at {time(request.created_at).toLocaleTimeString('en-GB')}. Unless you decide, it is dropped in {clock(left)}.</p>

      {error && <p className="problem" role="alert">{error}</p>}
      {mayDecide ? (
        <p className="actions">
          <button type="button" className="button run" disabled={!!working} onClick={() => decide('run', () => approve(request))}>
            {working === 'run' ? 'Running' : 'Let it run'}
          </button>
          <button type="button" className="button refuse" disabled={!!working} onClick={() => refusal.current?.showModal()}>Refuse</button>
        </p>
      ) : (
        <p className="problem">You can look, but only an approver or an administrator can decide.</p>
      )}

      <h2>What it would do</h2>
      <dl className="arguments">
        <div><dt>Tool</dt><dd>{reveal(request.tool)}</dd></div>
        {args?.map(([name, value]) => (
          <div key={name}><dt>{reveal(name)}</dt><dd>{value.includes('\n') ? <pre>{reveal(value)}</pre> : reveal(value)}</dd></div>
        ))}
      </dl>
      <details open={!args}>
        <summary>Exactly what is sent</summary>
        <pre>{reveal(request.payload)}</pre>
        <p>SHA-256 <code>{request.payload_hash}</code></p>
      </details>

      <dialog ref={refusal} aria-label="Refuse this request">
        <form className="fields" onSubmit={refuse}>
          <h2>Refuse this request?</h2>
          <label>Reason, for the record (optional) <input name="reason" maxLength={500} /></label>
          <p className="actions">
            <button className="button refuse" disabled={!!working}>{working === 'refuse' ? 'Refusing' : 'Refuse'}</button>
            <button type="button" className="button quiet" onClick={() => refusal.current?.close()}>Go back</button>
          </p>
        </form>
      </dialog>
    </section>
  )
}

function Decided({ outcome: { request, run }, more, onNext }: { outcome: Outcome; more: boolean; onNext: () => void }) {
  return (
    <section className="request" role="status">
      <Barrier open={run !== null} />
      <h1>{run === null ? 'Refused' : run.ok ? 'It ran' : 'It was sent, but failed'}</h1>
      <p className="lead">{reveal(describe(request))}{run === null && '. It can never run now.'}</p>
      {run?.answer && (
        <>
          <h2>What the cluster answered</h2>
          <pre>{reveal(run.answer)}</pre>
        </>
      )}
      {more && <p className="actions"><button type="button" className="button" onClick={onNext}>Next request</button></p>}
    </section>
  )
}
