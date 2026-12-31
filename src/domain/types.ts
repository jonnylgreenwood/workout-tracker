export type Profile = 'weight_reps' | 'dumbbell' | 'sled_full' | 'reps' | 'duration' | 'minutes' | 'rower'
export type FieldKey = 'weightKg' | 'baseKg' | 'addedKg' | 'reps' | 'distanceM' | 'seconds' | 'intensity' | 'minutes'
export type Values = Partial<Record<FieldKey, number>>

export interface Exercise { id: string; name: string; profile: Profile; restSec: number; description?: string; notes?: string; primaryMuscles?: string; secondaryMuscles?: string }
export type SetPlan = Values & { rest?: number }
export interface Workout {
  id: string; name: string; order: number; group?: string
  items: { exerciseId: string; sets: SetPlan[]; superset?: string }[]
}

export type SetStatus = 'pending' | 'done' | 'skipped'
export interface SessionSet {
  id: string; prescribed: Values; actual: Values; status: SetStatus; completedAt?: number; restSec?: number
  /** A rep would not go up. Recorded for information; nothing is adjusted because of it. */
  failed?: boolean
}
/** Snapshot of the exercise at the time of training, so later edits never change history. */
export interface SessionExercise {
  id: string; exerciseId: string; name: string; profile: Profile; restSec: number
  description?: string; notes?: string; superset?: string; sets: SessionSet[]
}
export interface Session {
  id: string; workoutId: string; workoutName: string
  startedAt: number; endedAt?: number
  status: 'active' | 'completed' | 'abandoned'
  exercises: SessionExercise[]
}
export interface Stamp { at: number; dirty: boolean; deleted?: boolean }
export interface Timer { durationMs: number; endsAt?: number; pausedMs?: number }
export interface State {
  version: 1; active?: Session; history: Session[]; timer?: Timer
  library: Exercise[]; workouts: Workout[]
  /** When each synced record last changed, keyed "kind:id". */
  stamps: Record<string, Stamp>
  current: number; nextWorkoutId: string; notes?: Record<string, string>
}
