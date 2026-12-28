import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient, type Session } from '@supabase/supabase-js'
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../config'
import { markSent, merge, pending, type Row } from '../domain/sync'
import type { State } from '../domain/types'

export const supabase = SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY) : undefined

async function pull(): Promise<Row[]> {
  const rows: Row[] = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase!.from('records').select('kind,id,data,deleted,updated_at')
      .order('kind').order('id').range(from, from + 999)
    if (error) throw error
    rows.push(...data as Row[])
    if (data.length < 1000) return rows
  }
}

async function push(rows: Row[]) {
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await supabase!.from('records').upsert(rows.slice(i, i + 200), { onConflict: 'user_id,kind,id' })
    if (error) throw error
  }
}

/** Syncs on sign-in, shortly after any change, on reconnecting and on returning to the app. */
export function useSync(state: State | undefined, apply: (fn: (s: State) => State) => void) {
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState('')
  const latest = useRef(state)
  latest.current = state
  const busy = useRef(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  const sync = useCallback(async () => {
    if (!supabase || !userId || !latest.current || busy.current) return
    busy.current = true
    setStatus('Syncing…')
    try {
      const rows = await pull()
      apply(s => merge(s, rows))
      const out = pending(merge(latest.current!, rows))
      await push(out)
      apply(s => markSent(s, out))
      setStatus(`Synced at ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`)
    } catch (e) {
      setStatus(navigator.onLine ? `Sync failed: ${(e as { message?: string }).message ?? 'unknown error'}` : 'Offline. Changes will sync later.')
    } finally {
      busy.current = false
    }
  }, [userId, apply])

  const waiting = state ? Object.values(state.stamps).filter(s => s.dirty).length : 0
  const changes = state ? Object.values(state.stamps).reduce((n, s) => Math.max(n, s.dirty ? s.at : 0), 0) : 0
  const loaded = !!state
  useEffect(() => { void sync() }, [sync, loaded])
  useEffect(() => {
    if (!waiting) return
    const id = setTimeout(sync, 2000)
    return () => clearTimeout(id)
  }, [waiting, changes, sync])
  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible') void sync() }
    window.addEventListener('online', wake)
    document.addEventListener('visibilitychange', wake)
    return () => { window.removeEventListener('online', wake); document.removeEventListener('visibilitychange', wake) }
  }, [sync])

  return { session, status, sync }
}
