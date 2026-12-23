// Shared by the self-service PUT /profile routes and the admin edit route, so there is one SQL path.
// Body is already validated by schemas.teacherProfileUpdate / studentProfileUpdate (plus an optional email from admin).

async function saveBasics(client, user_id, { full_name, phone, email }) {
  if (full_name || phone || email) {
    await client.query(
      'UPDATE users SET full_name=COALESCE($1,full_name), phone=COALESCE($2,phone), email=COALESCE($3,email), updated_at=NOW() WHERE id=$4',
      [full_name ?? null, phone ?? null, email ?? null, user_id]
    );
  }
}

async function saveTeacherProfile(client, agency_id, user_id, b) {
  await saveBasics(client, user_id, b);
  // ponytail: column names below (teach_class_from/teach_class_to/subjects) are the real schema.sql columns.
  await client.query(
    `INSERT INTO teacher_profiles (agency_id, user_id, education, skills, available_slots, bio, teach_class_from, teach_class_to, subjects, languages, country, state, city, teaches_online, teaches_offline, timezone, expected_fee, fee_period, fee_currency)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,COALESCE($14::boolean,TRUE),COALESCE($15::boolean,TRUE),$16::varchar,$17::numeric,$18::varchar,$19::varchar)
     ON CONFLICT (user_id) DO UPDATE SET
       education=COALESCE($3, teacher_profiles.education),
       skills=COALESCE($4, teacher_profiles.skills),
       available_slots=COALESCE($5, teacher_profiles.available_slots),
       bio=COALESCE($6, teacher_profiles.bio),
       teach_class_from=COALESCE($7, teacher_profiles.teach_class_from),
       teach_class_to=COALESCE($8, teacher_profiles.teach_class_to),
       subjects=COALESCE($9, teacher_profiles.subjects),
       languages=COALESCE($10, teacher_profiles.languages),
       country=COALESCE($11, teacher_profiles.country),
       state=COALESCE($12, teacher_profiles.state),
       city=COALESCE($13, teacher_profiles.city),
       teaches_online=COALESCE($14::boolean, teacher_profiles.teaches_online),
       teaches_offline=COALESCE($15::boolean, teacher_profiles.teaches_offline),
       timezone=COALESCE($16::varchar, teacher_profiles.timezone),
       expected_fee=COALESCE($17::numeric, teacher_profiles.expected_fee),
       fee_period=COALESCE($18::varchar, teacher_profiles.fee_period),
       fee_currency=COALESCE($19::varchar, teacher_profiles.fee_currency),
       updated_at=NOW()`,
    [agency_id, user_id, b.education, b.skills,
     b.available_slots ? JSON.stringify(b.available_slots) : null,
     b.bio, b.class_from, b.class_to, b.subjects_taught, b.languages, b.country, b.state, b.city,
     b.teaches_online ?? null, b.teaches_offline ?? null, b.timezone ?? null,
     b.expected_fee ?? null, b.fee_period ?? null, b.fee_currency ?? null]
  );
}

async function saveStudentProfile(client, agency_id, user_id, b) {
  await saveBasics(client, user_id, b);
  await client.query(
    `INSERT INTO student_profiles (agency_id, user_id, class, subjects, locality, address, school_board, days_per_week, country, state, city, mode, expected_fee, fee_period, fee_currency)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,COALESCE($12::varchar,'either'),$13::numeric,$14::varchar,$15::varchar)
     ON CONFLICT (user_id) DO UPDATE SET
       class=COALESCE($3,student_profiles.class),
       subjects=COALESCE($4,student_profiles.subjects),
       locality=COALESCE($5,student_profiles.locality),
       address=COALESCE($6,student_profiles.address),
       school_board=COALESCE($7,student_profiles.school_board),
       days_per_week=COALESCE($8,student_profiles.days_per_week),
       country=COALESCE($9,student_profiles.country),
       state=COALESCE($10,student_profiles.state),
       city=COALESCE($11,student_profiles.city),
       mode=COALESCE($12::varchar,student_profiles.mode),
       expected_fee=COALESCE($13::numeric,student_profiles.expected_fee),
       fee_period=COALESCE($14::varchar,student_profiles.fee_period),
       fee_currency=COALESCE($15::varchar,student_profiles.fee_currency),
       updated_at=NOW()`,
    [agency_id, user_id, b.class, b.subjects, b.locality, b.address, b.school_board, b.days_per_week ?? null, b.country, b.state, b.city, b.mode ?? null,
     b.expected_fee ?? null, b.fee_period ?? null, b.fee_currency ?? null]
  );
}

module.exports = { saveTeacherProfile, saveStudentProfile };
