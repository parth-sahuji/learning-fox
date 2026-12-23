import { useState, useEffect } from 'react';
import api from '../api';
import DocUpload from '../components/DocUpload';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useLocation } from 'react-router-dom';
import { SUPPORT_EMAIL } from '../components/StickyHeader';

export default function PendingApproval() {
  const { user, logout, refreshUser } = useAuth();
  const [docs, setDocs] = useState(null);
  useEffect(() => {
    if (user?.role === 'teacher') api.get('/teacher/profile').then(r => setDocs(r.data.profile || {})).catch(() => setDocs({}));
  }, [user?.role]);
  // A rejected teacher who uploads a new document goes back to 'pending'; reload the user so this page reflects it.
  const onUploaded = (d) => { if (d.status === 'pending') refreshUser(); };
  const navigate = useNavigate();
  const isRejected = user?.status === 'rejected';
  const docUploadErrors = useLocation().state?.docUploadErrors || [];

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-primary)]" style={{paddingTop:'68px'}}>
      <div className="w-full max-w-md card text-center animate-slide-up">
        <img src="/fox-logo.png" alt="Learning Foxx" className="w-20 h-20 mx-auto object-contain mb-4" />
        <div className="text-4xl mb-3">{isRejected ? '❌' : '⏳'}</div>
        <h2 className="font-display text-2xl font-bold text-[var(--text-primary)] mb-2">
          {isRejected ? 'Account Not Approved' : 'Awaiting Admin Approval'}
        </h2>
        <p className="text-[var(--text-secondary)] text-sm leading-relaxed mb-6">
          {isRejected
            ? 'Unfortunately your registration was not approved. Please contact support for more information.'
            : 'Your account has been submitted and is pending admin review. We\'ll notify you once approved (usually 1–2 business days).'}
        </p>

        {docUploadErrors.length > 0 && (
          <div className="p-3 rounded-xl bg-red-950/50 border border-red-700 mb-4 text-left text-xs text-red-400">
            ⚠️ Some documents didn't upload ({docUploadErrors.join('; ')}). Please email them to support instead.
          </div>
        )}

        {user?.role === 'teacher' && docs && (
          <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border)] mb-6 text-left space-y-3">
            <p className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide">Your documents</p>
            <p className="text-xs text-[var(--text-secondary)]">
              {isRejected ? 'Upload corrected documents and your account goes back for review.' : 'Missing or wrong file? Upload it again here.'}
            </p>
            <DocUpload label="🪪 Aadhar Card" field="aadhar_doc" endpoint="/teacher/upload-aadhar" current={docs.aadhar_doc} onUploaded={onUploaded} />
            <DocUpload label="📋 Resume / CV" field="resume_doc" endpoint="/teacher/upload-resume" current={docs.resume_doc} onUploaded={onUploaded} />
          </div>
        )}

        <div className="p-4 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border)] mb-6 text-left">
          <p className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wide mb-2">Contact Support</p>
          <a href="tel:+918340173069" className="flex items-center gap-2 text-sm text-brand-500 hover:text-brand-600 mb-1">
            📞 +91 83401 73069
          </a>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="flex items-center gap-2 text-sm text-brand-500 hover:text-brand-600 mb-1">
            ✉️ {SUPPORT_EMAIL}
          </a>
          <a href="https://wa.me/918340173069" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-brand-500 hover:text-brand-600">
            💬 WhatsApp Us
          </a>
        </div>

        <button onClick={() => { logout(); navigate('/login'); }} className="btn-secondary w-full">
          Sign Out
        </button>
      </div>
    </div>
  );
}
