const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole, requireApproved } = require('../middleware/auth');
const { uploadPortfolio, uploadRegDocs, PORTFOLIO_MIMES, REG_DOC_MIMES } = require('../multerConfig');
const { uploadBufferToSupabase, getSignedUrl, getPublicUrl, deleteFromSupabase, docPath, extFromName, PORTFOLIO_BUCKET, DEFAULT_BUCKET } = require('../supabaseStorage');
const { requireRealType } = require('../utils/fileSignature');
const { validate } = require('../validation/validate');
const schemas = require('../validation/schemas');
const { submitProfileUpdate, pendingFor, photoUrl, FREE } = require('../utils/changeRequests');
const { selfUpload } = require('../utils/selfUpload');

const router = express.Router();
router.use(authenticate, requireRole('teacher'));

// GET /api/teacher/dashboard — NO fee amounts
router.get('/dashboard', requireApproved, async (req, res) => {
  const { id: teacher_id, agency_id } = req.user;
  const client = await pool.connect();
  try {
    const students = await client.query(
      `SELECT a.id AS assignment_id, a.subject, a.status AS assignment_status, a.created_at AS assigned_on,
              u.id AS student_id, u.full_name, sp.class, sp.school_board, sp.days_per_week,
              (SELECT fr.status   FROM fee_records fr WHERE fr.assignment_id=a.id ORDER BY fr.created_at DESC LIMIT 1) AS latest_fee_status,
              (SELECT fr.month_year FROM fee_records fr WHERE fr.assignment_id=a.id ORDER BY fr.created_at DESC LIMIT 1) AS latest_fee_month,
              (SELECT fr.student_confirmed FROM fee_records fr WHERE fr.assignment_id=a.id ORDER BY fr.created_at DESC LIMIT 1) AS student_confirmed,
              (SELECT fr.id       FROM fee_records fr WHERE fr.assignment_id=a.id ORDER BY fr.created_at DESC LIMIT 1) AS latest_fee_id
       FROM assignments a
       JOIN users u ON u.id = a.student_id
       LEFT JOIN student_profiles sp ON sp.user_id = a.student_id
       WHERE a.teacher_id=$1 AND a.agency_id=$2 AND a.status='active'
       ORDER BY u.full_name ASC`,
      [teacher_id, agency_id]
    );
    const pending = await client.query(
      `SELECT fr.id, fr.month_year, fr.student_confirmed, fr.teacher_confirmed, a.subject, u.full_name AS student_name
       FROM fee_records fr
       JOIN assignments a ON a.id = fr.assignment_id
       JOIN users u ON u.id = a.student_id
       WHERE a.teacher_id=$1 AND a.agency_id=$2 AND fr.student_confirmed=true AND fr.teacher_confirmed=false
       ORDER BY fr.created_at DESC`,
      [teacher_id, agency_id]
    );
    res.json({ students: students.rows, total_students: students.rows.length, pending_confirmations: pending.rows });
  } finally { client.release(); }
});

router.get('/profile', async (req, res) => {
  const { id: user_id } = req.user;
  const client = await pool.connect();
  try {
    const user    = await client.query('SELECT id, email, full_name, phone, status, photo_path FROM users WHERE id=$1', [user_id]);
    const profile = await client.query('SELECT * FROM teacher_profiles WHERE user_id=$1', [user_id]);
    const p = profile.rows[0] || {};
    // aadhar_doc/resume_doc are private storage paths — resolve to short-lived signed URLs for viewing
    if (p.aadhar_doc) p.aadhar_doc = (await getSignedUrl(p.aadhar_doc)) || '';
    if (p.resume_doc) p.resume_doc = (await getSignedUrl(p.resume_doc)) || '';
    const { photo_path, ...u } = user.rows[0];
    res.json({ user: { ...u, photo_url: await photoUrl(photo_path) }, profile: p, pending: await pendingFor(client, user_id), free_fields: FREE.teacher });
  } finally { client.release(); }
});

router.put('/profile', validate(schemas.teacherProfileUpdate), async (req, res) => {
  const client = await pool.connect();
  try {
    const { pending } = await submitProfileUpdate(client, req.user, req.body);
    res.json({ message: 'Profile updated successfully', pending });
  } finally { client.release(); }
});

// POST /api/teacher/portfolio — upload to Supabase Storage (public bucket)
router.post('/portfolio', requireApproved, (req, res, next) => {
  uploadPortfolio(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message });
    next();
  });
}, async (req, res) => {
  const { id: user_id, agency_id } = req.user;
  if (!req.files || req.files.length === 0) return res.status(400).json({ error: 'No files uploaded' });

  try {
    for (const f of req.files) requireRealType(f.buffer, PORTFOLIO_MIMES, f.originalname);
  } catch (err) {
    return res.status(err.statusCode || 400).json({ error: err.message });
  }

  const client = await pool.connect();
  try {
    const existing = await client.query('SELECT portfolio_docs FROM teacher_profiles WHERE user_id=$1', [user_id]);
    const existingDocs = existing.rows[0]?.portfolio_docs || [];
    // Upload each file to Supabase Storage's public 'portfolio' bucket
    const newDocs = await Promise.all(req.files.map(async f => {
      const safeName = Date.now() + '_' + f.originalname.replace(/[^a-zA-Z0-9._-]/g,'_');
      const storagePath = `teacher/${user_id}/portfolio/${safeName}`;
      await uploadBufferToSupabase(f.buffer, storagePath, f.mimetype, PORTFOLIO_BUCKET);
      return {
        filename:     safeName,
        originalname: f.originalname,
        url:          getPublicUrl(storagePath),
        storage_path: storagePath,
        mimetype:     f.mimetype,
        size:         f.size,
        uploaded_at:  new Date().toISOString(),
      };
    }));
    const allDocs = [...existingDocs, ...newDocs];
    await client.query(
      `INSERT INTO teacher_profiles (agency_id, user_id, portfolio_docs) VALUES ($1,$2,$3)
       ON CONFLICT (user_id) DO UPDATE SET portfolio_docs=$3, updated_at=NOW()`,
      [agency_id, user_id, JSON.stringify(allDocs)]
    );
    res.json({ message: `${req.files.length} file(s) uploaded`, docs: allDocs });
  } finally { client.release(); }
});

// DELETE /api/teacher/portfolio/:filename — delete from Supabase Storage
router.delete('/portfolio/:filename', requireApproved, async (req, res) => {
  const { id: user_id } = req.user;
  const { filename } = req.params;
  const client = await pool.connect();
  try {
    const existing = await client.query('SELECT portfolio_docs FROM teacher_profiles WHERE user_id=$1', [user_id]);
    const docs = existing.rows[0]?.portfolio_docs || [];
    const toDelete = docs.find(d => d.filename === filename);
    const updated  = docs.filter(d => d.filename !== filename);

    // Delete from storage. Pre-migration entries (uploaded when this was still Cloudinary)
    // won't have storage_path — nothing to clean up there but the file itself, harmless to skip.
    if (toDelete?.storage_path) {
      try { await deleteFromSupabase(toDelete.storage_path, PORTFOLIO_BUCKET); }
      catch (err) { console.error('Supabase delete failed (DB reference removed anyway):', err.message); }
    }

    await client.query('UPDATE teacher_profiles SET portfolio_docs=$1, updated_at=NOW() WHERE user_id=$2', [JSON.stringify(updated), user_id]);
    res.json({ message: 'Document removed', docs: updated });
  } finally { client.release(); }
});

// GET /api/teacher/document/:filename — redirect to the file's public URL
router.get('/document/:filename', async (req, res) => {
  const { id: user_id } = req.user;
  const { filename } = req.params;
  const client = await pool.connect();
  try {
    const r = await client.query('SELECT portfolio_docs FROM teacher_profiles WHERE user_id=$1', [user_id]);
    const docs = r.rows[0]?.portfolio_docs || [];
    const doc = docs.find(d => d.filename === filename);
    if (!doc?.url) return res.status(404).json({ error: 'Document not found' });
    res.redirect(doc.url);
  } finally { client.release(); }
});

// POST /api/teacher/fees/:id/confirm
router.post('/fees/:fee_record_id/confirm', requireApproved, validate(schemas.feeRecordIdParam, 'params'), async (req, res) => {
  const { id: teacher_id, agency_id } = req.user;
  const client = await pool.connect();
  try {
    const check = await client.query(
      `SELECT fr.id, fr.student_confirmed, a.student_id FROM fee_records fr
       JOIN assignments a ON a.id = fr.assignment_id
       WHERE fr.id=$1 AND a.teacher_id=$2 AND a.agency_id=$3`,
      [req.params.fee_record_id, teacher_id, agency_id]
    );
    if (!check.rows[0]) return res.status(404).json({ error: 'Fee record not found' });
    if (!check.rows[0].student_confirmed) return res.status(400).json({ error: 'Student has not confirmed payment yet' });
    const result = await client.query(
      `UPDATE fee_records SET teacher_confirmed=true, teacher_confirmed_at=NOW(),
       status=CASE WHEN student_confirmed=true THEN 'cleared' ELSE 'pending' END, updated_at=NOW()
       WHERE id=$1 RETURNING *`,
      [req.params.fee_record_id]
    );
    if (result.rows[0].student_confirmed && result.rows[0].teacher_confirmed) {
      await client.query(
        `INSERT INTO notifications (agency_id, user_id, title, message, type)
         VALUES ($1,$2,'Payment Confirmed','Your teacher confirmed receipt of your fee. All clear!','success')`,
        [agency_id, check.rows[0].student_id]
      );
    }
    res.json({ fee_record: result.rows[0] });
  } finally { client.release(); }
});

// GET /api/teacher/fees
router.get('/fees', requireApproved, async (req, res) => {
  const { id: teacher_id, agency_id } = req.user;
  const client = await pool.connect();
  try {
    const r = await client.query(
      `SELECT fr.id, fr.month_year, fr.status, fr.student_confirmed, fr.teacher_confirmed,
              fr.student_confirmed_at, fr.teacher_confirmed_at, fr.created_at,
              a.subject, u.full_name AS student_name
       FROM fee_records fr
       JOIN assignments a ON a.id = fr.assignment_id
       JOIN users u ON u.id = a.student_id
       WHERE a.teacher_id=$1 AND a.agency_id=$2
       ORDER BY fr.created_at DESC`,
      [teacher_id, agency_id]
    );
    res.json({ fee_records: r.rows });
  } finally { client.release(); }
});


// POST /api/teacher/upload-aadhar — upload Aadhar after registration
// ID card and resume (re)upload. For approved teachers the new file waits for admin approval; for teachers still in
// vetting it applies directly (and a rejected teacher who uploads goes back to pending). See utils/selfUpload.js.
const docRoute = (field, label, keys) => (req, res) => {
  const files = req.files || {};
  const key = keys.find(k => files[k]?.[0]);
  return key ? selfUpload(req, res, { field, file: files[key][0], label, mimes: REG_DOC_MIMES }) : res.status(400).json({ error: 'No file received' });
};

// POST /api/teacher/upload-aadhar  and  /api/teacher/upload-resume
router.post('/upload-aadhar', uploadRegDocs, docRoute('aadhar_doc', 'ID card', ['aadhar_doc']));
router.post('/upload-resume', uploadRegDocs, docRoute('resume_doc', 'Resume', ['resume_doc', 'aadhar_doc']));

module.exports = router;
