import { useState, useEffect } from 'react';
import api from '../../api';
import PhotoUpload from '../../components/PhotoUpload';
import PendingBanner from '../../components/PendingBanner';
import ExpectedFee from '../../components/ExpectedFee';
import LocationSelect from '../../components/LocationSelect';
import { StudentMode } from '../../components/ModeFields';
import { boardOptions, currencyFor } from '../../data/countries';

const CLASSES = ['1','2','3','4','5','6','7','8','9','10','11','12','College/UG'];
const BOARDS = ['CBSE','ICSE','IGCSE','IB','Maharashtra State Board','UP Board','Bihar Board','MP Board','Other State Board'];
const SUBJECTS_LIST = ['All Subjects', 'Mathematics','Physics','Chemistry','Biology','English','Hindi','History','Geography','Computer Science','Economics','Accounts','Business Studies','Sanskrit','Marathi','Science'];

export default function StudentProfile({ adminUserId, onSaved }) {
  const [user, setUser] = useState({});
  const [form, setForm] = useState({ full_name:'', email:'', phone:'', class:'', subjects:[], locality:'', school_board:'', days_per_week:3, address:'', country:'', state:'', city:'', mode:'either', expected_fee:'', fee_period:'month' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [freeFields, setFreeFields] = useState([]);
  const [pending, setPending] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    (adminUserId ? api.get(`/admin/user-profile/${adminUserId}`) : api.get('/student/profile')).then(r => {
      setUser(r.data.user);
      setFreeFields(r.data.free_fields || []); setPending(r.data.pending || null);
      const p = r.data.profile||{};
      const subs = p.subjects ? p.subjects.split(',').map(s=>s.trim()).filter(Boolean) : [];
      setForm({ full_name:r.data.user.full_name||'', email:r.data.user.email||'', phone:r.data.user.phone||'',
        class:p.class||'', subjects:subs, locality:p.locality||'',
        school_board:p.school_board||'', days_per_week:p.days_per_week||3, address:p.address||'', country:p.country||'', state:p.state||'', city:p.city||'', mode:p.mode||'either', expected_fee:p.expected_fee ?? '', fee_period:p.fee_period||'month' });
    }).finally(()=>setLoading(false));
  },[tick]);

  const showToast = (msg,type='success') => { setToast({msg,type}); setTimeout(()=>setToast(null),3000); };
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  const toggleSub = s => set('subjects', form.subjects.includes(s)?form.subjects.filter(x=>x!==s):[...form.subjects,s]);

  const save = async e => {
    e.preventDefault(); setSaving(true);
    try {
      const payload = { full_name:form.full_name, phone:form.phone,
        class:form.class, subjects:form.subjects.join(', '), locality:form.locality,
        school_board:form.school_board, days_per_week:form.days_per_week, address:form.address,
        country:form.country, state:form.state, city:form.city, mode:form.mode,
        expected_fee: form.expected_fee === '' || form.expected_fee == null ? null : Number(form.expected_fee), fee_period: form.fee_period, fee_currency: currencyFor(form.country) };
      const res = await (adminUserId ? api.put(`/admin/users/${adminUserId}/profile`, { ...payload, email:form.email }) : api.put('/student/profile', payload));
      showToast(res.data.pending?.length ? 'Saved. Changes marked with a lock are waiting for admin approval.' : 'Profile saved!');
      if (!adminUserId) api.get('/student/profile').then(g => { setPending(g.data.pending || null); setUser(g.data.user); });
      onSaved?.();
    } catch (err) { showToast(err.response?.data?.details?.[0]?.message||err.response?.data?.error||'Save failed.','error'); }
    finally { setSaving(false); }
  };

  // Approved users: fields outside free_fields need admin approval. Admin, and users still in vetting, change everything directly.
  const gated = !adminUserId && user.status === 'approved';
  const L = f => (gated && !freeFields.includes(f)) ? ' 🔒' : '';
  const cancelRequest = async () => { await api.delete('/profile/update-request'); setLoading(true); setTick(t => t + 1); };

  if (loading) return <div className="space-y-4">{[...Array(3)].map((_,i)=><div key={i} className="card shimmer h-32"/>)}</div>;

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      {toast && <div className={`fixed top-16 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white ${toast.type==='error'?'bg-red-500':'bg-emerald-500'} animate-slide-up`}>{toast.msg}</div>}

      {!adminUserId && <div><h1 className="page-title">My Profile</h1><p className="page-subtitle">Keep your details updated for accurate matching</p></div>}

      {!adminUserId && <PendingBanner pending={pending} onCancel={cancelRequest} />}
      {gated && <p className="text-xs text-[var(--text-secondary)]">🔒 Details with a lock are checked by admin before they change. Everything else updates straight away.</p>}

      <form onSubmit={save} className="space-y-5">
        <div className="card space-y-4">
          <h2 className="font-semibold text-[var(--text-primary)] flex items-center gap-2 text-sm">
            <span className="w-6 h-6 rounded-lg bg-blue-500 text-white flex items-center justify-center text-xs">👤</span> Personal
          </h2>
          <PhotoUpload url={user.photo_url} name={form.full_name} endpoint={adminUserId ? `/admin/users/${adminUserId}/file/photo` : '/profile/photo'} field={adminUserId ? 'file' : 'photo'} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label">Full Name{L('full_name')}</label><input className="input" value={form.full_name} onChange={e=>set('full_name',e.target.value)}/></div>
            <div><label className="label">Phone</label><input type="tel" className="input" value={form.phone} onChange={e=>set('phone',e.target.value)}/></div>
            {adminUserId && <div className="sm:col-span-2"><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={e=>set('email',e.target.value)}/></div>}
          </div>
          <div><label className="label">Email (read-only)</label><input className="input opacity-60 cursor-not-allowed" value={user.email||''} readOnly/></div>
        </div>

        <div className="card space-y-4">
          <h2 className="font-semibold text-[var(--text-primary)] flex items-center gap-2 text-sm">
            <span className="w-6 h-6 rounded-lg bg-emerald-500 text-white flex items-center justify-center text-xs">🎓</span> Academic Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div><label className="label">Class / Grade{L('class')}</label>
              <select className="input" value={form.class} onChange={e=>set('class',e.target.value)}>
                <option value="">— Select —</option>{CLASSES.map(c=><option key={c} value={c}>Class {c}</option>)}
              </select>
            </div>
            <div><label className="label">School Board{L('school_board')}</label>
              <select className="input" value={form.school_board} onChange={e=>set('school_board',e.target.value)}>
                <option value="">— Select —</option>{boardOptions(form.country, BOARDS).map(b=><option key={b}>{b}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Subjects Needed{L('subjects')}</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {SUBJECTS_LIST.map(s=><button key={s} type="button" onClick={()=>toggleSub(s)}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${form.subjects.includes(s)?'bg-brand-500 border-brand-500 text-white':'bg-[var(--bg-secondary)] border-[var(--border)] text-[var(--text-secondary)] hover:border-brand-300'}`}>{s}</button>)}
            </div>
          </div>
          <StudentMode value={form.mode} onChange={m=>set('mode',m)} />
          <ExpectedFee label={`Your budget${L('expected_fee')}`} amount={form.expected_fee} period={form.fee_period} currency={currencyFor(form.country)} onChange={patch=>setForm(f=>({...f,...patch}))} />
          <div>
            <label className="label">Days Per Week</label>
            <div className="flex gap-2">
              {[1,2,3,4,5,6,7].map(d=><button key={d} type="button" onClick={()=>set('days_per_week',d)}
                className={`w-10 h-10 rounded-xl text-sm font-bold border-2 transition-all ${form.days_per_week===d?'bg-brand-500 border-brand-500 text-white':'border-[var(--border)] text-[var(--text-secondary)] hover:border-brand-400'}`}>{d}</button>)}
            </div>
          </div>
          <div><label className="label">Country / State / City{L('country')}</label>
            <LocationSelect value={form} onChange={l=>setForm(f=>({...f,...l}))}/>
          </div>
          <div><label className="label">Locality / Area</label>
            <input className="input" placeholder="e.g. Koregaon Park, Pune" value={form.locality} onChange={e=>set('locality',e.target.value)}/>
          </div>
          <div><label className="label">Full Home Address</label>
            <textarea className="input resize-none" rows={2} placeholder="e.g. Flat 12, Shivaji Nagar, Pune 411005" value={form.address} onChange={e=>set('address',e.target.value)}/>
          </div>
        </div>

        <button type="submit" className="btn-primary w-full" disabled={saving}>{saving?'Saving...':'💾 Save Profile'}</button>
      </form>
    </div>
  );
}
