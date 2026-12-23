// One upload path for photo / ID card / resume, used by teachers and students for their own files.
// Approved users: the file is stored and queued for admin approval. Others (still being vetted): applied directly.
const { pool } = require('../db');
const { uploadBufferToSupabase, getSignedUrl, docPath, extFromName } = require('../supabaseStorage');
const { requireRealType } = require('./fileSignature');
const { setFileDirect, stageFile, whoIs } = require('./changeRequests');

async function selfUpload(req, res, { field, file, label, mimes }) {
  const { id: user_id, agency_id } = req.user;
  const client = await pool.connect();
  try {
    requireRealType(file.buffer, mimes, label);
    const { role, status } = await whoIs(client, user_id);
    // timestamped name: a replacement never overwrites the file it replaces, so the old one can be deleted cleanly
    const path = await uploadBufferToSupabase(file.buffer, docPath(role, user_id, `${field}-${Date.now()}`, extFromName(file.originalname)), file.mimetype);
    if (status === 'approved') {
      await stageFile(client, agency_id, user_id, field, path);
      return res.json({ message: `${label} sent for admin approval`, pending: true });
    }
    await setFileDirect(client, agency_id, user_id, field, path);
    // a rejected teacher who sends a new document goes back into review
    const reopened = field === 'photo' ? { rows: [] } : await client.query(`UPDATE users SET status='pending', updated_at=NOW() WHERE id=$1 AND status='rejected' RETURNING status`, [user_id]);
    res.json({ message: `${label} uploaded successfully`, url: await getSignedUrl(path), status: reopened.rows[0]?.status });
  } catch (err) {
    console.error(err);
    res.status(err.statusCode || 500).json({ error: err.statusCode ? err.message : 'Upload failed' });
  } finally { client.release(); }
}

module.exports = { selfUpload };
