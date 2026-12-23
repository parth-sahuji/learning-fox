import { useState, useRef } from 'react';
import api from '../api';

// Profile photo. `endpoint`/`field` differ for self (/profile/photo, "photo") and admin (/admin/users/:id/file/photo, "file").
// For approved users the new photo waits for admin approval, so the old one stays until then.
export default function PhotoUpload({ url, name, endpoint, field = 'photo' }) {
  const [src, setSrc] = useState(url || '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);

  const upload = async (f) => {
    if (!f) return;
    if (f.size > 3 * 1024 * 1024) return setNote('Photo must be under 3 MB.');
    setBusy(true); setNote('');
    try {
      const fd = new FormData(); fd.append(field, f);
      const r = await api.post(endpoint, fd);
      if (r.data.pending) setNote('⏳ Sent for admin approval. Your current photo stays until then.');
      else { setSrc(r.data.url || ''); setNote('✅ Photo updated.'); }
    } catch (e) { setNote(e.response?.data?.error || 'Upload failed.'); }
    finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  };

  return (
    <div className="flex items-center gap-4">
      {src
        ? <img src={src} alt="" className="w-20 h-20 rounded-2xl object-cover border border-[var(--border)]" />
        : <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 text-white flex items-center justify-center text-3xl font-bold">{(name || '?')[0].toUpperCase()}</div>}
      <div>
        <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={e => upload(e.target.files[0])} />
        <button type="button" onClick={() => ref.current?.click()} disabled={busy} className="btn-secondary text-sm">{busy ? 'Uploading...' : src ? 'Change photo' : 'Add photo'}</button>
        <p className="text-xs text-[var(--text-secondary)] mt-1">{note || 'JPG, PNG or WebP, up to 3 MB.'}</p>
      </div>
    </div>
  );
}
