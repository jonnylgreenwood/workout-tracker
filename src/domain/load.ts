import { parse } from 'yaml'
import { FIELDS } from './logic'
import type { Exercise, SetPlan, Workout } from './types'

interface RawExercise { name: string; profile: Exercise['profile']; rest: number; description?: string; notes?: string }
interface RawWorkout { id: string; name: string; exercises: { exercise: string; superset?: string; sets: (SetPlan & { count?: number })[] }[] }

/** Turns the YAML files into the library and workouts, naming the entry at fault if one is wrong. */
export function load(exerciseYaml: string, workoutYaml: string): { library: Exercise[]; workouts: Workout[] } {
  const library = Object.entries(parse(exerciseYaml) as Record<string, RawExercise>).map(([id, e]) => {
    if (!e.name || !FIELDS[e.profile] || !(e.rest >= 0)) throw new Error(`exercises.yaml: check name, profile and rest for "${id}"`)
    return { id, name: e.name, profile: e.profile, restSec: e.rest, description: e.description?.trim(), notes: e.notes?.trim() }
  })
  const workouts = (parse(workoutYaml) as RawWorkout[]).map((w, order) => ({
    id: w.id, name: w.name, order,
    items: w.exercises.map(i => {
      const ex = library.find(e => e.id === i.exercise)
      if (!ex) throw new Error(`workouts.yaml: "${w.name}" uses unknown exercise "${i.exercise}"`)
      const allowed: string[] = [...FIELDS[ex.profile].map(f => f.key), 'rest', 'count']
      const sets = i.sets.flatMap(({ count = 1, ...set }) => {
        const bad = Object.keys(set).find(k => !allowed.includes(k))
        if (bad) throw new Error(`workouts.yaml: "${bad}" does not apply to ${ex.name}`)
        return Array.from({ length: count }, () => ({ ...set }))
      })
      return { exerciseId: ex.id, superset: i.superset, sets }
    }),
  }))
  return { library, workouts }
}
