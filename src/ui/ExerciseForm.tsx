import { useState } from 'react'
import type { Exercise, Profile, State } from '../domain/types'
import { uid } from '../domain/logic'
import { convertPlans } from '../domain/builder'
import { CHOICES, NumberField } from './NumberField'

const PROFILES: Record<Profile, string> = {
  weight_reps: 'Weight and reps', dumbbell: 'Dumbbells and reps', sled_full: 'Sled: base, plates, distance', reps: 'Reps only',
  duration: 'Time in seconds', minutes: 'Time in minutes', rower: 'Rower: intensity and time',
}
const input = 'mt-1 block min-h-12 w-full rounded-md border border-line bg-card px-3 text-base text-ink'

/** Adds or replaces an exercise, moving saved workouts to its new fields if what it records changed. */
export function saveExercise(s: State, ex: Exercise): State {
  const old = s.library.find(e => e.id === ex.id)
  return { ...s, library: old ? s.library.map(e => e.id === ex.id ? ex : e) : [...s.library, ex],
    workouts: old && old.profile !== ex.profile ? convertPlans(s.workouts, ex.id, ex.profile) : s.workouts }
}

export function ExerciseForm({ exercise, onSave, onCancel }: { exercise?: Exercise; onSave: (e: Exercise) => void; onCancel: () => void }) {
  const [ex, setEx] = useState<Exercise>(exercise ?? { id: uid(), name: '', profile: 'weight_reps', restSec: 90 })
  return (
    <form className="flex flex-col gap-3" onSubmit={e => { e.preventDefault(); if (ex.name.trim()) onSave({ ...ex, name: ex.name.trim() }) }}>
      <h1 className="text-2xl font-extrabold">{exercise ? 'Exercise details' : 'New exercise'}</h1>
      <label className="text-sm text-dim">Name<input id="ex-name" required className={input} value={ex.name} onChange={e => setEx({ ...ex, name: e.target.value })} /></label>
      <label className="text-sm text-dim">What you record
        <select id="ex-profile" className={input} value={ex.profile} onChange={e => setEx({ ...ex, profile: e.target.value as Profile })}>
          {Object.entries(PROFILES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      {exercise && ex.profile !== exercise.profile && <p className="text-sm text-go">Saved workouts will switch to the new fields. Past workouts stay as recorded.</p>}
      <div className="text-sm text-dim">Default rest, seconds
        <div className="mt-1 w-24"><NumberField name="Default rest, seconds" value={ex.restSec} choices={CHOICES.rest} onChange={v => setEx({ ...ex, restSec: v })} /></div>
      </div>
      <label className="text-sm text-dim">Primary muscles<input id="ex-primary" className={input} value={ex.primaryMuscles ?? ''} onChange={e => setEx({ ...ex, primaryMuscles: e.target.value })} /></label>
      <label className="text-sm text-dim">Secondary muscles<input id="ex-secondary" className={input} value={ex.secondaryMuscles ?? ''} onChange={e => setEx({ ...ex, secondaryMuscles: e.target.value })} /></label>
      <label className="text-sm text-dim">Description<textarea id="ex-description" rows={3} className={`${input} py-2`} value={ex.description ?? ''} onChange={e => setEx({ ...ex, description: e.target.value })} /></label>
      <button className="btn !bg-go !text-bg">Save exercise</button>
      <button type="button" className="btn" onClick={onCancel}>Cancel</button>
    </form>
  )
}
