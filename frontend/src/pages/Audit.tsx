import { useState } from 'react'
import { listAudit } from '../api'
import { dateTime, eventName, reveal } from '../requests'
import { Result } from '../Result'
import { useApi } from '../useApi'

const STEP = 50

export function Audit() {
  const events = useApi(listAudit)
  const [words, setWords] = useState('')
  const [limit, setLimit] = useState(STEP)
  return (
    <>
      <h1>Audit log</h1>
      <Result from={events}>
        {(all) => {
          const wanted = words.toLowerCase().trim()
          const list = all.filter((event) => `${eventName(event.event_type)} ${event.actor} ${JSON.stringify(event.details)}`.toLowerCase().includes(wanted))
          return (
            <>
              <input type="search" value={words} onChange={(event) => { setWords(event.target.value); setLimit(STEP) }} placeholder="Search events, people and IDs" aria-label="Search the audit log" />
              <p role="status">{list.length} {list.length === 1 ? 'event' : 'events'}</p>
              <ul className="log audit">
                {list.slice(0, limit).map((event) => (
                  <li key={event.event_id}>
                    <time>{dateTime(event.recorded_at)}</time>
                    <details>
                      <summary>{eventName(event.event_type)}</summary>
                      <pre>{reveal(JSON.stringify(event.details, null, 2))}</pre>
                    </details>
                    <span>{event.actor ?? 'Veto Ops'}</span>
                  </li>
                ))}
              </ul>
              {list.length > limit && <button type="button" className="button quiet" onClick={() => setLimit(limit + STEP)}>Show {Math.min(STEP, list.length - limit)} more</button>}
            </>
          )
        }}
      </Result>
    </>
  )
}
