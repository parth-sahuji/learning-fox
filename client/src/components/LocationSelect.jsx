import { useState, useEffect } from 'react';

// Country > State > City dropdowns. Values are plain names.
// any=true: filter mode ("All" options, nothing required).
export default function LocationSelect({ value, onChange, any = false }) {
  const [lib, setLib] = useState(null);
  // ponytail: whole dataset lazy-loads as its own chunk (~2MB gzip) only on pages that mount this.
  useEffect(() => { import('country-state-city').then(setLib); }, []);
  if (!lib) return <div className="shimmer rounded-xl h-11" />;

  const { Country, State, City } = lib;
  const { country = '', state = '', city = '' } = value;
  const c = Country.getAllCountries().find(x => x.name === country);
  const states = c ? State.getStatesOfCountry(c.isoCode) : [];
  const s = states.find(x => x.name === state);
  // some tiny countries have no states: list their cities directly
  const cities = !c ? [] : states.length ? (s ? City.getCitiesOfState(c.isoCode, s.isoCode) : []) : City.getCitiesOfCountry(c.isoCode) || [];

  const sel = (label, val, opts, set, disabled, req) => (
    <select className="input" value={val} disabled={disabled} required={req && !any} onChange={e => set(e.target.value)}>
      <option value="">{any ? `All ${label}s` : `Select ${label}`}</option>
      {opts.map((o, i) => <option key={i} value={o.name}>{o.name}</option>)}
    </select>
  );

  // no city data for this country/state (e.g. Aland Islands): fall back to typing the city
  const typeCity = c && (!states.length || s) && !cities.length;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      {sel('country', country, Country.getAllCountries(), v => onChange({ country: v, state: '', city: '' }), false, true)}
      {sel('state', state, states, v => onChange({ country, state: v, city: '' }), !c || !states.length, states.length > 0)}
      {typeCity
        ? <input className="input" placeholder="City" value={city} required={!any} maxLength={100} onChange={e => onChange({ country, state, city: e.target.value })} />
        : sel('city', city, cities, v => onChange({ country, state, city: v }), !c || (states.length > 0 && !s), true)}
    </div>
  );
}
