import { useCallback, useEffect, useState } from 'react'

export interface Loaded<T> {
  data: T | null
  error: string | null
  reload: () => void
}

/** Loads something, and loads it again every few seconds if asked to. */
export function useApi<T>(load: () => Promise<T>, everySeconds = 0): Loaded<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [turn, setTurn] = useState(0)
  const reload = useCallback(() => setTurn((count) => count + 1), [])

  useEffect(() => {
    let current = true
    load().then(
      (result) => {
        if (!current) return
        setData(result)
        setError(null)
      },
      (reason: Error) => current && setError(reason.message),
    )
    return () => {
      current = false
    }
  }, [load, turn])

  useEffect(() => {
    if (!everySeconds) return
    const timer = setInterval(() => document.hidden || reload(), everySeconds * 1000)
    return () => clearInterval(timer)
  }, [everySeconds, reload])

  return { data, error, reload }
}
