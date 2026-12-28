import { NumberField, REST_CHOICES } from './NumberField'

/** Rest taken after a set, chosen in place between the set rows. */
export function RestField({ set, value, onChange }: { set: number; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex items-center justify-center gap-2 text-sm text-dim">
      Rest
      <div className="w-20"><NumberField name={`Rest after set ${set}, seconds`} value={value} choices={REST_CHOICES} onChange={onChange} /></div>
      seconds
    </div>
  )
}
