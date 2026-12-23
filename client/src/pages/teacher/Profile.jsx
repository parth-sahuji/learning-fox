

import { useState, useEffect, useRef } from 'react';
import api from '../../api';
import PhotoUpload from '../../components/PhotoUpload';
import PendingBanner from '../../components/PendingBanner';
import ExpectedFee from '../../components/ExpectedFee';
import DocUpload from '../../components/DocUpload';
import { currencyFor } from '../../data/countries';
import { TutorMode, localZone } from '../../components/ModeFields';
import LocationSelect from '../../components/LocationSelect';

const DAYS = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
const TIMES = ['6:00 AM','7:00 AM','8:00 AM','9:00 AM','10:00 AM','11:00 AM','12:00 PM','2:00 PM','3:00 PM','4:00 PM','5:00 PM','6:00 PM','7:00 PM','8:00 PM'];
const CLASSES = ['1','2','3','4','5','6','7','8','9','10','11','12','College/UG'];
const SUBJECTS_LIST = ['All Subjects', 'Mathematics','Physics','Chemistry','Biology','English','Hindi','History','Geography','Computer Science','Economics','Accounts','Business Studies','Sanskrit','Marathi','Science'];
const LANGUAGES = ['Hindi','English','Marathi','Bengali','Tamil','Telugu','Gujarati','Kannada','Punjabi','Other'];

export default function TeacherProfile({ adminUserId, onSaved }) {
  const [user, setUser] = useState({});
  const [form, setForm] = useState({ full_name:'', email:'', phone:'', bio:'', education:'', skills:'', available_slots:[], class_from:'', class_to:'', subjects_taught:[], languages:[], country:'', state:'', city:'', teaches_online:true, teaches_offline:true, timezone:localZone(), expected_fee:'', fee_period:'month' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [freeFields, setFreeFields] = useState([]);
  const [pending, setPending] = useState(null);
  const [tick, setTick] = useState(0);
  const [newSlot, setNewSlot] = useState({ day:'Monday', from:'9:00 AM', to:'11:00 AM' });

  useEffect(() => {
    (adminUserId ? api.get(`/admin/user-profile/${adminUserId}`) : api.get('/teacher/profile')).then(r => {
      setUser(r.data.user);
      setFreeFields(r.data.free_fields || []); setPending(r.data.pending || null);
      const p = r.data.profile || {};
      setForm({
        full_name: r.data.user.full_name||'',
        email: r.data.user.email||'',
        phone: r.data.user.phone||'',
        aadhar_doc: p.aadhar_doc||'', resume_doc: p.resume_doc||'',
        bio: p.bio||'',
        education: p.education||'',
        skills: p.skills||'',
        available_slots: p.available_slots||[],
        class_from: p.teach_class_from||'',
        class_to: p.teach_class_to||'',
        subjects_taught: p.subjects ? p.subjects.split(',').map(s=>s.trim()).filter(Boolean) : [],
        languages: p.languages ? p.languages.split(',').map(s=>s.trim()).filter(Boolean) : [],
        country: p.country||'', state: p.state||'', city: p.city||'',
        expected_fee: p.expected_fee ?? '', fee_period: p.fee_period || 'month',
        teaches_online: p.teaches_online ?? true, teaches_offline: p.teaches_offline ?? true, timezone: p.timezone||localZone(),
      });
    }).finally(()=>setLoading(false));
  },[tick]);

  const showToast = (msg,type='success') => { setToast({msg,type}); setTimeout(()=>setToast(null),3000); };
  const set = (k,v) => setForm(f=>({...f,[k]:v}));
  const toggleArr = (key,val) => set(key, form[key].includes(val) ? form[key].filter(x=>x!==val) : [...form[key],val]);

  const save = async e => {
    e.preventDefault();
    if (!form.teaches_online && !form.teaches_offline) return showToast('Choose online, in person, or both.','error');
    setSaving(true);
    try {
      const payload = {
        full_name:form.full_name, phone:form.phone, bio:form.bio,
        education:form.education, skills:form.skills,
        available_slots:form.available_slots,
        class_from:form.class_from, class_to:form.class_to,
        subjects_taught:form.subjects_taught.join(', '),
        languages:form.languages.join(', '),
        country:form.country, state:form.state, city:form.city,
        teaches_online:form.teaches_online, teaches_offline:form.teaches_offline, timezone:form.timezone,
        expected_fee: form.expected_fee === '' || form.expected_fee == null ? null : Number(form.expected_fee), fee_period: form.fee_period, fee_currency: currencyFor(form.country),
      };
      const res = await (adminUserId ? api.put(`/admin/users/${adminUserId}/profile`, { ...payload, email:form.email }) : api.put('/teacher/profile', payload));
      showToast(res.data.pending?.length ? 'Saved. Changes marked with a lock are waiting for admin approval.' : 'Profile saved!');
      if (!adminUserId) api.get('/teacher/profile').then(g => { setPending(g.data.pending || null); setUser(g.data.user); });
      onSaved?.();
    } catch (err) { showToast(err.response?.data?.details?.[0]?.message||err.response?.data?.error||'Save failed.','error'); }
    finally { setSaving(false); }
  };

  const addSlot = () => {
    if (form.available_slots.some(s=>s.day===newSlot.day&&s.from===newSlot.from)) return showToast('Slot already exists','error');
    set('available_slots',[...form.available_slots,{...newSlot}]);
  };
  const removeSlot = i => set('available_slots',form.available_slots.filter((_,idx)=>idx!==i));

  // Approved users: fields outside free_fields need admin approval. Admin, and users still in vetting, change everything directly.
  const gated = !adminUserId && user.status === 'approved';
  const L = f => (gated && !freeFields.includes(f)) ? ' 🔒' : '';
  const cancelRequest = async () => { await api.delete('/profile/update-request'); setLoading(true); setTick(t => t + 1); };

  if (loading) return <div className="space-y-4">{[...Array(3)].map((_,i)=><div key={i} className="card shimmer h-32"/>)}</div>;

  return (
    <div className="space-y-6 animate-fade-in max-w-2xl">
      {toast && <div className={`fixed top-16 right-4 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium text-white ${toast.type==='error'?'bg-red-500':'bg-emerald-500'} animate-slide-up`}>{toast.msg}</div>}

      {!adminUserId && <div><h1 className="page-title">My Profile</h1><p className="page-subtitle">Update your professional details</p></div>}

      {!adminUserId && <PendingBanner pending={pending} onCancel={cancelRequest} />}
      {gated && <p className="text-xs text-[var(--text-secondary)]">🔒 Details with a lock are checked by admin before they change. Everything else updates straight away.</p>}

      <form onSubmit={save} className="space-y-5">
        {/* Personal */}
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
          <div><label className="label">Country / State / City{L('country')}</label>
            <LocationSelect value={form} onChange={l=>setForm(f=>({...f,...l}))}/>
          </div>
          <div><label className="label">Bio</label><textarea className="input resize-none" rows={3} value={form.bio} onChange={e=>set('bio',e.target.value)} placeholder="Tell students about yourself..."/></div>
        </div>

        {/* Teaching Details */}
        <div className="card space-y-4">
          <h2 className="font-semibold text-[var(--text-primary)] flex items-center gap-2 text-sm">
            <span className="w-6 h-6 rounded-lg bg-brand-500 text-white flex items-center justify-center text-xs">📚</span> Teaching Details
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Teach From{L('class_from')}</label>
              <select className="input" value={form.class_from} onChange={e=>set('class_from',e.target.value)}>
                <option value="">— Select —</option>{CLASSES.map(c=><option key={c}>{c}</option>)}
              </select>
            </div>
            <div><label className="label">Up To Class{L('class_to')}</label>
              <select className="input" value={form.class_to} onChange={e=>set('class_to',e.target.value)}>
                <option value="">— Select —</option>{CLASSES.map(c=><option key={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label">Subjects{L('subjects_taught')}</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {SUBJECTS_LIST.map(s=><button key={s} type="button" onClick={()=>toggleArr('subjects_taught',s)}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${form.subjects_taught.includes(s)?'bg-brand-500 border-brand-500 text-white':'bg-[var(--bg-secondary)] border-[var(--border)] text-[var(--text-secondary)] hover:border-brand-300'}`}>{s}</button>)}
            </div>
          </div>
          <div>
            <label className="label">Languages</label>
            <div className="flex flex-wrap gap-2 mt-1">
              {LANGUAGES.map(l=><button key={l} type="button" onClick={()=>toggleArr('languages',l)}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${form.languages.includes(l)?'bg-navy-600 border-navy-600 text-white':'bg-[var(--bg-secondary)] border-[var(--border)] text-[var(--text-secondary)] hover:border-navy-400'}`}>{l}</button>)}
            </div>
          </div>
          <div><label className="label">Education & Qualifications{L('education')}</label>
            <textarea className="input resize-none" rows={3} value={form.education} onChange={e=>set('education',e.target.value)} placeholder="e.g. B.Sc. Mathematics, Pune University (2018)"/>
          </div>
          <div><label className="label">Skills & Specializations</label>
            <textarea className="input resize-none" rows={2} value={form.skills} onChange={e=>set('skills',e.target.value)} placeholder="e.g. JEE coaching, NEET preparation, Algebra"/>
          </div>
        </div>

        {/* Lesson mode + timezone */}
        <div className="card space-y-4">
          <TutorMode online={form.teaches_online} offline={form.teaches_offline} timezone={form.timezone} onChange={patch=>setForm(f=>({...f,...patch}))} />
          <ExpectedFee label={`Expected fee${L('expected_fee')}`} amount={form.expected_fee} period={form.fee_period} currency={currencyFor(form.country)} onChange={patch=>setForm(f=>({...f,...patch}))} />
        </div>

        {/* Time Slots */}
        <div className="card space-y-4">
          <h2 className="font-semibold text-[var(--text-primary)] flex items-center gap-2 text-sm">
            <span className="w-6 h-6 rounded-lg bg-emerald-500 text-white flex items-center justify-center text-xs">🕐</span> Available Time Slots
          </h2>
          <div className="p-3 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border)]">
            <p className="text-xs font-medium text-[var(--text-secondary)] mb-2">Add a new slot</p>
            <div className="flex flex-wrap gap-2 items-end">
              <div><label className="label text-xs">Day</label>
                <select className="input py-1.5 text-sm" value={newSlot.day} onChange={e=>setNewSlot(s=>({...s,day:e.target.value}))}>{DAYS.map(d=><option key={d}>{d}</option>)}</select>
              </div>
              <div><label className="label text-xs">From</label>
                <select className="input py-1.5 text-sm" value={newSlot.from} onChange={e=>setNewSlot(s=>({...s,from:e.target.value}))}>{TIMES.map(t=><option key={t}>{t}</option>)}</select>
              </div>
              <div><label className="label text-xs">To</label>
                <select className="input py-1.5 text-sm" value={newSlot.to} onChange={e=>setNewSlot(s=>({...s,to:e.target.value}))}>{TIMES.map(t=><option key={t}>{t}</option>)}</select>
              </div>
              <button type="button" onClick={addSlot} className="btn-secondary text-sm py-1.5">+ Add</button>
            </div>
          </div>
          {form.available_slots.length===0
            ? <p className="text-sm text-[var(--text-secondary)] text-center py-2">No slots added yet.</p>
            : <div className="flex flex-wrap gap-2">
                {form.available_slots.map((slot,i)=>(
                  <div key={i} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-100 dark:bg-brand-950/30 border border-brand-200 dark:border-brand-800">
                    <span className="text-xs font-medium text-brand-700 dark:text-brand-300">{slot.day} · {slot.from}–{slot.to}</span>
                    <button type="button" onClick={()=>removeSlot(i)} className="text-brand-400 hover:text-red-500 text-xs ml-1">✕</button>
                  </div>
                ))}
              </div>
          }
        </div>


        {/* Documents */}
        <div className="card space-y-4">
          <h2 className="font-semibold text-[var(--text-primary)] flex items-center gap-2 text-sm">
            <span className="w-6 h-6 rounded-lg bg-amber-500 text-white flex items-center justify-center text-xs">📄</span>
            Verification Documents
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">{adminUserId ? 'Files uploaded here replace the current ones straight away.' : gated ? 'A new ID card or resume is checked by admin before it replaces the current file.' : 'You can upload a new ID card or resume at any time.'}</p>
          <DocUpload label={`🪪 Aadhar Card${L('aadhar_doc')}`} field={adminUserId ? 'file' : 'aadhar_doc'} endpoint={adminUserId ? `/admin/users/${adminUserId}/file/aadhar_doc` : '/teacher/upload-aadhar'} current={form.aadhar_doc} />
          <DocUpload label={`📋 Resume / CV${L('resume_doc')}`} field={adminUserId ? 'file' : 'resume_doc'} endpoint={adminUserId ? `/admin/users/${adminUserId}/file/resume_doc` : '/teacher/upload-resume'} current={form.resume_doc} />
        </div>

        <button type="submit" className="btn-primary w-full" disabled={saving}>{saving?'Saving...':'💾 Save Profile'}</button>
      </form>
    </div>
  );
}
