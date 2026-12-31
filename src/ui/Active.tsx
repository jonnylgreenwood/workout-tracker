import { Fragment, useEffect, useState } from 'react'
import type { Exercise, Session, SessionExercise, SessionSet, State, Values } from '../domain/types'
import { FIELDS, addSet, afterSet, describe, finish, makeExercise, nextInRotation, pages, previousSets, previousFailed, countsReps, startTimer, totalKg, upNext, removeFromSession, swapInSession } from '../domain/logic'
import type { Update } from './store'
import { NumberField, choicesFor } from './NumberField'
import { RestBar, unlockSound } from './RestBar'
import { ExerciseForm } from './ExerciseForm'
import { rotation } from '../domain/builder'
import { RestField } from './RestField'

/** Last time's first set for an exercise brought in mid-workout, or something sensible to start from. */
function firstValues(e: Exercise, history: Session[]): Values {
  const blank = { weightKg: 20, reps: 10, baseKg: 20, addedKg: 0, distanceM: 20, seconds: 30, intensity: 50, minutes: 5 }
  return previousSets(history, e.id, e.profile).find(Boolean) ?? Object.fromEntries(FIELDS[e.profile].map(f => [f.key, blank[f.key]]))
}

export function Active({ state, session, update, onHome }: { state: State; session: Session; update: Update; onHome: () => void }) {
  const i = Math.max(0, Math.min(state.current, session.exercises.length - 1))
  const [picked, setPicked] = useState<string>()
  const [confirm, setConfirm] = useState<'finish' | 'abandon'>()

  // Keep the screen on while training, where the browser allows it.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined, gone = false
    const ask = () => navigator.wakeLock?.request('screen').then(l => { gone ? l.release() : (lock = l) }).catch(() => {})
    ask()
    document.addEventListener('visibilitychange', ask)
    return () => { gone = true; document.removeEventListener('visibilitychange', ask); lock?.release() }
  }, [])

  const edit = (fn: (s: Session) => Session) => update(st => ({ ...st, active: fn(st.active!) }))
  const screens = pages(session.exercises)
  const page = Math.max(0, screens.findIndex(p => p.includes(i)))
  const members = (screens[page] ?? []).map(n => session.exercises[n])
  const superset = members.length > 1
  // In a superset the round order decides what is next, unless a row has been tapped.
  const chosen = members.find(m => m.sets.some(x => x.id === picked))
  const up = superset ? upNext(session.exercises, screens[page]) : undefined
  const ex: SessionExercise | undefined = chosen ?? (up ? session.exercises[up.n] : session.exercises[i])
  const set = ex && (ex.sets.find(x => x.id === picked) ?? ex.sets.find(x => x.status === 'pending') ?? ex.sets.at(-1))

  const editEx = (fn: (e: SessionExercise) => SessionExercise) =>
    edit(s => ({ ...s, exercises: s.exercises.map(e => e.id === ex!.id ? fn(e) : e) }))
  const editSet = (id: string, fn: (x: SessionSet) => SessionSet) =>
    editEx(e => ({ ...e, sets: e.sets.map(x => x.id === id ? fn(x) : x) }))
  const go = (n: number) => { setPicked(undefined); setConfirm(undefined); update(s => ({ ...s, current: n })) }


  const rounds = Math.max(0, ...members.map(m => m.sets.length))
  const round = ex && set ? ex.sets.indexOf(set) : 0
  const code = (m: SessionExercise) => `${m.superset}${members.indexOf(m) + 1}`
  const last = Object.fromEntries(members.map(m => [m.id, previousSets(state.history, m.exerciseId, m.profile)]))
  const lastFailed = Object.fromEntries(members.map(m => [m.id, previousFailed(state.history, m.exerciseId, m.profile)]))
  const goPage = (p: number) => go(screens[p][0])

  const addRound = () => edit(s => ({ ...s, exercises: s.exercises.map(e => members.some(m => m.id === e.id) ? addSet(e) : e) }))
  const removeRound = () => {
    edit(s => ({ ...s, exercises: s.exercises.map(e => members.some(m => m.id === e.id) && e.sets.length > 1
      ? { ...e, sets: e.sets.filter((_, n) => n !== round) } : e) }))
    setPicked(undefined)
  }
  const roundDone = members.some(m => m.sets[round]?.status === 'done')

  const mark = (status: 'done' | 'skipped') => {
    unlockSound()
    update(st => {
      const s = st.active!
      const exercises = s.exercises.map(e => e.id !== ex!.id ? e : { ...e, sets: e.sets.map(x =>
        x.id === set!.id ? { ...x, status, completedAt: Date.now() } : x) })
      const n = exercises.findIndex(e => e.id === ex!.id)
      const k = exercises[n].sets.findIndex(x => x.id === set!.id)
      const { next, rest } = afterSet(exercises, n, k)
      // The rest shown under a round belongs to its last exercise.
      const group = members.map(m => exercises.find(e => e.id === m.id)!).filter(e => e.sets[k])
      const worked = group.some(e => e.sets[k].status === 'done')
      const closer = group[group.length - 1]
      return { ...st, active: { ...s, exercises }, current: next,
        timer: worked && rest && (closer.sets[k].restSec ?? closer.restSec) > 0 ? startTimer(closer.sets[k].restSec ?? closer.restSec, Date.now()) : st.timer }
    })
    setPicked(undefined)
  }

  const end = (status: 'completed' | 'abandoned') => {
    update(st => ({ ...st, active: undefined, timer: undefined, current: 0,
      history: [finish({ ...st.active!, exercises: st.active!.exercises.map(e => ({ ...e, notes: st.notes?.[e.exerciseId] ?? e.notes })) }, status, Date.now()), ...st.history],
      nextWorkoutId: status === 'completed'
        ? nextInRotation(rotation(st.workouts).map(w => w.id), st.active!.workoutId, st.nextWorkoutId) : st.nextWorkoutId }))
  }

  const addExercise = (id: string) => {
    const e = state.library.find(x => x.id === id)!
    const values = firstValues(e, state.history)
    const n = session.exercises.length
    edit(s => ({ ...s, exercises: [...s.exercises, makeExercise(e, [values, values, values])] }))
    go(n)
  }
  const [changing, setChanging] = useState<string>()
  const [creating, setCreating] = useState(false)
  const target = session.exercises.find(e => e.id === changing)

  const close = () => { setChanging(undefined); setCreating(false); setPicked(undefined) }
  const rearrange = (exercises: SessionExercise[], show: number) => {
    edit(s => ({ ...s, exercises }))
    update(s => ({ ...s, current: Math.max(0, show) }))
    close()
  }
  const swap = (e: Exercise) => {
    const list = swapInSession(session.exercises, changing!, e, firstValues(e, state.history))
    rearrange(list, list.findIndex(x => !session.exercises.some(old => old.id === x.id)))
  }
  const addAfter = (e: Exercise) => {
    const at = session.exercises.findIndex(x => x.id === changing)
    const end = target?.superset ? session.exercises.reduce((last, x, n) => x.superset === target.superset ? n : last, at) : at
    const values = firstValues(e, state.history)
    const list = [...session.exercises.slice(0, end + 1), makeExercise(e, [values, values, values]), ...session.exercises.slice(end + 1)]
    rearrange(list, end + 1)
  }
  const remove = () => {
    const at = session.exercises.findIndex(x => x.id === changing)
    const list = removeFromSession(session.exercises, changing!)
    rearrange(list, Math.min(at, list.length - 1))
  }

  if (target && creating) return <ExerciseForm onCancel={() => setCreating(false)}
    onSave={e => { update(s => ({ ...s, library: [...s.library, e] })); swap(e) }} />


  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between gap-2">
        <button className="btn" onClick={onHome}>Home</button>
        <span className="text-dim">{session.workoutName}{ex && ` · ${page + 1} of ${screens.length}`}</span>
        <button className="btn" onClick={() => setConfirm('finish')}>Finish</button>
      </header>

      {confirm && (
        <div className="flex flex-col gap-2 rounded-md border border-line p-3">
          <p>{confirm === 'finish' ? 'Finish now? Sets you have not done are recorded as skipped.' : 'Abandon this workout? Completed sets stay in your history.'}</p>
          <div className="flex flex-wrap gap-2">
            <button className="btn !bg-go !text-bg" onClick={() => end(confirm === 'finish' ? 'completed' : 'abandoned')}>{confirm === 'finish' ? 'Finish workout' : 'Abandon workout'}</button>
            <button className="btn" onClick={() => setConfirm(undefined)}>Keep training</button>
          </div>
        </div>
      )}

      {target && (
        <section aria-label={`Change ${target.name}`} className="flex flex-col gap-2 rounded-md border border-go p-3">
          <h2 className="font-bold">Change {target.name}</h2>
          <ExercisePicker label="Swap it for…" library={state.library} onPick={swap} />
          <ExercisePicker label="Add another after it…" library={state.library} onPick={addAfter} />
          <button className="btn" onClick={() => setCreating(true)}>Create a new exercise and swap it in</button>
          <button className="btn" onClick={remove}>Remove it from today</button>
          <button className="btn text-dim" onClick={close}>Cancel</button>
          <p className="text-sm text-dim">Sets you have already done are kept.</p>
        </section>
      )}

      <RestBar timer={state.timer} restSec={set?.restSec ?? ex?.restSec ?? 90} update={update} />

      {ex && set && <>
        <div>
          <div className="flex items-start justify-between gap-2">
            <h1 className="min-w-0 text-3xl font-extrabold leading-tight">{superset ? `Superset ${ex.superset}` : ex.name}</h1>
            {!superset && <button className="btn shrink-0" onClick={() => setChanging(ex.id)}>Change</button>}
          </div>
          {superset
            ? members.map(m => (
              <details key={m.id}>
                <summary className="min-h-10 cursor-pointer py-2"><b className="text-go">{code(m)}</b> {m.name} <span className="text-sm text-dim">· notes, change</span></summary>
                <About m={m} state={state} update={update} />
                <button className="btn my-2" onClick={() => setChanging(m.id)}>Change {m.name}</button>
              </details>
            ))
            : <About m={ex} state={state} update={update} />}
        </div>

        <table className="w-full text-left">
          <thead className="text-sm text-dim"><tr><th className="py-1 font-normal">{superset ? 'Round' : 'Set'}</th><th className="font-normal">Last time</th><th className="font-normal">Today</th><th /></tr></thead>
          <tbody>
            {Array.from({ length: rounds }, (_, n) => {
              const inRound = members.filter(m => m.sets[n])
              const closer = inRound[inRound.length - 1]
              return (
                <Fragment key={n}>
                  {inRound.map(m => {
                    const x = m.sets[n]
                    const prev = last[m.id][n]
                    return (
                      <tr key={x.id} className={`${m === inRound[0] ? 'border-t border-line' : ''} ${x.id === set.id ? 'bg-card outline-2 -outline-offset-2 outline-go' : ''}`}>
                        <td><button className="min-h-12 w-full px-2 text-left font-bold" aria-label={`Edit ${m.name} set ${n + 1}`} onClick={() => setPicked(x.id)}>{superset ? `${n + 1} · ${code(m)}` : n + 1}</button></td>
                        <td className="text-dim">{prev ? describe(m.profile, prev) : '–'}{lastFailed[m.id][n] && <b className="text-go"> F</b>}</td>
                        <td className="py-1">
                          <div className="flex gap-1">
                            {FIELDS[m.profile].map(f => (
                              <div key={f.key} className="w-16 min-w-0 shrink text-center text-xs text-dim">
                              <NumberField name={`${m.name} set ${n + 1} ${f.label}`} value={x.actual[f.key] ?? 0}
                                choices={choicesFor(m.profile, f.key)}
                                onChange={v => edit(s => ({ ...s, exercises: s.exercises.map(e => e.id !== m.id ? e : { ...e, sets: e.sets.map(y => y.id === x.id ? { ...y, actual: { ...y.actual, [f.key]: v } } : y) }) }))} />
                              {f.label}
                              </div>
                            ))}
                          </div>
                          {m.profile === 'sled_full' && <div className="text-xs text-dim">total {totalKg(x.actual)} kg</div>}
                        </td>
                        <td className={`pr-1 pl-1 text-right ${x.status === 'done' ? 'text-done' : 'text-dim'}`}>{x.status === 'done' ? '✓' : x.status === 'skipped' ? 'skip' : ''}
                          {countsReps(m.profile) && (
                            <button aria-pressed={!!x.failed} aria-label={`${m.name} set ${n + 1} failed a rep`}
                              className={`mt-1 block h-9 w-11 rounded-md border text-xs ${x.failed ? 'border-go bg-go font-bold text-bg' : 'border-line text-dim'}`}
                              onClick={() => edit(s => ({ ...s, exercises: s.exercises.map(e => e.id !== m.id ? e : { ...e, sets: e.sets.map(y => y.id === x.id ? { ...y, failed: !y.failed } : y) }) }))}>Fail</button>
                          )}</td>
                      </tr>
                    )
                  })}
                  <tr>
                    <td colSpan={4} className="py-1">
                      <RestField set={n + 1} value={closer.sets[n].restSec ?? closer.restSec}
                        onChange={v => edit(s => ({ ...s, exercises: s.exercises.map(e => e.id !== closer.id ? e : { ...e, sets: e.sets.map((y, k) => k === n ? { ...y, restSec: v } : y) }) }))} />
                    </td>
                  </tr>
                </Fragment>
              )
            })}
          </tbody>
        </table>
        {members.some(m => countsReps(m.profile)) && <p className="text-sm text-dim">Tap Fail if a rep would not go up. Enter the full reps you managed.</p>}

        <div className="sticky bottom-0 z-10 flex flex-col bg-bg py-2">
          {set.status === 'done'
            ? <button className="btn min-h-16 text-lg" onClick={() => editSet(set.id, x => ({ ...x, status: 'pending', completedAt: undefined }))}>Undo completion</button>
            : <button className="btn !bg-go !text-bg min-h-16 text-xl" onClick={() => mark('done')}>Complete {superset ? `${code(ex)}, round` : 'set'} {round + 1}</button>}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <button className="btn" disabled={set.status !== 'pending'} onClick={() => mark('skipped')}>Skip set</button>
          <button className="btn" onClick={() => superset ? addRound() : editEx(addSet)}>{superset ? 'Add round' : 'Add set'}</button>
          {superset
            ? <button className="btn" disabled={rounds < 2 || roundDone} onClick={removeRound}>Remove round</button>
            : <button className="btn" disabled={ex.sets.length < 2 || set.status === 'done'} onClick={() => { editEx(e => ({ ...e, sets: e.sets.filter(x => x.id !== set.id) })); setPicked(undefined) }}>Remove set</button>}
        </div>
      </>}

      <nav className="grid grid-cols-2 gap-2">
        <button className="btn" disabled={page <= 0} onClick={() => goPage(page - 1)}>← Previous</button>
        <button className="btn" disabled={page >= screens.length - 1} onClick={() => goPage(page + 1)}>Next →</button>
      </nav>

      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <select id="add-exercise" className="btn" value="" onChange={e => addExercise(e.target.value)} aria-label="Add an exercise">
          <option value="" disabled>Add an exercise…</option>
          {state.library.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <button className="btn text-dim" onClick={() => setConfirm('abandon')}>Abandon workout</button>
        <p className="text-sm text-dim">Changes here apply to today only. Your saved workout stays as it is.</p>
      </div>
    </div>
  )
}

function About({ m, state, update }: { m: SessionExercise; state: State; update: Update }) {
  return (
    <>
      {(() => {
        // Read from the library so muscles filled in today show straight away.
        const info = state.library.find(e => e.id === m.exerciseId)
        const text = [info?.primaryMuscles && `Primary: ${info.primaryMuscles}`, info?.secondaryMuscles && `Secondary: ${info.secondaryMuscles}`].filter(Boolean).join(' · ')
        return text && <p className="text-sm text-dim">{text}</p>
      })()}
      {m.description && (
        <details className="text-dim">
          <summary className="min-h-10 cursor-pointer py-2">How to do it</summary>
          <p>{m.description}</p>
        </details>
      )}
      <label className="mt-1 block text-sm text-dim">My notes
        <textarea id={`notes-${m.exerciseId}`} rows={2} className="mt-1 block w-full rounded-md border border-line bg-card p-2 text-base text-ink" placeholder="Seat height, grip, how it felt"
          value={state.notes?.[m.exerciseId] ?? m.notes ?? ''}
          onChange={e => update(s => ({ ...s, notes: { ...s.notes, [m.exerciseId]: e.target.value } }))} />
      </label>
    </>
  )
}

function ExercisePicker({ label, library, onPick }: { label: string; library: Exercise[]; onPick: (e: Exercise) => void }) {
  return (
    <select aria-label={label} className="btn" value="" onChange={e => onPick(library.find(x => x.id === e.target.value)!)}>
      <option value="" disabled>{label}</option>
      {[...library].sort((a, b) => a.name.localeCompare(b.name)).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
    </select>
  )
}
