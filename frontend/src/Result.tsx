import type { ReactNode } from 'react'
import type { Loaded } from './useApi'

/** Shows the wait, the failure or the result of useApi. */
export function Result<T>({ from, children }: { from: Loaded<T>; children: (data: T) => ReactNode }) {
  return (
    <>
      {from.error && (
        <p className="problem" role="alert">
          {from.error} <button type="button" onClick={from.reload}>Try again</button>
        </p>
      )}
      {from.data ? children(from.data) : !from.error && <p role="status">Loading</p>}
    </>
  )
}
