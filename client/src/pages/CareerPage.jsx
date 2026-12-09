import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { findLocation, subjects } from '../data/locations';

const buildFaqs = (loc) => [
  { q: `How do I become a tutor in ${loc.city} on Learning Foxx?`,
    a: `Register as a teacher, complete your profile with your qualifications and documents, and our admin team will vet and approve you before you go live to students in ${loc.city}.` },
  { q: `What documents do I need to register as a tutor in ${loc.city}?`,
    a: `You'll need a valid government ID and your resume or CV as part of our admin verification process.` },
  { q: `How much can I earn as a tutor in ${loc.city}?`,
    a: `You set your own rate as a tutor on Learning Foxx. Earnings in ${loc.city} depend on your subject, experience, and how many students you take on.` },
  { q: `Can I teach online, in-person, or both in ${loc.city}?`,
    a: `Both. You can offer in-person home tutoring, online tutoring, or a mix, when you set up your profile.` },
  { q: `How long does tutor approval take in ${loc.city}?`,
    a: `Our admin team typically reviews and approves new tutor profiles within 1-2 days.` },
];

export default function CareerPage() {
  const { country, city } = useParams();
  const loc = findLocation(country, city);

  if (!loc) {
    return (
      <>
      <Helmet>
        <meta name="robots" content="noindex" />
      </Helmet>
      <div className="min-h-screen flex items-center justify-center" style={{ paddingTop: '56px' }}>
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">City not found</h1>
          <Link to="/locations" className="btn-primary inline-block">Browse all cities</Link>
        </div>
      </div>
      </>
    );
  }

  const title = `Tutoring Jobs in ${loc.city} | Become a Home Tutor - Learning Foxx`;
  const description = `Looking for tutoring jobs in ${loc.city}? Join Learning Foxx as an admin-vetted home tutor. Set your own rate, flexible hours, direct student connections across ${loc.areas.slice(0, 3).join(', ')} and more.`;
  const canonical = `https://www.learningfoxx.com/tutor-jobs/${loc.countrySlug}/${loc.slug}`;
  const faqs = buildFaqs(loc);

  return (
    <>
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="keywords" content={`tutoring jobs ${loc.city}, become a tutor ${loc.city}, private tutor jobs ${loc.city}, teaching jobs ${loc.city}`} />
        <link rel="canonical" href={canonical} />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:image" content="https://www.learningfoxx.com/fox-logo.png" />
        <meta property="og:site_name" content="Learning Foxx" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content="https://www.learningfoxx.com/fox-logo.png" />
        <script type="application/ld+json">{JSON.stringify({
          '@context': 'https://schema.org', '@type': 'FAQPage',
          mainEntity: faqs.map(f => ({
            '@type': 'Question', name: f.q,
            acceptedAnswer: { '@type': 'Answer', text: f.a },
          })),
        })}</script>
      </Helmet>

      <div className="min-h-screen relative" style={{ paddingTop: '56px' }}>
        <section className="bg-gradient-to-br from-stone-900 via-brand-800 to-brand-700 text-white py-24">
          <div className="max-w-7xl mx-auto px-4 text-center">
            <div className="inline-block bg-white/10 border border-white/20 rounded-full px-6 py-2 mb-6">
              <span className="font-semibold">{loc.flag} {loc.city}{loc.region ? `, ${loc.region}` : ''}</span>
            </div>
            <h1 className="text-5xl md:text-7xl font-black mb-6">Tutoring Jobs<br/>in {loc.city}</h1>
            <p className="text-xl text-gray-200 mb-10 max-w-3xl mx-auto">Teach {loc.boards} students. Set your own rate. Admin-vetted, verified profile.</p>
            <div className="flex flex-wrap gap-4 justify-center">
              <Link to="/register?role=teacher" className="btn-primary px-10 py-5 text-lg rounded-full">Apply as a Tutor</Link>
              <Link to={`/locations/${loc.countrySlug}/${loc.slug}`} className="btn-secondary px-10 py-5 text-lg rounded-full">Looking for a tutor instead?</Link>
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="max-w-7xl mx-auto px-4">
            <h2 className="text-4xl font-bold text-center mb-12 text-[var(--text-primary)]">Teach Students Across {loc.city}</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
              {loc.areas.map((area) => (
                <div key={area} className="card text-center py-4">
                  <span className="font-semibold text-[var(--text-primary)]">{area}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16" style={{ background: 'rgba(239,117,32,0.05)' }}>
          <div className="max-w-7xl mx-auto px-4">
            <h2 className="text-4xl font-bold text-center mb-12 text-[var(--text-primary)]">Subjects in Demand</h2>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
              {subjects.map((s) => (
                <div key={s.name} className="card text-center hover:border-brand-600 transition-colors">
                  <div className="text-5xl mb-3">{s.icon}</div>
                  <div className="font-bold text-[var(--text-primary)]">{s.name}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-16">
          <div className="max-w-3xl mx-auto px-4">
            <h2 className="text-4xl font-bold text-center mb-12 text-[var(--text-primary)]">FAQs: Tutoring Jobs in {loc.city}</h2>
            <div className="space-y-3">
              {faqs.map((f) => (
                <details key={f.q} className="card group">
                  <summary className="font-semibold cursor-pointer list-none flex justify-between items-center text-[var(--text-primary)]">
                    {f.q}
                    <span className="text-brand-500 group-open:rotate-45 transition-transform text-xl">+</span>
                  </summary>
                  <p className="text-[var(--text-secondary)] mt-3">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="py-20 bg-brand-600 text-white text-center">
          <div className="max-w-4xl mx-auto px-4">
            <h2 className="text-5xl font-bold mb-6">Start Teaching in {loc.city}</h2>
            <Link to="/register?role=teacher" className="inline-block bg-white text-brand-700 px-10 py-5 rounded-full font-bold hover:scale-105 transition-all">
              Register as a Tutor
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
