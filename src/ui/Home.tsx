import { useState } from 'react'
import type { Session, State } from '../domain/types'
import { describe, startSession } from '../domain/logic'
import { newWorkout, duplicateWorkout } from '../domain/builder'
import type { Update } from './store'

export function Home({ state, update, onOpen, onEdit, onEditPast }: { state: State; update: Update; onOpen: () => void; onEdit: (id: string) => void; onEditPast: (id: string) => void }) {
  const { library, workouts } = state
  const [copied, setCopied] = useState('')
  const next = workouts.find(w => w.id === state.nextWorkoutId) ?? workouts[0]
  const create = () => {
    const w = newWorkout(workouts)
    update(s => ({ ...s, workouts: [...s.workouts, w] }))
    onEdit(w.id)
  }
  const copy = (id: string) => update(s => ({ ...s, workouts: [...s.workouts, duplicateWorkout(s.workouts, id)] }))
  const start = (id: string) => {
    const w = workouts.find(x => x.id === id)!
    update(s => ({ ...s, active: startSession(w, library, Date.now(), s.history), current: 0, timer: undefined }))
    onOpen()
  }
  const backup = () => navigator.clipboard.writeText(JSON.stringify(state, null, 2))
    .then(() => setCopied('Backup copied')).catch(() => setCopied('Copying is blocked in this view'))

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-extrabold">Workouts</h1>
      {state.active
        ? <button className="btn !bg-go !text-bg min-h-16 text-lg" onClick={onOpen}>Resume {state.active.workoutName}</button>
        : next && <button className="btn !bg-go !text-bg min-h-16 text-lg" onClick={() => start(next.id)}>Start {next.name} (next up)</button>}

      <ul className="flex flex-col gap-2">
        {workouts.map(w => (
          <li key={w.id} className="flex flex-col gap-2 rounded-md bg-card p-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="font-bold">{w.name || 'Unnamed workout'}</div>
                <div className="text-sm text-dim">{w.items.map(i => library.find(e => e.id === i.exerciseId)?.name).filter(Boolean).join(', ') || 'No exercises yet'}</div>
              </div>
              <button className="btn" disabled={!!state.active || !w.items.length} onClick={() => start(w.id)}>Start</button>
            </div>
            <div className="flex gap-2">
              <button className="btn" onClick={() => onEdit(w.id)}>Edit</button>
              <button className="btn" onClick={() => copy(w.id)}>Duplicate</button>
            </div>
          </li>
        ))}
      </ul>
      <button className="btn" onClick={create}>New workout</button>

      <section className="flex flex-col gap-2">
        <h2 className="font-bold">History</h2>
        {state.history.length === 0 && <p className="text-dim">Finished workouts appear here.</p>}
        {state.history.slice(0, 20).map(s => <Past key={s.id} s={s} onEdit={() => onEditPast(s.id)} />)}
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" onClick={backup}>Copy backup (JSON)</button>
        <span role="status" className="text-dim">{copied}</span>
      </div>
    </div>
  )
}

function Past({ s, onEdit }: { s: Session; onEdit: () => void }) {
  const done = s.exercises.flatMap(e => e.sets).filter(x => x.status === 'done').length
  const mins = Math.round(((s.endedAt ?? s.startedAt) - s.startedAt) / 60000)
  return (
    <details className="rounded-md bg-card p-3">
      <summary className="cursor-pointer">
        <b>{s.workoutName}</b> <span className="text-dim">{new Date(s.startedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} · {mins} min · {done} sets{s.status === 'abandoned' ? ' · abandoned' : ''}</span>
      </summary>
      {s.exercises.map(e => (
        <div key={e.id} className="mt-2">
          <div className="font-semibold">{e.name}</div>
          <div className="text-sm text-dim">{e.sets.map(x => x.status === 'done' ? `${describe(e.profile, x.actual)}${x.failed ? ' F' : ''}` : 'skipped').join(', ')}</div>
        </div>
      ))}
      <button className="btn mt-3" onClick={onEdit}>Edit or delete</button>
    </details>
  )
}
