import { useEffect, useState } from 'react'
import { get, set } from 'idb-keyval'
import type { State } from '../domain/types'
import { workouts } from '../domain/seed'

const KEY = 'workout-tracker'
const initial: State = { version: 1, history: [], current: 0, nextWorkoutId: workouts[0].id }

/** Every change is written to IndexedDB at once; there is no save button. */
export function useStore() {
  const [state, setState] = useState<State>()
  const [error, setError] = useState(false)
  useEffect(() => {
    get<State>(KEY).then(s => setState(s ?? initial)).catch(() => { setError(true); setState(initial) })
  }, [])
  useEffect(() => {
    if (state) set(KEY, state).then(() => setError(false)).catch(() => setError(true))
  }, [state])
  const update = (fn: (s: State) => State) => setState(s => s && fn(s))
  return { state, update, error }
}
export type Update = ReturnType<typeof useStore>['update']
