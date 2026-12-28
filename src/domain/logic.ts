import type { Exercise, FieldKey, Profile, Session, SessionExercise, SessionSet, SetPlan, Timer, Values, Workout } from './types'

export const FIELDS: Record<Profile, { key: FieldKey; label: string; step: number }[]> = {
  weight_reps: [{ key: 'weightKg', label: 'kg', step: 2.5 }, { key: 'reps', label: 'reps', step: 1 }],
  dumbbell: [{ key: 'weightKg', label: 'kg each', step: 1 }, { key: 'reps', label: 'reps', step: 1 }],
  sled_full: [{ key: 'baseKg', label: 'sled kg', step: 5 }, { key: 'addedKg', label: 'plates kg', step: 5 }, { key: 'distanceM', label: 'metres', step: 5 }],
  reps: [{ key: 'reps', label: 'reps', step: 1 }],
  duration: [{ key: 'seconds', label: 'seconds', step: 5 }],
}

export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

export const totalKg = (v: Values) => (v.baseKg ?? 0) + (v.addedKg ?? 0)

export function describe(profile: Profile, v: Values): string {
  switch (profile) {
    case 'sled_full': return `${totalKg(v)} kg × ${v.distanceM ?? 0} m`
    case 'reps': return `${v.reps ?? 0} reps`
    case 'duration': return `${v.seconds ?? 0} s`
    default: return `${v.weightKg ?? 0} kg × ${v.reps ?? 0}`
  }
}

const newSet = (v: Values, restSec: number): SessionSet =>
  ({ id: uid(), prescribed: { ...v }, actual: { ...v }, restSec, status: 'pending' })

export function makeExercise(ex: Exercise, sets: SetPlan[], superset?: string): SessionExercise {
  return { id: uid(), exerciseId: ex.id, name: ex.name, profile: ex.profile, restSec: ex.restSec,
    description: ex.description, notes: ex.notes, superset,
    sets: sets.map(({ rest, ...v }) => newSet(v, rest ?? ex.restSec)) }
}

/** The plan is filled in. Anything it leaves blank (usually weight) comes from last time. */
export function startSession(w: Workout, library: Exercise[], now: number, history: Session[] = []): Session {
  return { id: uid(), workoutId: w.id, workoutName: w.name, startedAt: now, status: 'active',
    exercises: w.items.filter(i => library.some(e => e.id === i.exerciseId)).map(i => {
      const last = previousSets(history, i.exerciseId)
      return makeExercise(library.find(e => e.id === i.exerciseId)!, i.sets.map((s, n) => {
        const { weightKg, ...plan } = s
        return { ...last[n], ...plan, ...(weightKg ? { weightKg } : {}) }
      }), i.superset)
    }) }
}

/** A new set copies the preceding one and is independent of it. */
export function addSet(ex: SessionExercise): SessionExercise {
  const last = ex.sets.at(-1)
  return { ...ex, sets: [...ex.sets, newSet(last?.actual ?? {}, last?.restSec ?? ex.restSec)] }
}

/** Most recent completed values for this exercise, matched by set position. Never invents missing sets. */
export function previousSets(history: Session[], exerciseId: string): (Values | undefined)[] {
  for (const s of [...history].sort((a, b) => b.startedAt - a.startedAt)) {
    const sets = s.exercises.filter(e => e.exerciseId === exerciseId).flatMap(e => e.sets)
    if (sets.some(x => x.status === 'done')) return sets.map(x => x.status === 'done' ? x.actual : undefined)
  }
  return []
}

const hasPending = (e: SessionExercise) => e.sets.some(s => s.status === 'pending')

/** The next set of a superset in round order: A1, A2, then A1 again. */
export function upNext(exercises: SessionExercise[], group: number[]): { n: number; k: number } | undefined {
  const rounds = Math.max(0, ...group.map(n => exercises[n].sets.length))
  for (let k = 0; k < rounds; k++)
    for (const n of group) if (exercises[n].sets[k]?.status === 'pending') return { n, k }
}

/** Where to go after set `k` of exercise `i`. A superset rests only once its whole round is finished. */
export function afterSet(exercises: SessionExercise[], i: number, k: number): { next: number; rest: boolean } {
  const ex = exercises[i]
  if (ex.superset) {
    const group = exercises.map((_, n) => n).filter(n => exercises[n].superset === ex.superset)
    const up = upNext(exercises, group)
    if (up) return { next: up.n, rest: group.every(n => exercises[n].sets[k]?.status !== 'pending') }
  } else if (hasPending(ex)) return { next: i, rest: true }
  const later = exercises.findIndex((e, n) => n > i && hasPending(e))
  const next = later >= 0 ? later : exercises.findIndex(hasPending)
  return { next: next >= 0 ? next : i, rest: next >= 0 }
}

// Timers store timestamps, so they stay correct after the phone locks or the app is closed.
export const startTimer = (sec: number, now: number): Timer => ({ durationMs: sec * 1000, endsAt: now + sec * 1000 })
export const remainingMs = (t: Timer, now: number) => Math.max(0, t.pausedMs ?? (t.endsAt ?? now) - now)
export const pauseTimer = (t: Timer, now: number): Timer => ({ durationMs: t.durationMs, pausedMs: remainingMs(t, now) })
export const resumeTimer = (t: Timer, now: number): Timer => ({ durationMs: t.durationMs, endsAt: now + (t.pausedMs ?? 0) })
export function adjustTimer(t: Timer, sec: number, now: number): Timer {
  const left = Math.max(0, remainingMs(t, now) + sec * 1000)
  const durationMs = Math.max(t.durationMs, left)
  return t.pausedMs !== undefined ? { durationMs, pausedMs: left } : { durationMs, endsAt: now + left }
}

/** Next workout in the rotation. Only finishing a rotation workout moves it on. */
export function nextInRotation(rotation: string[], finished: string, current: string): string {
  const i = rotation.indexOf(finished)
  return i < 0 ? current : rotation[(i + 1) % rotation.length]
}

export function finish(s: Session, status: 'completed' | 'abandoned', now: number): Session {
  return { ...s, status, endedAt: now, exercises: s.exercises.map(e => ({ ...e,
    sets: e.sets.map(x => x.status === 'pending' ? { ...x, status: 'skipped' as const } : x) })) }
}

/** Screens of a workout: one per exercise, except that superset members share one. */
export function pages(exercises: SessionExercise[]): number[][] {
  const out: number[][] = []
  const seen = new Map<string, number[]>()
  exercises.forEach((e, n) => {
    const group = e.superset ? seen.get(e.superset) : undefined
    if (group) return void group.push(n)
    out.push([n])
    if (e.superset) seen.set(e.superset, out[out.length - 1])
  })
  return out
}
