import type { Exercise, FieldKey, Profile, Session, SessionExercise, SessionSet, SetPlan, Timer, Values, Workout } from './types'

export const FIELDS: Record<Profile, { key: FieldKey; label: string; step: number }[]> = {
  weight_reps: [{ key: 'weightKg', label: 'kg', step: 2.5 }, { key: 'reps', label: 'reps', step: 1 }],
  dumbbell: [{ key: 'weightKg', label: 'kg each', step: 1 }, { key: 'reps', label: 'reps', step: 1 }],
  sled_full: [{ key: 'baseKg', label: 'sled kg', step: 5 }, { key: 'addedKg', label: 'plates kg', step: 5 }, { key: 'distanceM', label: 'metres', step: 5 }],
  reps: [{ key: 'reps', label: 'reps', step: 1 }],
  duration: [{ key: 'seconds', label: 'seconds', step: 5 }],
  minutes: [{ key: 'minutes', label: 'min', step: 0.5 }],
  rower: [{ key: 'intensity', label: 'intensity', step: 1 }, { key: 'minutes', label: 'min', step: 0.5 }],
}

export const uid = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

export const totalKg = (v: Values) => (v.baseKg ?? 0) + (v.addedKg ?? 0)

export function describe(profile: Profile, v: Values): string {
  switch (profile) {
    case 'sled_full': return `${totalKg(v)} kg × ${v.distanceM ?? 0} m`
    case 'reps': return `${v.reps ?? 0} reps`
    case 'minutes': return `${v.minutes ?? 0} min`
    case 'rower': return `${v.intensity ?? 0} × ${v.minutes ?? 0} min`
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
      const ex = library.find(e => e.id === i.exerciseId)!
      const last = previousSets(history, ex.id, ex.profile)
      return makeExercise(ex, i.sets.map((s, n) => {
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

/** The sets from the most recent time this exercise was done, matched by position. */
function lastSets(history: Session[], exerciseId: string, profile?: Profile): SessionSet[] {
  for (const s of [...history].sort((a, b) => b.startedAt - a.startedAt)) {
    const sets = s.exercises.filter(e => e.exerciseId === exerciseId && (!profile || e.profile === profile)).flatMap(e => e.sets)
    if (sets.some(x => x.status === 'done')) return sets
  }
  return []
}

/** Most recent completed values for this exercise. Never invents missing sets. */
export function previousSets(history: Session[], exerciseId: string, profile?: Profile): (Values | undefined)[] {
  return lastSets(history, exerciseId, profile).map(x => x.status === 'done' ? x.actual : undefined)
}

export function previousFailed(history: Session[], exerciseId: string, profile?: Profile): boolean[] {
  return lastSets(history, exerciseId, profile).map(x => x.status === 'done' && !!x.failed)
}

/** Failing a rep only means something where reps are counted. */
export const countsReps = (profile: Profile) => FIELDS[profile].some(f => f.key === 'reps')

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

const isPending = (x: SessionSet) => x.status === 'pending'

/** Drops an exercise from today's session. Anything already done or skipped is kept. */
export function removeFromSession(list: SessionExercise[], id: string): SessionExercise[] {
  return list.flatMap(e => {
    if (e.id !== id) return [e]
    const kept = e.sets.filter(x => !isPending(x))
    return kept.some(x => x.status === 'done') ? [{ ...e, superset: undefined, sets: kept }] : []
  })
}

/** Puts another exercise in the same place, with as many sets as were left to do. */
export function swapInSession(list: SessionExercise[], id: string, ex: Exercise, values: Values): SessionExercise[] {
  const at = list.findIndex(e => e.id === id)
  const old = list[at]
  // In a superset, rounds already gone by are marked skipped so the two stay in step.
  const gone = old.superset ? old.sets.filter(x => !isPending(x)).length : 0
  const left = Math.max(1, old.sets.filter(isPending).length)
  const next = makeExercise(ex, Array.from({ length: gone + left }, () => values), old.superset)
  next.sets = next.sets.map((x, n) => n < gone ? { ...x, status: 'skipped' } : x)
  return [...list.slice(0, at), ...removeFromSession([old], id), next, ...list.slice(at + 1)]
}
