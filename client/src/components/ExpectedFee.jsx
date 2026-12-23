// Expected fee (teacher) or budget (student): an estimate that helps admin match people. Only admin sees it.
export default function ExpectedFee({ label, amount, period, currency, onChange }) {
  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex gap-2 items-center">
        <span className="px-3 py-2 rounded-xl border border-[var(--border)] text-sm text-[var(--text-secondary)]">{currency}</span>
        <input type="number" min="0" step="any" className="input flex-1" placeholder="e.g. 500"
          value={amount ?? ''} onChange={e => onChange({ expected_fee: e.target.value === '' ? null : e.target.value })} />
        <select className="input w-32" value={period || 'month'} onChange={e => onChange({ fee_period: e.target.value })}>
          <option value="hour">per hour</option>
          <option value="month">per month</option>
        </select>
      </div>
      <p className="text-xs text-[var(--text-secondary)] mt-1">Just an estimate to help us match you. Only our team can see it.</p>
    </div>
  );
}
