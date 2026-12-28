import { useEffect, useRef, useState } from 'react'
import type { Timer } from '../domain/types'
import { adjustTimer, pauseTimer, remainingMs, resumeTimer, startTimer } from '../domain/logic'
import type { Update } from './store'

let audio: AudioContext | undefined
/** Browsers only allow sound after a tap, so this is called from the Complete button. */
export function unlockSound() {
  try { audio ??= new AudioContext(); void audio.resume() } catch { /* no sound available */ }
}
function beep() {
  if (!audio) return
  const o = audio.createOscillator(); o.frequency.value = 880; o.connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.4)
}

export function RestBar({ timer, restSec, update }: { timer?: Timer; restSec: number; update: Update }) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const tick = () => setNow(Date.now())
    tick()
    const id = setInterval(tick, 250)
    document.addEventListener('visibilitychange', tick)
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', tick) }
  }, [timer])

  const left = timer ? remainingMs(timer, Math.max(now, Date.now())) : 0
  const wasRunning = useRef(false)
  useEffect(() => {
    if (wasRunning.current && timer && left === 0) { beep(); navigator.vibrate?.(300) }
    wasRunning.current = !!timer && left > 0
  }, [left, timer])

  if (!timer) return <button className="btn" onClick={() => { unlockSound(); update(s => ({ ...s, timer: startTimer(restSec, Date.now()) })) }}>Start rest ({restSec} s)</button>

  const secs = Math.ceil(left / 1000)
  const paused = timer.pausedMs !== undefined
  const change = (fn: (t: Timer, now: number) => Timer) => update(s => ({ ...s, timer: s.timer && fn(s.timer, Date.now()) }))
  return (
    <section aria-label="Rest timer" className={`sticky z-20 rounded-md border bg-card p-3 ${left ? 'border-go' : 'border-done'}`} style={{ top: 'env(safe-area-inset-top, 0px)' }}>
      <div className="flex items-baseline justify-between">
        <span className="text-dim">{left ? (paused ? 'Rest paused' : 'Resting') : 'Rest over'}</span>
        <span className={`text-5xl font-extrabold ${left ? 'text-go' : 'text-done'}`}>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')}</span>
      </div>
      <div className="my-2 h-1.5 bg-line"><div className="h-full bg-go" style={{ width: `${timer.durationMs ? (left / timer.durationMs) * 100 : 0}%` }} /></div>
      <div className="grid grid-cols-4 gap-2">
        <button className="btn !px-1" onClick={() => change((t, n) => adjustTimer(t, -30, n))}>−30 s</button>
        <button className="btn !px-1" onClick={() => change((t, n) => adjustTimer(t, 30, n))}>+30 s</button>
        <button className="btn !px-1" disabled={!left} onClick={() => change(paused ? resumeTimer : pauseTimer)}>{paused ? 'Resume' : 'Pause'}</button>
        <button className="btn !px-1" onClick={() => update(s => ({ ...s, timer: undefined }))}>{left ? 'Skip' : 'Close'}</button>
      </div>
    </section>
  )
}
