import { useState } from 'react'
import { useStore } from './store'
import { Home } from './Home'
import { Active } from './Active'
import { Builder } from './Builder'
import { Library } from './Library'
import { PastSession } from './PastSession'
import { SyncPanel } from './SyncPanel'
import { useSync } from './useSync'

export function App() {
  const { state, update, apply, error } = useStore()
  const sync = useSync(state, apply)
  const [editing, setEditing] = useState<string>()
  const [past, setPast] = useState<string>()
  const [library, setLibrary] = useState(false)
  const [showHome, setShowHome] = useState(false)
  if (!state) return <p className="p-4 text-dim">Loading…</p>
  return (
    <main className="mx-auto max-w-md px-4 py-4" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))', paddingBottom: 'max(2rem, env(safe-area-inset-bottom))' }}>
      {error && <p role="alert" className="mb-3 rounded-md border border-go p-3 text-go">This browser is not saving your data. Keep the page open, or open it outside private browsing.</p>}
      {library
        ? <Library state={state} update={update} onDone={() => setLibrary(false)} />
        : past
        ? <PastSession state={state} update={update} id={past} onDone={() => setPast(undefined)} />
        : editing
        ? <Builder state={state} update={update} id={editing} onDone={() => setEditing(undefined)} />
        : state.active && !showHome
          ? <Active state={state} session={state.active} update={update} onHome={() => setShowHome(true)} />
          : <>
              <Home state={state} update={update} onOpen={() => setShowHome(false)} onEdit={setEditing} onEditPast={setPast} onExercises={() => setLibrary(true)} />
              <div className="mt-6 border-t border-line pt-4"><SyncPanel sync={sync} /></div>
            </>}
    </main>
  )
}
