import { useState } from 'react'
import type { Exercise, State } from '../domain/types'
import type { Update } from './store'
import { ExerciseForm, saveExercise } from './ExerciseForm'

export function Library({ state, update, onDone }: { state: State; update: Update; onDone: () => void }) {
  const [form, setForm] = useState<Exercise | 'new'>()
  const [search, setSearch] = useState('')
  if (form) return <ExerciseForm exercise={form === 'new' ? undefined : form} onCancel={() => setForm(undefined)}
    onSave={ex => { update(s => saveExercise(s, ex)); setForm(undefined) }} />
  const shown = state.library.filter(e => `${e.name} ${e.primaryMuscles ?? ''} ${e.secondaryMuscles ?? ''}`.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name))
  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Exercises</h1>
        <button className="btn !bg-go !text-bg" onClick={onDone}>Done</button>
      </header>
      <input type="search" aria-label="Search exercises or muscles" placeholder="Search by name or muscle" className="min-h-12 w-full rounded-md border border-line bg-card px-3 text-base text-ink" value={search} onChange={e => setSearch(e.target.value)} />
      <button className="btn" onClick={() => setForm('new')}>New exercise</button>
      <ul className="flex flex-col gap-2">
        {shown.map(e => (
          <li key={e.id}>
            <button className="btn w-full py-2 text-left" onClick={() => setForm(e)}>
              {e.name}
              <span className="block text-sm font-normal text-dim">{e.primaryMuscles || 'Muscles not filled in'}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
