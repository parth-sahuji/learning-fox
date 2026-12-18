import { useState, useEffect } from 'react';
import api from '../../api';
import { locations, isLive, hiringLocations } from '../../data/locations';

// Two lists: places with students but no approved teacher, and places with teachers but no students.
// ponytail: matches city by lowercase name against locations.js; a city spelled differently shows "not in locations.js".
const findCity = (city) => locations.find(l => l.city.toLowerCase() === city);

function Row({ r, note }) {
  return (
    <div className="card py-3 px-4 flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="font-semibold text-[var(--text-primary)] text-sm capitalize truncate">{r.city}, {r.country}</p>
        <p className="text-xs text-[var(--text-secondary)]">{note}</p>
      </div>
      <div className="text-right text-xs text-[var(--text-secondary)] flex-shrink-0">
        <p>🎓 {r.students} student{r.students === 1 ? '' : 's'}</p>
        <p>📚 {r.teachers} approved{r.pending ? ` + ${r.pending} pending` : ''}</p>
      </div>
    </div>
  );
}

export default function LocationDemand() {
  const [cities, setCities] = useState(null);

  useEffect(() => {
    api.get('/admin/location-demand').then(r => {
      const m = {};
      for (const { country, city, role, status, n } of r.data.rows) {
        const c = (m[`${country}|${city}`] ||= { country, city, students: 0, teachers: 0, pending: 0 });
        if (role === 'student') c.students += n;
        else if (status === 'approved') c.teachers += n;
        else c.pending += n;
      }
      setCities(Object.values(m));
    }).catch(() => setCities([]));
  }, []);

  if (!cities) return <div className="shimmer rounded-2xl h-40" />;

  const needTeachers = cities.filter(c => c.students > 0 && c.teachers === 0).sort((a, b) => b.students - a.students);
  const needStudents = cities.filter(c => c.teachers > 0 && c.students === 0).sort((a, b) => b.teachers - a.teachers);

  const hiringNote = (c) => {
    const loc = findCity(c.city);
    if (!loc) return 'Not in locations.js: add the city to open a tutor-jobs page';
    return hiringLocations.includes(loc) ? 'Tutor-jobs page is live: push recruiting here' : 'Add to hiring pages in locations.js (hiringLocations)';
  };
  const studentNote = (c) => {
    const loc = findCity(c.city);
    if (!loc) return 'Not in locations.js: add the city first';
    return isLive(loc) ? 'Student page is live: market it here' : `Student page not live: add '${loc.slug}' to LIVE in locations.js`;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="page-title">📍 Location Demand</h1>
        <p className="page-subtitle">Cities where one side has signed up and the other has not. Pending and approved signups count.</p>
      </div>

      <section className="space-y-2">
        <h2 className="font-bold text-[var(--text-primary)]">Students waiting, no approved teacher ({needTeachers.length})</h2>
        {needTeachers.length === 0 ? <div className="card text-sm text-[var(--text-secondary)]">None right now.</div>
          : needTeachers.map(c => <Row key={c.country + c.city} r={c} note={hiringNote(c)} />)}
      </section>

      <section className="space-y-2">
        <h2 className="font-bold text-[var(--text-primary)]">Teachers here, no students yet ({needStudents.length})</h2>
        {needStudents.length === 0 ? <div className="card text-sm text-[var(--text-secondary)]">None right now.</div>
          : needStudents.map(c => <Row key={c.country + c.city} r={c} note={studentNote(c)} />)}
      </section>
    </div>
  );
}
