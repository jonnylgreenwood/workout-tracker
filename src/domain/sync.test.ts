import { describe, expect, it } from 'vitest'
import { convertPlans, duplicateWorkout, rotation, move, toggleLink } from './builder'
import { library, workouts } from './seed'
import { addStarters, ensureStamps, markSent, merge, pending, stamp } from './sync'
import type { State } from './types'

const fresh = (): State => ensureStamps({ version: 1, history: [], current: 0, nextWorkoutId: 'upper-a', library, workouts, stamps: {} })
const rename = (s: State, name: string, now: number) => stamp(s, { ...s, workouts: s.workouts.map((w, i) => i ? w : { ...w, name }) }, now)
/** A stand-in for the server table, with the same newest-wins rule as the database trigger. */
function server() {
  const rows = new Map<string, ReturnType<typeof pending>[number]>()
  return (s: State) => {
    const merged = merge(s, [...rows.values()])
    const out = pending(merged)
    for (const r of out) { const key = `${r.kind}:${r.id}`; if (!rows.has(key) || r.updated_at > rows.get(key)!.updated_at) rows.set(key, structuredClone(r)) }
    return markSent(merged, out)
  }
}

describe('sync', () => {
  it('carries an edit to another device and leaves nothing waiting', () => {
    const sync = server()
    const pc = sync(rename(fresh(), 'Push day', 100))
    const phone = sync(fresh())
    expect(phone.workouts[0].name).toBe('Push day')
    expect(pending(pc)).toEqual([])
    expect(pending(phone)).toEqual([])
  })
  it('keeps the newer of two offline edits', () => {
    const sync = server()
    sync(rename(fresh(), 'newer', 200))
    expect(sync(rename(fresh(), 'older', 100)).workouts[0].name).toBe('newer')
  })
  it('does not bring back a deleted workout from a new device', () => {
    const sync = server()
    const a = fresh()
    sync(stamp(a, { ...a, workouts: a.workouts.slice(1) }, 100))
    expect(sync(fresh()).workouts.map(w => w.id)).toEqual(workouts.slice(1).map(w => w.id))
  })
  it('keeps a change made while sending', () => {
    const s = rename(fresh(), 'one', 100)
    const sent = pending(s)
    expect(pending(markSent(rename(s, 'two', 200), sent)).map(r => r.updated_at)).toEqual([200])
  })
})

describe('builder', () => {
  const items = workouts[0].items
  it('links, unlinks and moves supersets', () => {
    expect(toggleLink(items, 0).map(i => i.superset)).toEqual(['A', 'A', 'B', 'B'])
    expect(toggleLink(items, 2).map(i => i.superset)).toEqual([undefined, undefined, undefined, undefined])
    expect(move(items, 3, -1).map(i => i.exerciseId)).toEqual(['bench', 'incline', 'tri', 'curl'])
    expect(move(items, 3, -1).every(i => !i.superset)).toBe(true)
  })
  it('duplicates independently', () => {
    const copy = duplicateWorkout(workouts, 'upper-a')
    copy.items[0].sets[0].reps = 1
    expect(items[0].sets[0].reps).toBe(12)
  })
})

describe('new starting content', () => {
  it('reaches an existing device once, and stays deleted', () => {
    const old = { ...fresh(), workouts: workouts.slice(0, 1), stamps: {} }
    expect(addStarters(old, library, workouts).workouts).toHaveLength(workouts.length)
    const a = fresh()
    const deleted = stamp(a, { ...a, workouts: a.workouts.filter(w => w.id !== 'pt-lower-body') }, 100)
    expect(addStarters(deleted, library, workouts).workouts.some(w => w.id === 'pt-lower-body')).toBe(false)
  })
})

describe('changing what an exercise records', () => {
  it('keeps what still applies, including rest', () => {
    const out = convertPlans(workouts, 'bench', 'reps')[0].items[0].sets[0]
    expect(out).toEqual({ reps: 12, rest: 90 })
    expect(convertPlans(workouts, 'bench', 'rower')[0].items[0].sets[0]).toEqual({ intensity: 50, minutes: 5, rest: 90 })
  })
})

describe('groups and minutes', () => {
  it('counts up numbered names and keeps the group', () => {
    const all = [{ ...workouts[0], name: 'Handstand week 1', group: 'Inversions' }]
    const copy = duplicateWorkout(all, all[0].id)
    expect([copy.name, copy.group]).toEqual(['Handstand week 2', 'Inversions'])
    expect(rotation([...all, workouts[1]])).toEqual([workouts[1]])
  })
  it('converts seconds to minutes', () => {
    const w = [{ ...workouts[0], items: [{ exerciseId: 'yoga', sets: [{ seconds: 600 }] }] }]
    expect(convertPlans(w, 'yoga', 'minutes')[0].items[0].sets[0]).toEqual({ minutes: 10 })
  })
})
