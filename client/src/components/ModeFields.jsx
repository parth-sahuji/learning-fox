// Lesson-mode inputs shared by Register and both Profile pages. Native radios / checkboxes / <select>.
const ZONES = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || '';

const chip = (on) => `flex-1 text-center px-3 py-2 rounded-xl border text-sm font-medium cursor-pointer transition-all ${on ? 'bg-brand-500 border-brand-500 text-white' : 'border-[var(--border)] text-[var(--text-secondary)] hover:border-brand-400'}`;

// Student: online / in person / either.
export function StudentMode({ value, onChange }) {
  return (
    <div>
      <label className="label">Lesson Mode</label>
      <div className="flex gap-2">
        {[['online', 'Online'], ['offline', 'In person'], ['either', 'Either']].map(([k, label]) => (
          <label key={k} className={chip(value === k)}>
            <input type="radio" name="lesson_mode" className="sr-only" checked={value === k} onChange={() => onChange(k)} />
            {label}
          </label>
        ))}
      </div>
    </div>
  );
}

// Tutor: willing to teach online and/or in person (at least one), plus timezone so students see the right times.
export function TutorMode({ online, offline, timezone, onChange }) {
  return (
    <div className="space-y-3">
      <div>
        <label className="label">I can teach</label>
        <div className="flex gap-2">
          <label className={chip(online)}>
            <input type="checkbox" className="sr-only" checked={online} onChange={e => onChange({ teaches_online: e.target.checked })} />Online
          </label>
          <label className={chip(offline)}>
            <input type="checkbox" className="sr-only" checked={offline} onChange={e => onChange({ teaches_offline: e.target.checked })} />In person
          </label>
        </div>
        {!online && !offline && <p className="text-xs text-red-500 mt-1">Choose online, in person, or both.</p>}
      </div>
      <div>
        <label className="label">Your Timezone</label>
        {ZONES.length
          ? <select className="input" value={timezone} onChange={e => onChange({ timezone: e.target.value })}>
              {!ZONES.includes(timezone) && <option value={timezone}>{timezone || 'Select'}</option>}
              {ZONES.map(z => <option key={z} value={z}>{z}</option>)}
            </select>
          : <input className="input" placeholder="e.g. Asia/Kolkata" value={timezone} onChange={e => onChange({ timezone: e.target.value })} />}
      </div>
    </div>
  );
}
