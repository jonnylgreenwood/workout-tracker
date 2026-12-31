import type { State } from './types'

export type Kind = 'exercise' | 'workout' | 'session' | 'note' | 'setting'
export interface Row { kind: Kind; id: string; data: unknown; deleted: boolean; updated_at: number }

/** Everything that is shared between devices. A workout in progress and its timer stay on the phone doing it. */
function records(s: State): Map<string, unknown> {
  return new Map<string, unknown>([
    ...s.library.map(e => [`exercise:${e.id}`, e] as const),
    ...s.workouts.map(w => [`workout:${w.id}`, w] as const),
    ...s.history.map(h => [`session:${h.id}`, h] as const),
    ...Object.entries(s.notes ?? {}).map(([id, text]) => [`note:${id}`, text] as const),
    ['setting:next', s.nextWorkoutId],
  ])
}

/** Marks whatever differs between two states as changed now. */
export function stamp(prev: State, next: State, now: number): State {
  const before = records(prev), after = records(next)
  const stamps = { ...next.stamps }
  const at = (key: string) => Math.max(now, (stamps[key]?.at ?? 0) + 1)
  let changed = false
  for (const [key, value] of after) if (before.get(key) !== value) { stamps[key] = { at: at(key), dirty: true }; changed = true }
  for (const key of before.keys()) if (!after.has(key)) { stamps[key] = { at: at(key), dirty: true, deleted: true }; changed = true }
  return changed ? { ...next, stamps } : next
}

/** Records that predate syncing (including the starting workouts) count as oldest, so the server's copy wins. */
export function ensureStamps(s: State): State {
  const stamps = { ...s.stamps }
  for (const key of records(s).keys()) stamps[key] ??= { at: 0, dirty: true }
  return { ...s, stamps }
}

/** Adds starting content this device has never had. Anything deleted keeps its stamp, so stays deleted. */
export function addStarters(s: State, library: State['library'], workouts: State['workouts']): State {
  const unseen = <T extends { id: string }>(kind: Kind, have: T[], all: T[]) =>
    all.filter(x => !s.stamps[`${kind}:${x.id}`] && !have.some(h => h.id === x.id))
  return { ...s, library: [...s.library, ...unseen('exercise', s.library, library)],
    // New arrivals go to the end of the list, in the order they were written.
    workouts: [...s.workouts, ...unseen('workout', s.workouts, workouts)
      .map((w, n) => ({ ...w, order: Math.max(-1, ...s.workouts.map(x => x.order)) + 1 + n }))] }
}

function put<T extends { id: string }>(list: T[], id: string, value: T | undefined): T[] {
  if (!value) return list.filter(x => x.id !== id)
  return list.some(x => x.id === id) ? list.map(x => x.id === id ? value : x) : [...list, value]
}

/** Takes each server record unless this device has a newer edit. */
export function merge(state: State, rows: Row[]): State {
  let s: State = { ...state, stamps: { ...state.stamps } }
  for (const r of rows) {
    const key = `${r.kind}:${r.id}`
    const mine = s.stamps[key]
    if (mine && mine.at > r.updated_at) continue
    s.stamps[key] = { at: r.updated_at, dirty: false, deleted: r.deleted || undefined }
    const value = r.deleted ? undefined : r.data
    if (r.kind === 'exercise') s.library = put(s.library, r.id, value as State['library'][number])
    else if (r.kind === 'workout') s.workouts = put(s.workouts, r.id, value as State['workouts'][number])
    else if (r.kind === 'session') s.history = put(s.history, r.id, value as State['history'][number])
    else if (r.kind === 'note') {
      const notes = { ...s.notes }
      if (value === undefined) delete notes[r.id]; else notes[r.id] = value as string
      s.notes = notes
    } else if (value) s.nextWorkoutId = value as string
  }
  s.workouts = [...s.workouts].sort((a, b) => a.order - b.order)
  s.history = [...s.history].sort((a, b) => b.startedAt - a.startedAt)
  return s
}

export function pending(s: State): Row[] {
  const all = records(s)
  return Object.entries(s.stamps).filter(([, v]) => v.dirty).map(([key, v]) => {
    const cut = key.indexOf(':')
    return { kind: key.slice(0, cut) as Kind, id: key.slice(cut + 1), data: v.deleted ? null : all.get(key) ?? null, deleted: !!v.deleted, updated_at: v.at }
  })
}

/** Clears the flag for rows that reached the server, unless they changed again meanwhile. */
export function markSent(s: State, sent: Row[]): State {
  const stamps = { ...s.stamps }
  for (const r of sent) {
    const key = `${r.kind}:${r.id}`
    if (stamps[key]?.at === r.updated_at) stamps[key] = { ...stamps[key], dirty: false }
  }
  return { ...s, stamps }
}
