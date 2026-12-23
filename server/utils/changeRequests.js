// Who may change what. Users change FREE fields instantly; everything else they edit goes to the admin as a
// change request (profile_change_requests) and only applies once approved. Admin edits everything directly.
// To move a field between "instant" and "needs approval", edit the FREE lists below. Nothing else needs to change.
// ponytail: only 'approved' users are gated. Pending/rejected users are still being vetted, so admin reviews all of it anyway.
const { getSignedUrl, deleteFromSupabase, DEFAULT_BUCKET } = require('../supabaseStorage');
const { saveTeacherProfile, saveStudentProfile } = require('./profiles');

const FREE = {
  teacher: ['phone', 'skills', 'available_slots', 'bio', 'languages', 'teaches_online', 'teaches_offline', 'timezone'],
  student: ['phone', 'locality', 'address', 'days_per_week', 'mode'],
};
// Files are always gated for approved users. [table, column] they live in. Keys are whitelisted, so interpolation below is safe.
const FILE_FIELDS = { photo: ['users', 'photo_path'], aadhar_doc: ['teacher_profiles', 'aadhar_doc'], resume_doc: ['teacher_profiles', 'resume_doc'] };
const COLUMN_OF = { teacher: { class_from: 'teach_class_from', class_to: 'teach_class_to', subjects_taught: 'subjects' }, student: {} };
const SAVE = { teacher: saveTeacherProfile, student: saveStudentProfile };

const norm = (v) => (v === null || v === undefined ? '' : String(v).trim());
const same = (a, b) => { const x = norm(a), y = norm(b); return x === y || (x !== '' && y !== '' && !isNaN(x) && !isNaN(y) && Number(x) === Number(y)); };
const signed = (p) => (p ? getSignedUrl(p, 1800).catch(() => null) : null);
const dropFile = (p) => p && deleteFromSupabase(p, DEFAULT_BUCKET).catch((e) => console.error('File cleanup failed:', e.message));

async function currentView(client, user_id, role) {
  const u = (await client.query('SELECT full_name, phone, photo_path FROM users WHERE id=$1', [user_id])).rows[0] || {};
  const p = (await client.query(`SELECT * FROM ${role}_profiles WHERE user_id=$1`, [user_id])).rows[0] || {};
  const v = { ...p, full_name: u.full_name, phone: u.phone, photo: u.photo_path };
  for (const [k, col] of Object.entries(COLUMN_OF[role])) v[k] = p[col];
  return v;
}

const getPending = async (client, user_id) =>
  (await client.query(`SELECT id, changes FROM profile_change_requests WHERE user_id=$1 AND status='pending'`, [user_id])).rows[0] || null;

async function writePending(client, agency_id, user_id, pend, changes) {
  const empty = Object.keys(changes).length === 0;
  if (pend && empty) await client.query('DELETE FROM profile_change_requests WHERE id=$1', [pend.id]);
  else if (pend) await client.query('UPDATE profile_change_requests SET changes=$1, created_at=NOW() WHERE id=$2', [JSON.stringify(changes), pend.id]);
  else if (!empty) await client.query('INSERT INTO profile_change_requests (agency_id, user_id, changes) VALUES ($1,$2,$3)', [agency_id, user_id, JSON.stringify(changes)]);
}

async function whoIs(client, user_id) {
  return (await client.query('SELECT role, status FROM users WHERE id=$1', [user_id])).rows[0];
}

// Profile form submit. Returns the keys now waiting for approval.
async function submitProfileUpdate(client, { id: user_id, agency_id }, body) {
  const { role, status } = await whoIs(client, user_id);
  const save = SAVE[role];
  if (status !== 'approved') { await save(client, agency_id, user_id, body); return { pending: [] }; }
  const free = {}, gated = {};
  for (const [k, v] of Object.entries(body)) (FREE[role].includes(k) ? free : gated)[k] = v;
  if (Object.keys(free).length) await save(client, agency_id, user_id, free);
  const cur = await currentView(client, user_id, role);
  const pend = await getPending(client, user_id);
  const changes = { ...(pend?.changes || {}) };
  for (const [k, v] of Object.entries(gated)) {
    if (v === undefined) continue;
    if (same(cur[k], v)) delete changes[k]; else changes[k] = v;
  }
  await writePending(client, agency_id, user_id, pend, changes);
  return { pending: Object.keys(changes) };
}

// Direct write of a file path (admin, or a user who is not approved yet). Deletes the file it replaces.
async function setFileDirect(client, agency_id, user_id, field, path) {
  const [table, col] = FILE_FIELDS[field];
  let old;
  if (table === 'users') {
    old = (await client.query('SELECT photo_path AS p FROM users WHERE id=$1', [user_id])).rows[0]?.p;
    await client.query('UPDATE users SET photo_path=$1, updated_at=NOW() WHERE id=$2', [path, user_id]);
  } else {
    old = (await client.query(`SELECT ${col} AS p FROM teacher_profiles WHERE user_id=$1`, [user_id])).rows[0]?.p;
    await client.query(
      `INSERT INTO teacher_profiles (agency_id, user_id, ${col}) VALUES ($1,$2,$3)
       ON CONFLICT (user_id) DO UPDATE SET ${col}=$3, updated_at=NOW()`, [agency_id, user_id, path]);
  }
  if (old && old !== path) dropFile(old);
}

// A new file from an approved user waits for approval. A file staged earlier for the same field is replaced.
async function stageFile(client, agency_id, user_id, field, path) {
  const pend = await getPending(client, user_id);
  const changes = { ...(pend?.changes || {}) };
  if (changes[field] && changes[field] !== path) dropFile(changes[field]);
  changes[field] = path;
  await writePending(client, agency_id, user_id, pend, changes);
}

const notify = (client, agency_id, user_id, title, message, type) =>
  client.query('INSERT INTO notifications (agency_id, user_id, title, message, type) VALUES ($1,$2,$3,$4,$5)', [agency_id, user_id, title, message, type]);

async function approveRequest(client, reqRow, reviewer_id) {
  const { role } = await whoIs(client, reqRow.user_id);
  const fields = {}, files = {};
  for (const [k, v] of Object.entries(reqRow.changes)) (FILE_FIELDS[k] ? files : fields)[k] = v;
  await client.query('BEGIN');
  try {
    if (Object.keys(fields).length) await SAVE[role](client, reqRow.agency_id, reqRow.user_id, fields);
    for (const [k, p] of Object.entries(files)) await setFileDirect(client, reqRow.agency_id, reqRow.user_id, k, p);
    await client.query(`UPDATE profile_change_requests SET status='approved', reviewed_at=NOW(), reviewed_by=$1 WHERE id=$2`, [reviewer_id, reqRow.id]);
    await notify(client, reqRow.agency_id, reqRow.user_id, 'Profile update approved', 'Your profile changes were approved and are now live.', 'success');
    await client.query('COMMIT');
  } catch (e) { await client.query('ROLLBACK'); throw e; }
}

async function rejectRequest(client, reqRow, reviewer_id, note) {
  for (const [k, v] of Object.entries(reqRow.changes)) if (FILE_FIELDS[k]) dropFile(v);
  await client.query(`UPDATE profile_change_requests SET status='rejected', review_note=$1, reviewed_at=NOW(), reviewed_by=$2 WHERE id=$3`, [note || null, reviewer_id, reqRow.id]);
  await notify(client, reqRow.agency_id, reqRow.user_id, 'Profile update not approved', note ? `Your profile changes were not approved: ${note}` : 'Your profile changes were not approved. Please contact support.', 'warning');
}

// User withdraws their own pending request.
async function cancelPending(client, user_id) {
  const pend = await getPending(client, user_id);
  if (!pend) return;
  for (const [k, v] of Object.entries(pend.changes)) if (FILE_FIELDS[k]) dropFile(v);
  await client.query('DELETE FROM profile_change_requests WHERE id=$1', [pend.id]);
}

// What a user sees on their own profile: which fields are waiting (files shown as `true`, never as paths).
async function pendingFor(client, user_id) {
  const pend = await getPending(client, user_id);
  if (!pend) return null;
  return Object.fromEntries(Object.entries(pend.changes).map(([k, v]) => [k, FILE_FIELDS[k] ? true : v]));
}

// Admin queue: each request with old -> new per field (files as short-lived signed URLs).
async function listForAdmin(client, agency_id) {
  const rows = (await client.query(
    `SELECT r.id, r.user_id, r.changes, r.created_at, u.full_name, u.email, u.role
     FROM profile_change_requests r JOIN users u ON u.id=r.user_id
     WHERE r.agency_id=$1 AND r.status='pending' ORDER BY r.created_at ASC`, [agency_id])).rows;
  for (const r of rows) {
    const cur = await currentView(client, r.user_id, r.role);
    r.items = [];
    for (const [k, to] of Object.entries(r.changes)) {
      r.items.push(FILE_FIELDS[k]
        ? { key: k, file: true, from: await signed(cur[k]), to: await signed(to) }
        : { key: k, from: cur[k] ?? null, to });
    }
    delete r.changes;
  }
  return rows;
}

const photoUrl = (p) => signed(p);

module.exports = { FREE, FILE_FIELDS, submitProfileUpdate, setFileDirect, stageFile, approveRequest, rejectRequest, cancelPending, pendingFor, listForAdmin, photoUrl, whoIs };
