import exercises from '../../data/exercises.yaml?raw'
import plans from '../../data/workouts.yaml?raw'
import { load } from './load'

export const { library, workouts } = load(exercises, plans)
