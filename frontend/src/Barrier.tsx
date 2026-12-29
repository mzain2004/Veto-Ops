/** The barrier is down until a person raises it. */
export function Barrier({ open = false }: { open?: boolean }) {
  return (
    <div className={open ? 'barrier open' : 'barrier'} aria-hidden="true">
      <div className="arm" />
      <div className="post" />
    </div>
  )
}
