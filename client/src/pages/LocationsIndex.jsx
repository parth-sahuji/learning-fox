import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet';
import { hiringLocations, isLive } from '../data/locations';

export default function LocationsIndex() {
  const byCountry = hiringLocations.reduce((acc, l) => {
    (acc[l.country] ||= []).push(l);
    return acc;
  }, {});

  return (
    <>
      <Helmet>
        <title>All Locations | Tutoring Jobs & Home Tutor Requests - Learning Foxx</title>
        <meta name="description" content="Learning Foxx connects students and tutors across India, in-person or online. Browse tutoring jobs in your city or request a home tutor." />
        <link rel="canonical" href="https://www.learningfoxx.com/locations" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://www.learningfoxx.com/locations" />
        <meta property="og:title" content="All Locations | Tutoring Jobs & Home Tutor Requests - Learning Foxx" />
        <meta property="og:description" content="Tutoring jobs and home tutor requests across India." />
        <meta property="og:image" content="https://www.learningfoxx.com/fox-logo.png" />
        <meta property="og:site_name" content="Learning Foxx" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="All Locations | Tutoring Jobs & Home Tutor Requests - Learning Foxx" />
        <meta name="twitter:description" content="Tutoring jobs and home tutor requests across India." />
        <meta name="twitter:image" content="https://www.learningfoxx.com/fox-logo.png" />
      </Helmet>

      <div className="min-h-screen relative" style={{ paddingTop: '56px' }}>
        <section className="bg-gradient-to-br from-brand-700 via-brand-800 to-stone-900 text-white py-20 text-center">
          <h1 className="text-4xl md:text-6xl font-black mb-4">Find Us In Your City</h1>
          <p className="text-xl text-gray-200">Tutoring jobs and home tutor requests across India</p>
        </section>

        <section className="py-16 max-w-5xl mx-auto px-4">
          {Object.entries(byCountry).map(([country, cities]) => (
            <div key={country} className="mb-12">
              <h2 className="text-2xl font-bold mb-4 text-[var(--text-primary)]">{cities[0].flag} {country}</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {cities.map((l) => (
                  <div key={l.slug} className="card flex items-center justify-between py-4">
                    <span className="font-semibold text-[var(--text-primary)]">{l.city}</span>
                    <div className="flex gap-3 text-sm">
                      <Link to={isLive(l) ? `/locations/${l.countrySlug}/${l.slug}` : '/register?role=student'} className="text-brand-500 font-semibold hover:underline">{isLive(l) ? 'Find a Tutor' : 'Request a Tutor'}</Link>
                      <Link to={`/tutor-jobs/${l.countrySlug}/${l.slug}`} className="text-brand-500 font-semibold hover:underline">Tutoring Jobs</Link>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
