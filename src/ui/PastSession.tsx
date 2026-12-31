import { useState } from 'react'
import type { Session, SessionExercise, SessionSet, State } from '../domain/types'
import { FIELDS, addSet, countsReps } from '../domain/logic'
import { NumberField, choicesFor } from './NumberField'
import type { Update } from './store'

/** Corrects or deletes a finished workout. Saved workout plans are never touched. */
export function PastSession({ state, update, id, onDone }: { state: State; update: Update; id: string; onDone: () => void }) {
  const [confirm, setConfirm] = useState(false)
  const session = state.history.find(s => s.id === id)
  if (!session) return <button className="btn" onClick={onDone}>Back</button>

  const change = (fn: (s: Session) => Session) => update(st => ({ ...st, history: st.history.map(s => s.id === id ? fn(s) : s) }))
  const changeEx = (ex: string, fn: (e: SessionExercise) => SessionExercise) =>
    change(s => ({ ...s, exercises: s.exercises.map(e => e.id === ex ? fn(e) : e) }))
  const changeSet = (ex: string, set: string, fn: (x: SessionSet) => SessionSet) =>
    changeEx(ex, e => ({ ...e, sets: e.sets.map(x => x.id === set ? fn(x) : x) }))

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold">{session.workoutName}</h1>
          <p className="text-dim">{new Date(session.startedAt).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
        </div>
        <button className="btn !bg-go !text-bg" onClick={onDone}>Done</button>
      </header>

      {session.exercises.map(e => (
        <section key={e.id} aria-label={e.name} className="flex flex-col gap-2 rounded-md border border-line p-3">
          <h2 className="font-bold">{e.name}</h2>
          {e.sets.map((x, n) => (
            <div key={x.id} className="flex items-end gap-1">
              <span className="w-5 shrink-0 pb-6 text-sm text-dim">{n + 1}</span>
              {FIELDS[e.profile].map(f => (
                <div key={f.key} className="min-w-0 flex-1 text-center text-xs text-dim">
                  <NumberField name={`${e.name} set ${n + 1} ${f.label}`} value={x.actual[f.key] ?? 0} choices={choicesFor(e.profile, f.key)}
                    onChange={v => changeSet(e.id, x.id, y => ({ ...y, actual: { ...y.actual, [f.key]: v } }))} />
                  {f.label}
                </div>
              ))}
              {countsReps(e.profile) && (
                <button aria-pressed={!!x.failed} aria-label={`${e.name} set ${n + 1} failed a rep`}
                  className={`mb-4 h-11 w-11 shrink-0 rounded-md border text-xs ${x.failed ? 'border-go bg-go font-bold text-bg' : 'border-line text-dim'}`}
                  onClick={() => changeSet(e.id, x.id, y => ({ ...y, failed: !y.failed }))}>Fail</button>
              )}
              <button aria-pressed={x.status === 'done'} aria-label={`${e.name} set ${n + 1} done`} className={`mb-4 h-11 w-16 shrink-0 rounded-md border border-line text-sm ${x.status === 'done' ? 'text-done' : 'text-dim'}`}
                onClick={() => changeSet(e.id, x.id, y => ({ ...y, status: y.status === 'done' ? 'skipped' : 'done' }))}>{x.status === 'done' ? '✓ done' : 'skipped'}</button>
              <button className="mb-4 h-11 w-8 shrink-0 text-xl text-dim" aria-label={`Delete ${e.name} set ${n + 1}`}
                onClick={() => change(s => ({ ...s, exercises: s.exercises.flatMap(y => y.id !== e.id ? [y] : y.sets.length > 1 ? [{ ...y, sets: y.sets.filter(z => z.id !== x.id) }] : []) }))}>×</button>
            </div>
          ))}
          <button className="btn" onClick={() => changeEx(e.id, y => {
            const more = addSet(y)
            return { ...more, sets: more.sets.map((z, k) => k === more.sets.length - 1 ? { ...z, status: 'done' } : z) }
          })}>Add set</button>
        </section>
      ))}

      {confirm
        ? <div className="flex flex-wrap gap-2 rounded-md border border-line p-3">
            <p className="w-full">Delete this workout from your history? This removes it from all your devices and cannot be undone.</p>
            <button className="btn !bg-go !text-bg" onClick={() => { update(st => ({ ...st, history: st.history.filter(s => s.id !== id) })); onDone() }}>Delete</button>
            <button className="btn" onClick={() => setConfirm(false)}>Keep it</button>
          </div>
        : <button className="btn text-dim" onClick={() => setConfirm(true)}>Delete this workout</button>}
    </div>
  )
}
