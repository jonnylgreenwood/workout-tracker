import { FIELDS, uid } from './logic'
import type { Profile, SetPlan, Workout } from './types'

type Item = Workout['items'][number]

export const newWorkout = (all: Workout[]): Workout =>
  ({ id: uid(), name: 'New workout', order: Math.max(-1, ...all.map(w => w.order)) + 1, items: [] })

/** "Week 1" becomes "Week 2"; a name without a number gets "copy". */
function nextName(name: string, taken: string[]): string {
  const m = name.match(/^(.*?)(\d+)\s*$/)
  if (!m) return `${name} copy`
  let n = Number(m[2])
  do n++; while (taken.includes(`${m[1]}${n}`))
  return `${m[1]}${n}`
}

export function duplicateWorkout(all: Workout[], id: string): Workout {
  const w = all.find(x => x.id === id)!
  return { ...structuredClone(w), id: uid(), name: nextName(w.name, all.map(x => x.name)), order: newWorkout(all).order }
}

/** Only workouts outside a group take turns as "next up". */
export const rotation = (all: Workout[]) => all.filter(w => !w.group?.trim())

/** A superset is a run of neighbours sharing a letter. Relabels the runs A, B, … and clears lone members. */
export function normalise(items: Item[], linked = items.map((x, n) => !!x.superset && items[n + 1]?.superset === x.superset)): Item[] {
  let group = -1
  return items.map((item, n) => {
    const before = n > 0 && linked[n - 1]
    const after = n < items.length - 1 && linked[n]
    if (!before && after) group++
    return { ...item, superset: before || after ? String.fromCharCode(65 + group) : undefined }
  })
}

/** Join or separate an exercise and the one below it. */
export function toggleLink(items: Item[], n: number): Item[] {
  const linked = items.map((x, i) => !!x.superset && items[i + 1]?.superset === x.superset)
  linked[n] = !linked[n]
  return normalise(items, linked)
}

export function move(items: Item[], n: number, by: -1 | 1): Item[] {
  const to = n + by
  if (to < 0 || to >= items.length) return items
  const out = [...items]
  const [item] = out.splice(n, 1)
  out.splice(to, 0, { ...item, superset: undefined })
  return normalise(out)
}

/** What a new set starts with. A weight of 0 means "fill in from last time". */
export const STARTING: SetPlan = { weightKg: 0, reps: 10, baseKg: 20, addedKg: 0, distanceM: 20, seconds: 30, intensity: 50, minutes: 5 }

/** Rewrites the planned sets when an exercise changes what it records, keeping whatever still applies. */
export function convertPlans(workouts: Workout[], exerciseId: string, profile: Profile): Workout[] {
  const half = (n: number) => Math.round(n * 2) / 2
  return workouts.map(w => !w.items.some(i => i.exerciseId === exerciseId) ? w : { ...w, items: w.items.map(i =>
    i.exerciseId !== exerciseId ? i : { ...i, sets: i.sets.map(set => {
      const known: SetPlan = { ...set }
      if (known.minutes === undefined && known.seconds !== undefined) known.minutes = half(known.seconds / 60)
      if (known.seconds === undefined && known.minutes !== undefined) known.seconds = known.minutes * 60
      return {
        ...Object.fromEntries(FIELDS[profile].map(f => [f.key, known[f.key] ?? STARTING[f.key]])),
        ...(set.rest !== undefined ? { rest: set.rest } : {}),
      }
    }) }) })
}
