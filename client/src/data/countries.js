// One record per country, keyed by the same countrySlug used in locations.js.
// Cities come from locations.js (single source). Country pages, FAQs, privacy sections and the
// teacher document step all read from here. To add a country: one record here + its cities in locations.js.
// ponytail: FAQs are generated from these fields, not hand-written. Add extraStudentFaqs / extraTeacherFaqs only for a real special rule.
// ponytail: verify:true = rule not confirmed against an official source. Check before the page goes live.
import { locations } from './locations.js';


// Same names Register.jsx uses today (Matcher compares these strings), plus two for the Gulf.
export const SUBJECTS = ['Mathematics', 'Science', 'English', 'Hindi', 'Social Studies', 'Physics', 'Chemistry', 'Biology', 'History', 'Geography', 'Computer Science', 'Sanskrit', 'Economics', 'Accountancy', 'Business Studies', 'Arabic', 'Urdu'];

const doc = (id, label, extra = {}) => ({ id, label, req: true, type: 'file', ...extra });
const RESUME = doc('resume', 'Resume');
const GUARDIAN = 'We take parent or guardian consent for every student under 18.';
const GDPR = (extra) => ({ law: `GDPR and ${extra}`, children: GUARDIAN });
const GULF_LANGS = ['English', 'Arabic', 'Hindi', 'Urdu', 'Malayalam'];
const gulfCurricula = (national) => [national, 'British (IGCSE, GCSE, A-Level)', 'American (AP, SAT)', 'IB', 'Indian (CBSE, ICSE)'];
const gulfDocs = (idLabel) => [doc('photo_id', idLabel), RESUME, doc('qualification', 'Degree or teaching certificate'), doc('police', 'Police clearance certificate')];
const intl = ['IGCSE', 'IB'];

export const COUNTRIES = [
  { slug: 'india', currency: 'INR', name: 'India', tz: 'Asia/Kolkata', weekend: 'Sat-Sun',
    languages: ['English', 'Hindi', 'Marathi', 'Gujarati', 'Bengali', 'Tamil', 'Telugu', 'Kannada'],
    curricula: ['CBSE', 'ICSE', 'State Board', 'IB', 'Cambridge', 'JEE', 'NEET', 'CUET'],
    docs: [doc('photo_id', 'Aadhar card'), RESUME],
    privacy: { law: 'Digital Personal Data Protection Act, 2023', children: GUARDIAN } },
  { slug: 'usa', currency: 'USD', name: 'USA', names: ['United States'], tz: 'America/New_York', weekend: 'Sat-Sun',
    languages: ['English', 'Spanish', 'Hindi'],
    curricula: ['Common Core', 'State standards', 'AP', 'IB', 'SAT', 'ACT'],
    docs: [doc('photo_id', "Government photo ID (driver's license, state ID or passport)"), RESUME, doc('bg_consent', 'Consent to a background check', { type: 'consent' })],
    privacy: { law: 'COPPA, plus the CCPA/CPRA for California residents and the NY SHIELD Act for New York',
      children: 'The law requires verifiable parent consent for students under 13. We take parent or guardian consent for every student under 18.' } },
  { slug: 'uk', currency: 'GBP', name: 'UK', names: ['United Kingdom'], tz: 'Europe/London', weekend: 'Sat-Sun',
    languages: ['English', 'Hindi', 'Urdu', 'Gujarati'],
    curricula: ['National Curriculum', 'GCSE', 'A-Level', '11+', 'IB'],
    docs: [doc('photo_id', 'Passport or UK driving licence'), doc('right_to_work', 'Proof of right to work in the UK'),
      doc('dbs', 'Enhanced DBS certificate (children workforce)', { note: 'Tutors cannot apply for an enhanced DBS directly. It is arranged through a registered body.' }), RESUME],
    privacy: { law: "UK GDPR and the Data Protection Act 2018, following the ICO Children's Code", children: GUARDIAN } },
  { slug: 'germany', currency: 'EUR', name: 'Germany', tz: 'Europe/Berlin', weekend: 'Sat-Sun', verify: true,
    languages: ['German', 'English', 'Hindi'], curricula: ['Abitur', ...intl],
    docs: [doc('photo_id', 'Passport or national ID card'), RESUME, doc('police', 'Erweitertes Fuehrungszeugnis (enhanced police certificate)')],
    privacy: GDPR('the Federal Data Protection Act (BDSG)') },
  { slug: 'france', currency: 'EUR', name: 'France', tz: 'Europe/Paris', weekend: 'Sat-Sun', verify: true,
    languages: ['French', 'English', 'Hindi'], curricula: ['Baccalaureat', ...intl],
    docs: [doc('photo_id', 'Passport or national ID card'), RESUME, doc('police', 'Extrait de casier judiciaire (bulletin no. 3)')],
    privacy: GDPR('the Loi Informatique et Libertes (CNIL)') },
  { slug: 'spain', currency: 'EUR', name: 'Spain', tz: 'Europe/Madrid', weekend: 'Sat-Sun', verify: true,
    languages: ['Spanish', 'English', 'Hindi'], curricula: ['Bachillerato', ...intl],
    docs: [doc('photo_id', 'DNI, NIE or passport'), RESUME, doc('police', 'Certificate from the Registro Central de Delincuentes Sexuales (required to work with minors)')],
    privacy: GDPR('the LOPDGDD (Organic Law 3/2018)') },
  { slug: 'italy', currency: 'EUR', name: 'Italy', tz: 'Europe/Rome', weekend: 'Sat-Sun', verify: true,
    languages: ['Italian', 'English', 'Hindi'], curricula: ['Maturita', ...intl],
    docs: [doc('photo_id', "Carta d'identita or passport"), RESUME, doc('police', 'Certificato penale del casellario giudiziale (for work with minors)')],
    privacy: GDPR('the Italian Privacy Code (Legislative Decree 196/2003)') },
  { slug: 'australia', currency: 'AUD', name: 'Australia', tz: 'Australia/Sydney', weekend: 'Sat-Sun', verify: true,
    languages: ['English', 'Hindi', 'Punjabi'], curricula: ['HSC', 'VCE', 'QCE', 'WACE', 'SACE', ...intl],
    docs: [doc('photo_id', 'Passport or driver licence'), doc('right_to_work', 'Proof of right to work in Australia'), doc('wwcc', 'Working With Children Check (your state or territory)'), RESUME],
    privacy: { law: 'Privacy Act 1988 and the Australian Privacy Principles', children: GUARDIAN } },
  { slug: 'newzealand', currency: 'NZD', name: 'New Zealand', tz: 'Pacific/Auckland', weekend: 'Sat-Sun', verify: true,
    languages: ['English', 'Hindi', 'Punjabi'], curricula: ['NCEA', 'Cambridge', 'IB'],
    docs: [doc('photo_id', 'Passport or driver licence'), doc('right_to_work', 'Proof of right to work in New Zealand'), doc('police', 'NZ Police vet (children workforce)'), RESUME],
    privacy: { law: 'Privacy Act 2020', children: GUARDIAN } },
  { slug: 'uae', currency: 'AED', name: 'UAE', names: ['United Arab Emirates'], tz: 'Asia/Dubai', weekend: 'Sat-Sun',
    languages: GULF_LANGS, curricula: gulfCurricula('UAE Ministry of Education curriculum'),
    docs: [...gulfDocs('Emirates ID (or passport if you live outside the UAE)'), doc('permit', 'MOHRE Private Tutor Work Permit', { when: 'resident' })],
    privacy: { law: 'Federal Decree-Law No. 45 of 2021 on the Protection of Personal Data', children: GUARDIAN },
    extraTeacherFaqs: [{ q: 'Do I need a permit to tutor in the UAE?',
      a: 'Private tutors in the UAE need a Private Tutor Work Permit from MOHRE. It is free, valid for two years and covers both online and in-person lessons. Applicants need valid UAE residency. Teachers employed by a school cannot tutor students from their own school. Check mohre.gov.ae for the current rules.' }] },
  { slug: 'saudi-arabia', currency: 'SAR', name: 'Saudi Arabia', tz: 'Asia/Riyadh', weekend: 'Fri-Sat', verify: true,
    languages: GULF_LANGS, curricula: [...gulfCurricula('Saudi national curriculum'), 'Qudurat', 'Tahsili'],
    docs: gulfDocs('Iqama or Saudi national ID (or passport if you live outside Saudi Arabia)'),
    privacy: { law: 'Personal Data Protection Law (PDPL), overseen by SDAIA', children: GUARDIAN } },
  { slug: 'qatar', currency: 'QAR', name: 'Qatar', tz: 'Asia/Qatar', weekend: 'Fri-Sat', verify: true,
    languages: GULF_LANGS, curricula: gulfCurricula('Qatar national curriculum'),
    docs: gulfDocs('Qatar ID (or passport if you live outside Qatar)'),
    privacy: { law: 'Law No. 13 of 2016 on Personal Data Privacy Protection', children: GUARDIAN } },
  { slug: 'kuwait', currency: 'KWD', name: 'Kuwait', tz: 'Asia/Kuwait', weekend: 'Fri-Sat', verify: true,
    languages: GULF_LANGS, curricula: gulfCurricula('Kuwait national curriculum'),
    docs: gulfDocs('Civil ID (or passport if you live outside Kuwait)'),
    privacy: { law: 'CITRA Data Privacy Protection Regulation (Decision No. 42 of 2021)', children: GUARDIAN } },
  { slug: 'bahrain', currency: 'BHD', name: 'Bahrain', tz: 'Asia/Bahrain', weekend: 'Fri-Sat', verify: true,
    languages: GULF_LANGS, curricula: gulfCurricula('Bahrain national curriculum'),
    docs: gulfDocs('CPR card (or passport if you live outside Bahrain)'),
    privacy: { law: 'Law No. 30 of 2018 on Personal Data Protection', children: GUARDIAN } },
  { slug: 'oman', currency: 'OMR', name: 'Oman', tz: 'Asia/Muscat', weekend: 'Fri-Sat', verify: true,
    languages: GULF_LANGS, curricula: gulfCurricula('Oman national curriculum'),
    docs: gulfDocs('Resident card (or passport if you live outside Oman)'),
    privacy: { law: 'Personal Data Protection Law (Royal Decree No. 6 of 2022)', children: GUARDIAN } },
];

export const getCountry = (slug) => COUNTRIES.find((c) => c.slug === slug);
// LocationSelect stores the country by name (e.g. "United Arab Emirates"); this maps it back to a record.
export const findCountry = (name) => COUNTRIES.find((c) => c.name === name || c.names?.includes(name));
// ponytail: India keeps the legacy board list (saved values like "Maharashtra State Board" exist); other countries use their curricula.
export const boardOptions = (name, fallback) => { const c = findCountry(name); return c && c.slug !== 'india' ? c.curricula : fallback; };
// Expected-fee currency for a country name from LocationSelect. Unlisted countries fall back to USD.
export const currencyFor = (name) => findCountry(name)?.currency ?? 'USD';
export const citiesOf = (slug) => locations.filter((l) => l.countrySlug === slug).map((l) => l.city);

const list = (a) => a.join(', ');
const docLabels = (c) => c.docs.map((d) => (d.when === 'resident' ? `${d.label} (if you live in ${c.name})` : d.label));

// FAQ shape matches LocationPage.jsx / CareerPage.jsx: { q, a }.
export const studentFaqs = (c) => [
  { q: `Which cities in ${c.name} do you cover?`, a: `We cover ${list(citiesOf(c.slug))}. Online lessons work from anywhere in ${c.name}.` },
  { q: `Which subjects and curricula can I get a tutor for in ${c.name}?`, a: `Subjects include ${list(SUBJECTS)}. Curricula and exams: ${list(c.curricula)}.` },
  { q: 'Can I choose online or in-person lessons?', a: 'Yes. Choose online, in person or either when you request a tutor. In-person lessons need a vetted tutor in your city. If none is free yet, we keep your request and contact you when one is.' },
  { q: 'Which languages do your tutors teach in?', a: `Lessons are available in ${list(c.languages)}, depending on the tutor.` },
  { q: 'Can a tutor from another country teach me online?', a: 'Yes, where local rules allow. Each tutor shows their weekly availability in their own timezone, and we match times for you.' },
  { q: 'How do you verify tutors?', a: `Every tutor is vetted by our team before matching. Documents we check: ${list(docLabels(c))}.` },
  { q: 'How is my data protected?', a: `Our privacy policy for ${c.name} follows the ${c.privacy.law}. ${c.privacy.children}` },
  ...(c.extraStudentFaqs || []),
];

export const teacherFaqs = (c) => [
  { q: `Who can teach with Learning Foxx in ${c.name}?`, a: `Qualified tutors who pass our vetting. We cover ${list(citiesOf(c.slug))} for in-person lessons, and online lessons are open to everyone.` },
  { q: 'Which documents do I need?', a: `${list(docLabels(c))}. Documents are stored privately and only our admin team can view them.` },
  { q: 'Can I teach online, in person or both?', a: 'You choose. Tick online, in person or both on your profile and change it any time.' },
  { q: 'How do I set my availability?', a: `Add the days and times you can teach on your profile, and set your timezone so students see the right times. The usual weekend in ${c.name} is ${c.weekend}.` },
  { q: 'Which subjects and curricula can I teach?', a: `Pick any of: ${list(SUBJECTS)}. Curricula and exams: ${list(c.curricula)}.` },
  { q: 'How is my data protected?', a: `Our privacy policy for ${c.name} follows the ${c.privacy.law}. We collect only what vetting needs.` },
  ...(c.extraTeacherFaqs || []),
];
