const { approvalEmail } = require('../email');
const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { getSignedUrl, uploadBufferToSupabase, docPath, extFromName } = require('../supabaseStorage');
const { uploadOneFile, REG_DOC_MIMES, PORTFOLIO_MIMES } = require('../multerConfig');
const { requireRealType } = require('../utils/fileSignature');
const { FILE_FIELDS, setFileDirect, listForAdmin, approveRequest, rejectRequest, photoUrl } = require('../utils/changeRequests');
const { validate } = require('../validation/validate');
const schemas = require('../validation/schemas');
const { saveTeacherProfile, saveStudentProfile } = require('../utils/profiles');

const router = express.Router();

// All admin routes require auth + admin role
router.use(authenticate, requireRole('admin'));

// GET /api/admin/dashboard - Stats
router.get('/dashboard', async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const updates = await client.query("SELECT COUNT(*) FROM profile_change_requests WHERE agency_id=$1 AND status='pending'", [agency_id]);
    const [students, teachers, pending, assignments, fees] = await Promise.all([
      client.query("SELECT COUNT(*) FROM users WHERE agency_id=$1 AND role='student' AND status='approved'", [agency_id]),
      client.query("SELECT COUNT(*) FROM users WHERE agency_id=$1 AND role='teacher' AND status='approved'", [agency_id]),
      client.query("SELECT COUNT(*) FROM users WHERE agency_id=$1 AND status='pending'", [agency_id]),
      client.query("SELECT COUNT(*) FROM assignments WHERE agency_id=$1 AND status='active'", [agency_id]),
      client.query("SELECT COALESCE(SUM(monthly_fee),0) as total FROM assignments WHERE agency_id=$1 AND status='active'", [agency_id]),
    ]);

    res.json({
      students: parseInt(students.rows[0].count),
      teachers: parseInt(teachers.rows[0].count),
      pending_approvals: parseInt(pending.rows[0].count),
      pending_updates: parseInt(updates.rows[0].count),
      active_assignments: parseInt(assignments.rows[0].count),
      total_monthly_revenue: parseFloat(fees.rows[0].total),
    });
  } finally {
    client.release();
  }
});

// GET /api/admin/pending - Vetting queue
router.get('/pending', async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT id, email, role, full_name, phone, status, created_at
       FROM users WHERE agency_id=$1 AND status='pending' ORDER BY created_at ASC`,
      [agency_id]
    );
    res.json({ users: result.rows });
  } finally {
    client.release();
  }
});

// GET /api/admin/user-profile/:id — full profile for vetting detail panel
router.get('/user-profile/:id', validate(schemas.idParam, 'params'), async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const user = await client.query(
      'SELECT id, email, role, full_name, phone, status, created_at, photo_path FROM users WHERE id=$1 AND agency_id=$2',
      [req.params.id, agency_id]
    );
    if (!user.rows[0]) return res.status(404).json({ error: 'User not found' });

    let profile = {};
    if (user.rows[0].role === 'teacher') {
      const r = await client.query('SELECT * FROM teacher_profiles WHERE user_id=$1', [req.params.id]);
      profile = r.rows[0] || {};
      // aadhar_doc/resume_doc are private Supabase Storage paths — resolve to short-lived signed URLs
      if (profile.aadhar_doc) profile.aadhar_doc = (await getSignedUrl(profile.aadhar_doc)) || '';
      if (profile.resume_doc) profile.resume_doc = (await getSignedUrl(profile.resume_doc)) || '';
    } else if (user.rows[0].role === 'student') {
      const r = await client.query('SELECT * FROM student_profiles WHERE user_id=$1', [req.params.id]);
      profile = r.rows[0] || {};
    }

    const { photo_path, ...u } = user.rows[0];
    res.json({ user: { ...u, photo_url: await photoUrl(photo_path) }, profile });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to load profile' });
  } finally { client.release(); }
});

// PUT /api/admin/users/:id/profile - admin edits a teacher's or student's details.
// Same fields and same save code as their own profile page, plus email.
router.put('/users/:id/profile', validate(schemas.idParam, 'params'), async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const u = await client.query(`SELECT role FROM users WHERE id=$1 AND agency_id=$2 AND role IN ('teacher','student')`, [req.params.id, agency_id]);
    if (!u.rows[0]) return res.status(404).json({ error: 'User not found' });
    const isTeacher = u.rows[0].role === 'teacher';
    const body = (isTeacher ? schemas.teacherProfileUpdate : schemas.studentProfileUpdate).safeParse(req.body);
    const em = req.body.email === undefined ? { success: true, data: undefined } : schemas.email.safeParse(req.body.email);
    if (!body.success || !em.success) {
      const issues = [...(body.error?.issues || []), ...(em.error?.issues || [])];
      return res.status(400).json({ error: issues[0].message });
    }
    await (isTeacher ? saveTeacherProfile : saveStudentProfile)(client, agency_id, Number(req.params.id), { ...body.data, email: em.data });
    res.json({ message: 'Profile updated' });
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'That email is already used by another account' });
    console.error(err);
    res.status(500).json({ error: 'Failed to update profile' });
  } finally { client.release(); }
});

// POST /api/admin/users/:id/file/:field  (multipart field "file"; field = photo | aadhar_doc | resume_doc)
// Admin sets a user's photo or document directly, no approval step.
router.post('/users/:id/file/:field', uploadOneFile, async (req, res) => {
  const { agency_id } = req.user;
  const { field } = req.params;
  const id = Number(req.params.id); // not validate(): it would strip :field
  if (!Number.isInteger(id) || id < 1) return res.status(400).json({ error: 'Invalid user id' });
  if (!FILE_FIELDS[field]) return res.status(400).json({ error: 'Unknown file type' });
  if (!req.file) return res.status(400).json({ error: 'No file received' });
  const client = await pool.connect();
  try {
    const u = await client.query(`SELECT role FROM users WHERE id=$1 AND agency_id=$2 AND role IN ('teacher','student')`, [id, agency_id]);
    if (!u.rows[0]) return res.status(404).json({ error: 'User not found' });
    if (field !== 'photo' && u.rows[0].role !== 'teacher') return res.status(400).json({ error: 'Only teachers have documents' });
    requireRealType(req.file.buffer, field === 'photo' ? PORTFOLIO_MIMES : REG_DOC_MIMES, 'File');
    const path = await uploadBufferToSupabase(req.file.buffer, docPath(u.rows[0].role, id, `${field}-${Date.now()}`, extFromName(req.file.originalname)), req.file.mimetype);
    await setFileDirect(client, agency_id, id, field, path);
    res.json({ message: 'File saved', url: await getSignedUrl(path) });
  } catch (err) {
    console.error(err);
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Upload failed' });
  } finally { client.release(); }
});

// GET /api/admin/update-requests - profile changes waiting for approval (old -> new per field)
router.get('/update-requests', async (req, res) => {
  const client = await pool.connect();
  try { res.json({ requests: await listForAdmin(client, req.user.agency_id) }); }
  finally { client.release(); }
});

const loadPending = (client, id, agency_id) =>
  client.query(`SELECT * FROM profile_change_requests WHERE id=$1 AND agency_id=$2 AND status='pending'`, [id, agency_id]).then(r => r.rows[0]);

// PUT /api/admin/update-requests/:id/approve
router.put('/update-requests/:id/approve', validate(schemas.idParam, 'params'), async (req, res) => {
  const client = await pool.connect();
  try {
    const row = await loadPending(client, req.params.id, req.user.agency_id);
    if (!row) return res.status(404).json({ error: 'Request not found or already reviewed' });
    await approveRequest(client, row, req.user.id);
    res.json({ message: 'Update approved' });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed to approve update' }); }
  finally { client.release(); }
});

// PUT /api/admin/update-requests/:id/reject  { note? }
router.put('/update-requests/:id/reject', validate(schemas.idParam, 'params'), async (req, res) => {
  const client = await pool.connect();
  try {
    const row = await loadPending(client, req.params.id, req.user.agency_id);
    if (!row) return res.status(404).json({ error: 'Request not found or already reviewed' });
    await rejectRequest(client, row, req.user.id, String(req.body?.note || '').slice(0, 300));
    res.json({ message: 'Update rejected' });
  } catch (err) { console.error(err); res.status(500).json({ error: 'Failed to reject update' }); }
  finally { client.release(); }
});

// PUT /api/admin/users/:id/approve
router.put('/users/:id/approve', validate(schemas.idParam, 'params'), async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const result = await client.query(
      `UPDATE users SET status='approved', updated_at=NOW()
       WHERE id=$1 AND agency_id=$2 RETURNING id, email, role, full_name, status`,
      [req.params.id, agency_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found' });

    // Notify user
    await client.query(
      `INSERT INTO notifications (agency_id, user_id, title, message, type)
       VALUES ($1, $2, 'Account Approved', 'Your account has been approved! You can now access your dashboard.', 'success')`,
      [agency_id, req.params.id]
    );

    // Send approval email (non-blocking, but logged if it fails)
    approvalEmail({ full_name: result.rows[0].full_name, email: result.rows[0].email, role: result.rows[0].role })
      .catch(err => console.error('Approval email failed:', err.message));

    res.json({ user: result.rows[0] });
  } finally {
    client.release();
  }
});

// PUT /api/admin/users/:id/reject
router.put('/users/:id/reject', validate(schemas.idParam, 'params'), async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const result = await client.query(
      `UPDATE users SET status='rejected', updated_at=NOW()
       WHERE id=$1 AND agency_id=$2 RETURNING id, email, role, full_name, status`,
      [req.params.id, agency_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'User not found' });

    await client.query(
      `INSERT INTO notifications (agency_id, user_id, title, message, type)
       VALUES ($1, $2, 'Account Rejected', 'Your registration has been reviewed and was not approved at this time.', 'error')`,
      [agency_id, req.params.id]
    );

    res.json({ user: result.rows[0] });
  } finally {
    client.release();
  }
});

// GET /api/admin/users - All approved teachers and students
router.get('/users', async (req, res) => {
  const { agency_id } = req.user;
  const { role } = req.query;
  const client = await pool.connect();
  try {
    let query = `SELECT u.id, u.email, u.role, u.full_name, u.phone, u.status, u.created_at,
                        COALESCE(tp.country, sp.country) AS country,
                        COALESCE(tp.state, sp.state) AS state,
                        COALESCE(tp.city, sp.city) AS city
                 FROM users u
                 LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
                 LEFT JOIN student_profiles sp ON sp.user_id = u.id
                 WHERE u.agency_id=$1 AND u.status='approved'`;
    const params = [agency_id];
    if (role) {
      if (!['teacher', 'student', 'admin'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role filter' });
      }
      query += ` AND u.role=$2`;
      params.push(role);
    }
    query += ' ORDER BY u.full_name ASC';
    const result = await client.query(query, params);
    res.json({ users: result.rows });
  } finally {
    client.release();
  }
});

// GET /api/admin/location-demand - registrants per city (pending + approved), used to decide which city pages to open
router.get('/location-demand', async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT lower(trim(COALESCE(tp.country, sp.country))) AS country,
              lower(trim(COALESCE(tp.city, sp.city))) AS city,
              u.role, u.status, COUNT(*)::int AS n
       FROM users u
       LEFT JOIN teacher_profiles tp ON tp.user_id = u.id
       LEFT JOIN student_profiles sp ON sp.user_id = u.id
       WHERE u.agency_id=$1 AND u.role IN ('student','teacher') AND u.status IN ('pending','approved')
         AND COALESCE(tp.city, sp.city) IS NOT NULL
       GROUP BY 1, 2, 3, 4`,
      [agency_id]
    );
    res.json({ rows: result.rows });
  } finally {
    client.release();
  }
});

// GET /api/admin/assignments
router.get('/assignments', async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT a.id, a.subject, a.monthly_fee, a.status, a.created_at,
              s.full_name AS student_name, s.email AS student_email,
              t.full_name AS teacher_name, t.email AS teacher_email,
              sp.class, sp.school_board, sp.locality
       FROM assignments a
       JOIN users s ON s.id = a.student_id
       JOIN users t ON t.id = a.teacher_id
       LEFT JOIN student_profiles sp ON sp.user_id = a.student_id
       WHERE a.agency_id=$1
       ORDER BY a.created_at DESC`,
      [agency_id]
    );
    res.json({ assignments: result.rows });
  } finally {
    client.release();
  }
});

// POST /api/admin/assignments - Create assignment (The Matcher)
router.post('/assignments', validate(schemas.createAssignment), async (req, res) => {
  const { agency_id } = req.user;
  const { student_id, teacher_id, subject, monthly_fee } = req.body;

  const client = await pool.connect();
  try {
    // Verify student and teacher exist and are approved
    const [student, teacher] = await Promise.all([
      client.query("SELECT id, full_name FROM users WHERE id=$1 AND agency_id=$2 AND role='student' AND status='approved'", [student_id, agency_id]),
      client.query("SELECT id, full_name FROM users WHERE id=$1 AND agency_id=$2 AND role='teacher' AND status='approved'", [teacher_id, agency_id]),
    ]);

    if (!student.rows[0]) return res.status(404).json({ error: 'Student not found or not approved' });
    if (!teacher.rows[0]) return res.status(404).json({ error: 'Teacher not found or not approved' });

    // Check single assignment rule
    const existing = await client.query(
      'SELECT id FROM assignments WHERE student_id=$1 AND subject=$2 AND agency_id=$3 AND status=\'active\'',
      [student_id, subject, agency_id]
    );
    if (existing.rows.length > 0) {
      return res.status(409).json({ error: `Student already has an active assignment for ${subject}` });
    }

    const result = await client.query(
      `INSERT INTO assignments (agency_id, student_id, teacher_id, subject, monthly_fee)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [agency_id, student_id, teacher_id, subject, monthly_fee || 0]
    );

    const assignment = result.rows[0];

    // Notify both parties
    await Promise.all([
      client.query(
        `INSERT INTO notifications (agency_id, user_id, title, message, type)
         VALUES ($1, $2, 'Teacher Assigned', $3, 'info')`,
        [agency_id, student_id, `You have been assigned to teacher ${teacher.rows[0].full_name} for ${subject}.`]
      ),
      client.query(
        `INSERT INTO notifications (agency_id, user_id, title, message, type)
         VALUES ($1, $2, 'New Student Assigned', $3, 'info')`,
        [agency_id, teacher_id, `Student ${student.rows[0].full_name} has been assigned to you for ${subject}.`]
      ),
    ]);

    res.status(201).json({ assignment });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'This student is already assigned for this subject' });
    }
    console.error(err);
    res.status(500).json({ error: 'Failed to create assignment' });
  } finally {
    client.release();
  }
});

// PUT /api/admin/assignments/:id/fee - Set monthly fee
router.put('/assignments/:id/fee', validate(schemas.idParam, 'params'), validate(schemas.setFee), async (req, res) => {
  const { agency_id } = req.user;
  const { monthly_fee } = req.body;

  const client = await pool.connect();
  try {
    const result = await client.query(
      `UPDATE assignments SET monthly_fee=$1, updated_at=NOW()
       WHERE id=$2 AND agency_id=$3 RETURNING *`,
      [monthly_fee, req.params.id, agency_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Assignment not found' });

    // Notify student
    await client.query(
      `INSERT INTO notifications (agency_id, user_id, title, message, type)
       SELECT $1, student_id, 'Fee Updated', $2, 'info' FROM assignments WHERE id=$3`,
      [agency_id, `Your monthly fee has been updated to ₹${monthly_fee}.`, req.params.id]
    );

    res.json({ assignment: result.rows[0] });
  } finally {
    client.release();
  }
});

// PUT /api/admin/assignments/:id/status
router.put('/assignments/:id/status', validate(schemas.idParam, 'params'), validate(schemas.setAssignmentStatus), async (req, res) => {
  const { agency_id } = req.user;
  const { status } = req.body;
  const client = await pool.connect();
  try {
    const result = await client.query(
      `UPDATE assignments SET status=$1, updated_at=NOW()
       WHERE id=$2 AND agency_id=$3 RETURNING *`,
      [status, req.params.id, agency_id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: 'Assignment not found' });
    res.json({ assignment: result.rows[0] });
  } finally {
    client.release();
  }
});

// GET /api/admin/fees - All fee records
router.get('/fees', async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT fr.*, a.subject, a.monthly_fee,
              s.full_name AS student_name, t.full_name AS teacher_name
       FROM fee_records fr
       JOIN assignments a ON a.id = fr.assignment_id
       JOIN users s ON s.id = a.student_id
       JOIN users t ON t.id = a.teacher_id
       WHERE fr.agency_id=$1
       ORDER BY fr.created_at DESC`,
      [agency_id]
    );
    res.json({ fee_records: result.rows });
  } finally {
    client.release();
  }
});

// POST /api/admin/fees/trigger - Manually trigger monthly fee records
router.post('/fees/trigger', validate(schemas.feeTrigger), async (req, res) => {
  const { agency_id } = req.user;
  const { month_year } = req.body; // format: YYYY-MM
  const client = await pool.connect();
  try {
    const assignments = await client.query(
      "SELECT id, student_id, teacher_id FROM assignments WHERE agency_id=$1 AND status='active'",
      [agency_id]
    );

    let created = 0;
    for (const a of assignments.rows) {
      const existing = await client.query(
        'SELECT id FROM fee_records WHERE assignment_id=$1 AND month_year=$2',
        [a.id, month_year]
      );
      if (existing.rows.length === 0) {
        await client.query(
          `INSERT INTO fee_records (agency_id, assignment_id, month_year, status)
           VALUES ($1, $2, $3, 'pending')`,
          [agency_id, a.id, month_year]
        );

        // Notify student
        await client.query(
          `INSERT INTO notifications (agency_id, user_id, title, message, type)
           VALUES ($1, $2, 'Fee Due', $3, 'warning')`,
          [agency_id, a.student_id, `Your tuition fee for ${month_year} is now due. Please make the payment and confirm.`]
        );
        created++;
      }
    }

    res.json({ message: `Created ${created} fee records for ${month_year}` });
  } finally {
    client.release();
  }
});

// DELETE /api/admin/users/:id - hard delete; FK ON DELETE CASCADE clears profiles, assignments, fees, notifications
// ponytail: Supabase files (aadhar/resume/portfolio) are not removed; add deleteFromSupabase calls if storage clutter matters
router.delete('/users/:id', validate(schemas.idParam, 'params'), async (req, res) => {
  const r = await pool.query(
    `DELETE FROM users WHERE id=$1 AND agency_id=$2 AND role != 'admin'`,
    [req.params.id, req.user.agency_id]
  );
  if (!r.rowCount) return res.status(404).json({ error: 'User not found' });
  res.json({ ok: true });
});

// GET /api/admin/all-users - All users for management
router.get('/all-users', async (req, res) => {
  const { agency_id } = req.user;
  const client = await pool.connect();
  try {
    const result = await client.query(
      `SELECT id, email, role, full_name, phone, status, created_at
       FROM users WHERE agency_id=$1 AND role != 'admin' ORDER BY created_at DESC`,
      [agency_id]
    );
    res.json({ users: result.rows });
  } finally {
    client.release();
  }
});

module.exports = router;
