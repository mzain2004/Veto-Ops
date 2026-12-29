import { useEffect, useState } from 'react'
import { ApiError, getMe, listPending, savedKey, type Me } from './api'
import { Audit } from './pages/Audit'
import { Decisions } from './pages/Decisions'
import { Operators } from './pages/Operators'
import { SignIn } from './pages/SignIn'
import { Waiting } from './pages/Waiting'
import { useApi } from './useApi'

export default function App() {
  const [me, setMe] = useState<Me | null>(null)
  const [state, setState] = useState<'checking' | 'signed out' | 'ready'>('checking')
  const [error, setError] = useState<string | null>(null)

  async function enter() {
    try {
      setMe(await getMe())
      setError(null)
      setState('ready')
    } catch (reason) {
      const refused = reason instanceof ApiError && reason.status === 401
      // Without a key, being refused is no news
      setError(refused && !savedKey.get() ? null : refused ? 'This key is not valid.' : (reason as Error).message)
      if (refused) savedKey.clear()
      setState('signed out')
    }
  }

  useEffect(() => {
    // Works without a key when the proxy has authentication turned off
    enter()
  }, [])

  function leave() {
    savedKey.clear()
    setMe(null)
    setState('signed out')
  }

  if (state === 'checking') return null
  if (!me || state === 'signed out') return <SignIn error={error} onKey={(key) => { savedKey.set(key); return enter() }} />
  return <Dashboard me={me} onLeave={leave} />
}

const PAGES = { waiting: 'Waiting', decisions: 'Decisions', audit: 'Audit log', operators: 'Operators' }
type Page = keyof typeof PAGES

const pageInAddress = (): Page => {
  const name = location.hash.slice(1)
  return name in PAGES ? (name as Page) : 'waiting'
}

function Dashboard({ me, onLeave }: { me: Me; onLeave: () => void }) {
  const [page, setPage] = useState(pageInAddress)
  const pending = useApi(listPending, 4)
  const count = pending.data?.length ?? 0

  useEffect(() => {
    const change = () => setPage(pageInAddress())
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])

  useEffect(() => {
    document.title = count ? `(${count}) Veto Ops` : 'Veto Ops'
  }, [count])

  const pages = (Object.keys(PAGES) as Page[]).filter((name) => name !== 'operators' || me.permissions.includes('manage_users'))
  return (
    <>
      <header className="top">
        <a className="logo" href="#waiting">Veto Ops</a>
        <nav aria-label="Main">
          {pages.map((name) => (
            <a key={name} href={`#${name}`} aria-current={page === name ? 'page' : undefined}>
              {PAGES[name]}{name === 'waiting' && count > 0 && ` (${count})`}
            </a>
          ))}
        </nav>
        <p className="who">
          {me.display_name}, {me.role}
          {savedKey.get() && <button type="button" onClick={onLeave}>Sign out</button>}
        </p>
      </header>
      <main>
        {page === 'waiting' && <Waiting pending={pending} mayDecide={me.permissions.includes('approve_request')} />}
        {page === 'decisions' && <Decisions />}
        {page === 'audit' && <Audit />}
        {page === 'operators' && <Operators me={me} />}
      </main>
    </>
  )
}
