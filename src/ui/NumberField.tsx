import { useState } from 'react'

const range = (max: number, step: number) => Array.from({ length: Math.floor(max / step) + 1 }, (_, i) => i * step)

/** A number chosen from a dropdown (a scroll wheel on iPhone), with typing as a fallback for odd values. */
export function NumberField({ name, value, choices, onChange }: { name: string; value: number; choices: number[]; onChange: (v: number) => void }) {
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
      {options.map(n => <option key={n} value={n}>{n}</option>)}
      <option value="other">Other…</option>
    </select>
  )
}

const merge = (...lists: number[][]) => [...new Set(lists.flat())].sort((a, b) => a - b)
export const REST_CHOICES = range(600, 15)
export const CHOICES = {
  weight: range(300, 2.5),
  dumbbell: merge(range(80, 1), range(80, 2.5)),
  reps: range(100, 1),
  sled: range(400, 2.5),
  metres: range(200, 5),
  seconds: range(600, 5),
}
