import { useState } from 'react'
import { supabase, type useSync } from './useSync'

export function SyncPanel({ sync }: { sync: ReturnType<typeof useSync> }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (!supabase) return <p className="text-sm text-dim">Sync is not set up yet, so your data is only on this device.</p>

  if (sync.session) return (
    <section className="flex flex-col gap-2">
      <p className="text-sm text-dim">Signed in as {sync.session.user.email}. <span role="status">{sync.status}</span></p>
      <div className="flex gap-2">
        <button className="btn" onClick={sync.sync}>Sync now</button>
        <button className="btn" onClick={() => supabase!.auth.signOut()}>Sign out</button>
      </div>
    </section>
  )

  const field = 'mt-1 block min-h-12 w-full rounded-md border border-line bg-card px-3 text-base text-ink'
  return (
    <form className="flex flex-col gap-2" onSubmit={async e => {
      e.preventDefault()
      const form = new FormData(e.currentTarget)
      setBusy(true); setError('')
      const { error } = await supabase!.auth.signInWithPassword({ email: String(form.get('email')), password: String(form.get('password')) })
      setBusy(false); if (error) setError(error.message)
    }}>
      <h2 className="font-bold">Sign in to sync</h2>
      <label className="text-sm text-dim">Email<input id="email" name="email" type="email" autoComplete="username" required className={field} /></label>
      <label className="text-sm text-dim">Password<input id="password" name="password" type="password" autoComplete="current-password" required className={field} /></label>
      {error && <p role="alert" className="text-go">{error}</p>}
      <button className="btn" disabled={busy}>Sign in</button>
    </form>
  )
}
