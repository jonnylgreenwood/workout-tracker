import { useState } from 'react'
import type { FieldKey, Profile } from '../domain/types'

const range = (max: number, step: number) => Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step)

/** A number chosen from a dropdown (a scroll wheel on iPhone), with typing as a fallback for odd values. */
export function NumberField({ name, value, choices, onChange, zero }: { name: string; value: number; choices: number[]; onChange: (v: number) => void; zero?: string }) {
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState('')
  const box = 'h-11 w-full min-w-0 rounded-md border border-line bg-bg text-center text-lg font-bold text-ink'
  if (typing) return (
    <input autoFocus inputMode="decimal" aria-label={name} className={box} value={draft} placeholder={String(value)}
      onBlur={() => setTyping(false)} onKeyDown={e => e.key === 'Enter' && e.currentTarget.blur()}
      onChange={e => {
        const t = e.target.value.replace(',', '.')
        if (!/^\d*\.?\d*$/.test(t)) return
        setDraft(t)
        if (t !== '' && t !== '.') onChange(Number(t))
      }} />
  )
  const options = choices.includes(value) ? choices : [...choices, value].sort((a, b) => a - b)
  return (
    <select aria-label={name} className={`${box} appearance-none`} style={{ textAlignLast: 'center' }} value={value}
      onChange={e => {
        if (e.target.value === 'other') { setDraft(''); setTyping(true) } else onChange(Number(e.target.value))
      }}>
      {options.map(n => <option key={n} value={n}>{n === 0 && zero ? zero : n}</option>)}
      <option value="other">Other…</option>
    </select>
  )
}

const merge = (...lists: number[][]) => [...new Set(lists.flat())].sort((a, b) => a - b)
export const REST_CHOICES = range(600, 15)
export const CHOICES = {
  rest: REST_CHOICES,
  weight: range(300, 2.5),
  dumbbell: merge(range(80, 1), range(80, 2.5)),
  reps: range(100, 1),
  sled: range(400, 2.5),
  metres: range(200, 5),
  seconds: merge(range(600, 5), range(3600, 60)),
  intensity: range(100, 1),
  minutes: merge(range(30, 0.5), range(120, 1)),
}

export function choicesFor(profile: Profile, key: FieldKey): number[] {
  if (key === 'reps') return CHOICES.reps
  if (key === 'distanceM') return CHOICES.metres
  if (key === 'seconds') return CHOICES.seconds
  if (key === 'intensity') return CHOICES.intensity
  if (key === 'minutes') return CHOICES.minutes
  if (key !== 'weightKg') return CHOICES.sled
  return profile === 'dumbbell' ? CHOICES.dumbbell : CHOICES.weight
}
