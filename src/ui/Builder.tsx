import { useState } from 'react'
import type { Exercise, SetPlan, State, Workout } from '../domain/types'
import { FIELDS, totalKg } from '../domain/logic'
import { STARTING, move, normalise, toggleLink } from '../domain/builder'
import { NumberField, REST_CHOICES, choicesFor } from './NumberField'
import { ExerciseForm, saveExercise } from './ExerciseForm'
import type { Update } from './store'

const input = 'mt-1 block min-h-12 w-full rounded-md border border-line bg-card px-3 text-base text-ink'

export function Builder({ state, update, id, onDone }: { state: State; update: Update; id: string; onDone: () => void }) {
  const [form, setForm] = useState<Exercise | 'new'>()
  const [confirm, setConfirm] = useState(false)
  const workout = state.workouts.find(w => w.id === id)
  if (!workout) return <button className="btn" onClick={onDone}>Back</button>

  const change = (fn: (w: Workout) => Workout) => update(s => ({ ...s, workouts: s.workouts.map(w => w.id === id ? fn(w) : w) }))
  const setItems = (fn: (items: Workout['items']) => Workout['items']) => change(w => ({ ...w, items: fn(w.items) }))
  const setSets = (n: number, fn: (sets: SetPlan[]) => SetPlan[]) => setItems(items => items.map((x, i) => i === n ? { ...x, sets: fn(x.sets) } : x))

  const addExercise = (ex: Exercise) => {
    const values = Object.fromEntries(FIELDS[ex.profile].map(f => [f.key, STARTING[f.key]]))
    setItems(items => [...items, { exerciseId: ex.id, sets: [values, values, values] }])
  }

  if (form) return <ExerciseForm exercise={form === 'new' ? undefined : form} onCancel={() => setForm(undefined)}
    onSave={ex => {
      const isNew = form === 'new'
      update(s => saveExercise(s, ex))
      if (isNew) addExercise(ex)
      setForm(undefined)
    }} />

  return (
    <div className="flex flex-col gap-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Edit workout</h1>
        <button className="btn !bg-go !text-bg" onClick={onDone}>Done</button>
      </header>
      <label className="text-sm text-dim">Workout name
        <input id="workout-name" className={input} value={workout.name} onChange={e => change(w => ({ ...w, name: e.target.value }))} />
      </label>

      <label className="text-sm text-dim">Group (optional)
        <input id="workout-group" list="groups" className={input} placeholder="For example: Inversions" value={workout.group ?? ''} onChange={e => change(w => ({ ...w, group: e.target.value }))} />
        <datalist id="groups">{[...new Set(state.workouts.map(w => w.group?.trim()).filter(Boolean))].map(g => <option key={g} value={g} />)}</datalist>
        <span className="mt-1 block">Grouped workouts are listed together and left out of “next up”.</span>
      </label>
      <p className="text-sm text-dim">A weight set to “last” is filled in from your last session.</p>

      {workout.items.map((item, n) => {
        const ex = state.library.find(e => e.id === item.exerciseId)
        if (!ex) return null
        const linked = !!item.superset && workout.items[n + 1]?.superset === item.superset
        return (
          <section key={n} aria-label={ex.name} className="flex flex-col gap-2 rounded-md border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="min-w-0 font-bold">{item.superset && <span className="text-go">{item.superset} </span>}{ex.name}</h2>
              <button className="btn" onClick={() => setForm(ex)}>Details</button>
            </div>
            {item.sets.map((set, k) => (
              <div key={k} className="flex items-end gap-1">
                <span className="w-5 shrink-0 pb-6 text-sm text-dim">{k + 1}</span>
                {FIELDS[ex.profile].map(f => (
                  <div key={f.key} className="min-w-0 flex-1 text-center text-xs text-dim">
                    <NumberField name={`${ex.name} set ${k + 1} ${f.label}`} value={set[f.key] ?? 0} choices={choicesFor(ex.profile, f.key)} zero={f.key === 'weightKg' ? 'last' : undefined}
                      onChange={v => setSets(n, sets => sets.map((s, i) => i === k ? { ...s, [f.key]: v } : s))} />
                    {f.label}
                  </div>
                ))}
                <div className="min-w-0 flex-1 text-center text-xs text-dim">
                  <NumberField name={`${ex.name} set ${k + 1} rest`} value={set.rest ?? ex.restSec} choices={REST_CHOICES}
                    onChange={v => setSets(n, sets => sets.map((s, i) => i === k ? { ...s, rest: v } : s))} />
                  rest s
                </div>
                <button className="mb-4 h-11 w-9 shrink-0 text-xl text-dim" aria-label={`Remove ${ex.name} set ${k + 1}`} disabled={item.sets.length < 2}
                  onClick={() => setSets(n, sets => sets.filter((_, i) => i !== k))}>×</button>
              </div>
            ))}
            {ex.profile === 'sled_full' && item.sets[0] && <p className="text-sm text-dim">Set 1 total: {totalKg(item.sets[0])} kg</p>}
            <div className="grid grid-cols-4 gap-2">
              <button className="btn !px-1" onClick={() => setSets(n, sets => [...sets, { ...sets[sets.length - 1] }])}>Add set</button>
              <button className="btn !px-1" aria-label={`Move ${ex.name} up`} disabled={n === 0} onClick={() => setItems(i => move(i, n, -1))}>↑</button>
              <button className="btn !px-1" aria-label={`Move ${ex.name} down`} disabled={n === workout.items.length - 1} onClick={() => setItems(i => move(i, n, 1))}>↓</button>
              <button className="btn !px-1" aria-label={`Remove ${ex.name}`} onClick={() => setItems(i => normalise(i.filter((_, k) => k !== n)))}>Remove</button>
            </div>
            {n < workout.items.length - 1 && (
              <label className="flex min-h-11 items-center gap-3">
                <input type="checkbox" className="h-5 w-5" checked={linked} onChange={() => setItems(i => toggleLink(i, n))} />
                Superset with the exercise below
              </label>
            )}
          </section>
        )
      })}

      <select id="builder-add" aria-label="Add an exercise" className="btn" value="" onChange={e => addExercise(state.library.find(x => x.id === e.target.value)!)}>
        <option value="" disabled>Add an exercise…</option>
        {[...state.library].sort((a, b) => a.name.localeCompare(b.name)).map(e => <option key={e.id} value={e.id}>{e.name}</option>)}
      </select>
      <button className="btn" onClick={() => setForm('new')}>Create a new exercise</button>

      {confirm
        ? <div className="flex flex-wrap gap-2 rounded-md border border-line p-3">
            <p className="w-full">Delete “{workout.name}”? Your history is kept.</p>
            <button className="btn !bg-go !text-bg" onClick={() => { update(s => ({ ...s, workouts: s.workouts.filter(w => w.id !== id) })); onDone() }}>Delete workout</button>
            <button className="btn" onClick={() => setConfirm(false)}>Keep it</button>
          </div>
        : <button className="btn text-dim" onClick={() => setConfirm(true)}>Delete workout</button>}
    </div>
  )
}
