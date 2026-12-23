const express = require('express');
const { pool } = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadPhoto, PORTFOLIO_MIMES } = require('../multerConfig');
const { selfUpload } = require('../utils/selfUpload');
const { cancelPending } = require('../utils/changeRequests');

const router = express.Router();
router.use(authenticate, requireRole('teacher', 'student'));

// POST /api/profile/photo  (field name: photo)
router.post('/photo', uploadPhoto, (req, res) =>
  req.file ? selfUpload(req, res, { field: 'photo', file: req.file, label: 'Photo', mimes: PORTFOLIO_MIMES })
           : res.status(400).json({ error: 'No file received' }));

// DELETE /api/profile/update-request  - withdraw my pending changes
router.delete('/update-request', async (req, res) => {
  const client = await pool.connect();
  try { await cancelPending(client, req.user.id); res.json({ message: 'Request withdrawn' }); }
  finally { client.release(); }
});

module.exports = router;
