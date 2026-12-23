const LABELS = { full_name: 'Name', education: 'Education', class_from: 'Class range', class_to: 'Class range', subjects_taught: 'Subjects', subjects: 'Subjects',
  country: 'Location', state: 'Location', city: 'Location', expected_fee: 'Expected fee', fee_period: 'Expected fee', fee_currency: 'Expected fee',
  class: 'Class', school_board: 'School board', photo: 'Photo', aadhar_doc: 'ID card', resume_doc: 'Resume' };

// Shown on a user's own profile while some of their changes wait for admin approval.
export default function PendingBanner({ pending, onCancel }) {
  const names = [...new Set(Object.keys(pending || {}).map(k => LABELS[k] || k))];
  if (!names.length) return null;
  return (
    <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-900/20 text-sm flex items-start justify-between gap-3">
      <p className="text-amber-200">⏳ Waiting for admin approval: <b>{names.join(', ')}</b>. Your current details stay live until then.</p>
      <button type="button" onClick={onCancel} className="text-xs underline text-amber-300 whitespace-nowrap">Cancel request</button>
    </div>
  );
}
