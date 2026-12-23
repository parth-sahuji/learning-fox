import { useState, useRef } from 'react';
import api from '../api';

// One-click document (re)upload for teachers. `current` is a signed URL of the file already on record, if any.
export default function DocUpload({ label, field, endpoint, current, onUploaded }) {
  const [uploading, setUploading] = useState(false);
  const [done, setDone] = useState(!!current);
  const [waiting, setWaiting] = useState(false);
  const [url, setUrl] = useState(current || '');
  const ref = useRef(null);

  const upload = async (f) => {
    if (!f) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append(field, f);
      const r = await api.post(endpoint, fd);
      setDone(true); setWaiting(!!r.data.pending); if (r.data.url) setUrl(r.data.url);
      onUploaded?.(r.data);
    } catch (e) {
      alert(e.response?.data?.error || 'Upload failed');
    } finally { setUploading(false); if (ref.current) ref.current.value = ''; }
  };

  return (
    <div>
      <label className="label">{label}</label>
      <div className="flex items-center gap-3">
        <div onClick={() => ref.current?.click()}
          className={`flex-1 border-2 border-dashed rounded-xl p-3 cursor-pointer text-center transition-all text-sm
            ${done ? 'border-emerald-500 bg-emerald-900/20' : 'border-[var(--border)] hover:border-brand-400'}`}>
          <input ref={ref} type="file" className="hidden" accept=".pdf,.jpg,.jpeg,.png" onChange={e => upload(e.target.files[0])} />
          {uploading ? '⏳ Uploading...' : waiting ? '⏳ Sent for admin approval. Click to replace' : done ? '✅ Uploaded. Click to replace' : 'Click to upload'}
        </div>
        {url && <a href={url} target="_blank" rel="noopener noreferrer"
          className="text-xs px-3 py-2 rounded-lg bg-brand-900/40 text-brand-300 border border-brand-700/40">View</a>}
      </div>
    </div>
  );
}
