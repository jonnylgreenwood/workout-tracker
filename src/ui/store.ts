import { useCallback, useEffect, useState } from 'react'
import { get, set } from 'idb-keyval'
import type { State } from '../domain/types'
import { library, workouts } from '../domain/seed'
import { addStarters, ensureStamps, stamp } from '../domain/sync'

const KEY = 'workout-tracker'

/** Fills in the starting workouts on a new device, and upgrades data saved by earlier versions. */
function restore(saved?: Partial<State>): State {
  return ensureStamps(addStarters({ version: 1, history: [], current: 0, nextWorkoutId: workouts[0].id, library, workouts, stamps: {}, ...saved }, library, workouts))
}

/** Every change is written to IndexedDB at once; there is no save button. */
export function useStore() {
  const [state, setState] = useState<State>()
  const [error, setError] = useState(false)
  useEffect(() => {
    get<State>(KEY).then(s => setState(restore(s))).catch(() => { setError(true); setState(restore()) })
  }, [])
  useEffect(() => {
    if (state) set(KEY, state).then(() => setError(false)).catch(() => setError(true))
  }, [state])
  /** For the user's own edits: notes what changed so it can be synced. */
  const update = (fn: (s: State) => State) => setState(s => s && stamp(s, fn(s), Date.now()))
  /** For changes that came from the server. */
  const apply = useCallback((fn: (s: State) => State) => setState(s => s && fn(s)), [])
  return { state, update, apply, error }
}
export type Update = ReturnType<typeof useStore>['update']
