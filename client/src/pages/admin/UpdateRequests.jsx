import { useState, useEffect } from 'react';
import api from '../../api';

const LABELS = { full_name: 'Name', education: 'Education', class_from: 'Teach from class', class_to: 'Up to class', subjects_taught: 'Subjects', subjects: 'Subjects',
  country: 'Country', state: 'State', city: 'City', expected_fee: 'Expected fee', fee_period: 'Fee period', fee_currency: 'Currency',
  class: 'Class', school_board: 'School board', photo: 'Photo', aadhar_doc: 'ID card', resume_doc: 'Resume' };

const isImg = (k) => k === 'photo';
const show = (v) => (v === null || v === undefined || v === '' ? 'empty' : String(v));

function FileCell({ k, url }) {
  if (!url) return <span className="text-[var(--text-secondary)]">none</span>;
  return isImg(k)
    ? <a href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt="" className="w-20 h-20 rounded-xl object-cover border border-[var(--border)]" /></a>
    : <a href={url} target="_blank" rel="noopener noreferrer" className="text-brand-300 underline">View file</a>;
}

// Admin queue of profile changes made by approved students/teachers. Admin sees old vs new and approves or rejects.
export default function UpdateRequests() {
  const [rows, setRows] = useState(null);
  const [note, setNote] = useState({});
  const [busy, setBusy] = useState(null);
  const [toast, setToast] = useState('');

  const load = () => api.get('/admin/update-requests').then(r => setRows(r.data.requests)).catch(() => setRows([]));
  useEffect(() => { load(); }, []);

  const act = async (id, verb) => {
    setBusy(id);
    try {
      await api.put(`/admin/update-requests/${id}/${verb}`, verb === 'reject' ? { note: note[id] || '' } : undefined);
      setToast(verb === 'approve' ? 'Update approved' : 'Update rejected');
      setTimeout(() => setToast(''), 2500);
      await load();
    } catch (e) { setToast(e.response?.data?.error || 'Failed'); setTimeout(() => setToast(''), 3000); }
    finally { setBusy(null); }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {toast && <div className="fixed top-16 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white bg-emerald-500 animate-slide-up">{toast}</div>}
      <div className="flex items-center justify-between">
        <div><h1 className="page-title">Profile Updates</h1><p className="page-subtitle">Changes students and teachers asked for. Nothing changes until you approve.</p></div>
        <button onClick={load} className="btn-secondary text-sm">↻ Refresh</button>
      </div>

      {rows === null && <div className="card shimmer h-32" />}
      {rows?.length === 0 && <div className="card text-center text-[var(--text-secondary)] py-10">No updates waiting 🎉</div>}

      {rows?.map(r => (
        <div key={r.id} className="card space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-bold text-[var(--text-primary)]">{r.full_name} <span className="text-xs font-normal px-2 py-0.5 rounded-full border border-[var(--border)] ml-1">{r.role}</span></p>
              <p className="text-sm text-[var(--text-secondary)]">{r.email} · {new Date(r.created_at).toLocaleString()}</p>
            </div>
          </div>

          <div className="space-y-2">
            {r.items.map(i => (
              <div key={i.key} className="grid grid-cols-[110px_1fr_1fr] gap-3 items-center p-3 rounded-xl" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border)' }}>
                <p className="text-xs font-semibold text-[var(--text-secondary)] uppercase">{LABELS[i.key] || i.key}</p>
                {i.file
                  ? <><div><p className="text-xs text-[var(--text-secondary)] mb-1">Current</p><FileCell k={i.key} url={i.from} /></div>
                      <div><p className="text-xs text-[var(--text-secondary)] mb-1">New</p><FileCell k={i.key} url={i.to} /></div></>
                  : <><p className="text-sm text-[var(--text-secondary)] line-through break-words">{show(i.from)}</p>
                      <p className="text-sm font-semibold text-[var(--text-primary)] break-words">{show(i.to)}</p></>}
              </div>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input className="input flex-1" placeholder="Reason if rejecting (the user sees this)" maxLength={300}
              value={note[r.id] || ''} onChange={e => setNote(n => ({ ...n, [r.id]: e.target.value }))} />
            <button onClick={() => act(r.id, 'reject')} disabled={busy === r.id} className="btn-danger disabled:opacity-50">Reject</button>
            <button onClick={() => act(r.id, 'approve')} disabled={busy === r.id} className="btn-success disabled:opacity-50">Approve</button>
          </div>
        </div>
      ))}
    </div>
  );
}
