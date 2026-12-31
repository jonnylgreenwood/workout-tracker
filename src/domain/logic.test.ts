import { describe as suite, expect, it } from 'vitest'
import { addSet, adjustTimer, afterSet, finish, nextInRotation, pages, pauseTimer, previousSets, previousFailed, remainingMs, resumeTimer, startSession, startTimer, totalKg, upNext, removeFromSession, swapInSession } from './logic'
import { library, workouts } from './seed'
import { load } from './load'

const upper = () => startSession(workouts[0], library, 1000)

suite('sets', () => {
  it('copies the preceding set and stays independent', () => {
    const e = addSet(upper().exercises[0])
    expect(e.sets[4].actual).toEqual({ weightKg: 60, reps: 8 })
    e.sets[4].actual.reps = 3
    expect(e.sets[3].actual.reps).toBe(8)
  })
  it('totals sled components', () => expect(totalKg({ baseKg: 20, addedKg: 40 })).toBe(60))
  it('does not change the template', () => {
    upper().exercises[0].sets[0].actual.weightKg = 99
    expect(workouts[0].items[0].sets[0].weightKg).toBe(50)
  })
})

suite('supersets', () => {
  it('alternates and rests only after a round', () => {
    const s = upper()
    s.exercises[2].sets[0].status = 'done'
    expect(afterSet(s.exercises, 2, 0)).toEqual({ next: 3, rest: false })
    s.exercises[3].sets[0].status = 'done'
    expect(afterSet(s.exercises, 3, 0)).toEqual({ next: 2, rest: true })
  })
})

suite('pages', () => {
  it('puts superset members on one screen', () => expect(pages(upper().exercises)).toEqual([[0], [1], [2, 3]]))
})

suite('timer', () => {
  it('is calculated from timestamps', () => expect(remainingMs(startTimer(90, 0), 30_000)).toBe(60_000))
  it('pauses, adjusts and resumes', () => {
    const p = adjustTimer(pauseTimer(startTimer(90, 0), 30_000), 30, 50_000)
    expect(remainingMs(resumeTimer(p, 100_000), 100_000)).toBe(90_000)
  })
})

suite('history', () => {
  it('shows only completed previous values', () => {
    const s = upper(); s.exercises[0].sets[0].status = 'done'
    const prev = previousSets([finish(s, 'completed', 2000)], 'bench')
    expect(prev[0]).toEqual({ weightKg: 50, reps: 12 })
    expect(prev[1]).toBeUndefined()
  })
  it('advances rotation only for rotation workouts', () => {
    expect(nextInRotation(['a', 'b'], 'b', 'b')).toBe('a')
    expect(nextInRotation(['a', 'b'], 'other', 'b')).toBe('b')
  })
})

suite('rest and YAML', () => {
  it('uses per-set rest and copies it to a new set', () => {
    const e = upper().exercises[0]
    expect(e.sets.map(x => x.restSec)).toEqual([90, 120, 120, 120])
    e.sets[3].restSec = 150
    expect(addSet(e).sets[4].restSec).toBe(150)
  })
  it('names the mistake in a bad file', () => {
    expect(() => load('a: { name: A, profile: reps, rest: 60 }', '[{ id: w, name: W, exercises: [{ exercise: b, sets: [] }] }]')).toThrow('unknown exercise "b"')
  })
})

suite('superset order', () => {
  it('always goes A1 then A2 in each round', () => {
    const s = upper()
    const order: string[] = []
    for (let u = upNext(s.exercises, [2, 3]); u; u = upNext(s.exercises, [2, 3])) {
      order.push(`${u.n - 1}.${u.k + 1}`)
      s.exercises[u.n].sets[u.k].status = 'done'
    }
    expect(order).toEqual(['1.1', '2.1', '1.2', '2.2', '1.3', '2.3'])
  })
})

suite('starting values', () => {
  it('uses the plan, and last time only where the plan is blank', () => {
    const s = upper()
    s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], status: 'done', actual: { weightKg: 52.5, reps: 11 } }
    const history = [finish(s, 'completed', 2000)]
    expect(startSession(workouts[0], library, 5000, history).exercises[0].sets[0].actual).toEqual({ weightKg: 50, reps: 12 })
    const blank = { ...workouts[0], items: [{ exerciseId: 'bench', sets: [{ reps: 15 }, { weightKg: 0, reps: 10 }] }] }
    const next = startSession(blank, library, 5000, history).exercises[0].sets
    expect(next[0].actual).toEqual({ weightKg: 52.5, reps: 15 })
    expect(next[1].actual).toEqual({ reps: 10 })
  })
})

suite('changing exercises mid-workout', () => {
  const other = library.find(e => e.id === 'row')!
  it('swaps in place', () => {
    const s = upper()
    const out = swapInSession(s.exercises, s.exercises[0].id, other, { weightKg: 30, reps: 8 })
    expect(out.map(e => e.exerciseId)).toEqual(['row', 'incline', 'curl', 'tri'])
    expect(out[0].sets).toHaveLength(4)
  })
  it('keeps done sets when swapping or removing', () => {
    const s = upper(); s.exercises[0].sets[0].status = 'done'
    const out = swapInSession(s.exercises, s.exercises[0].id, other, {})
    expect(out.slice(0, 2).map(e => [e.exerciseId, e.sets.length])).toEqual([['bench', 1], ['row', 3]])
    expect(removeFromSession(s.exercises, s.exercises[0].id)[0].sets).toHaveLength(1)
    expect(removeFromSession(s.exercises, s.exercises[1].id).map(e => e.exerciseId)).toEqual(['bench', 'curl', 'tri'])
  })
  it('keeps a superset in step after a swap', () => {
    const s = upper(); s.exercises[2].sets[0].status = 'done'; s.exercises[3].sets[0].status = 'done'
    const out = swapInSession(s.exercises, s.exercises[2].id, other, {})
    expect(upNext(out, pages(out).at(-1)!)).toEqual({ n: 3, k: 1 })
  })
})

suite('failed reps', () => {
  it('shows with last time and is not carried into a new session', () => {
    const s = upper(); s.exercises[0].sets[0] = { ...s.exercises[0].sets[0], status: 'done', failed: true }
    const history = [finish(s, 'completed', 2000)]
    expect(previousFailed(history, 'bench')[0]).toBe(true)
    expect(startSession(workouts[0], library, 5000, history).exercises[0].sets[0].failed).toBeUndefined()
  })
})
