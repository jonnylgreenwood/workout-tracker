import { useState } from 'react'
import { useStore } from './store'
import { Home } from './Home'
import { Active } from './Active'

export function App() {
  const { state, update, error } = useStore()
  const [showHome, setShowHome] = useState(false)
  if (!state) return <p className="p-4 text-dim">Loading…</p>
  return (
    <main className="mx-auto max-w-md px-4 py-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))', paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}>
      {error && <p role="alert" className="mb-3 rounded-md border border-go p-3 text-go">This browser is not saving your data. Keep the page open, or open it outside private browsing.</p>}
      {state.active && !showHome
        ? <Active state={state} session={state.active} update={update} onHome={() => setShowHome(true)} />
        : <Home state={state} update={update} onOpen={() => setShowHome(false)} />}
    </main>
  )
}
