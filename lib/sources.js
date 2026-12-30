// Fetches the weather, the snow station and the resort's own status page. Every source may fail on its own.
import { POINTS, NAMES, STATIONS, dew } from './model/weather.js';

const UA = { 'User-Agent': 'Ski Radar (free, non-commercial; github.com/sarahheebe/Ski-Radar)' };
async function json(url, { ms = 9000, tries = 2 } = {}) {
  let err; for (let k = 0; k < tries; k++) { try { const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(`${r.status} from ${new URL(url).host}`); return await r.json(); } catch (e) { err = e; } }
  throw err;
}
const LL = `latitude=${NAMES.map((k) => POINTS[k][0])}&longitude=${NAMES.map((k) => POINTS[k][1])}&timezone=UTC&timeformat=unixtime&wind_speed_unit=ms`;
const HOURLY = 'temperature_2m,relative_humidity_2m,precipitation,surface_pressure,cloud_cover,shortwave_radiation,wind_speed_10m,wind_direction_10m';
const meteo = (model, vars, past) => json(`https://api.open-meteo.com/v1/forecast?${LL}&hourly=${vars}&models=${model}&past_days=${past}&forecast_days=4`, { ms: 12000 });
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

export const forecast = (past) => meteo('gfs_seamless', HOURLY, past);
export const european = (past) => meteo('ecmwf_ifs', 'precipitation,shortwave_radiation,cloud_cover,temperature_2m', past);
export const blend = (past) => meteo('ncep_nbm_conus', 'precipitation,temperature_2m,dew_point_2m,wind_speed_10m', past);
export const satellite = (past, now) => json(`https://satellite-api.open-meteo.com/v1/archive?${LL}&hourly=shortwave_radiation&models=noaa_goes19&start_date=${iso(now - past * 864e5)}&end_date=${iso(now)}`, { ms: 12000 });

/** Hourly temperature (C) and precipitation (mm) at the Thaynes Canyon snow station, 9,260 ft. */
export async function snowStation(past, now) {
  const d = await json(`https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data?stationTriplets=814:UT:SNTL&elements=TOBS,PREC,SNWD&duration=HOURLY&beginDate=${iso(now - past * 864e5)}&endDate=${iso(now + 864e5)}`, { ms: 12000 });
  const out = { temp: new Map(), precip: new Map(), depth: null };
  for (const e of d[0].data) for (const v of e.values) { if (v.value == null) continue; const t = Date.parse(v.date.replace(' ', 'T') + ':00-08:00'); if (e.stationElement.elementCode === 'TOBS') out.temp.set(t, (v.value - 32) / 1.8); else if (e.stationElement.elementCode === 'PREC') out.precip.set(t, v.value * 25.4); else out.depth = v.value; }
  return out;
}

const MOUNTAIN = Object.keys(STATIONS).filter((k) => k !== 'THAYNES');
/** Reports every five minutes or so, turned into one reading an hour: [hour (ms), temperature, dew point, wind (m/s)], each the mean of what came within 13 minutes. */
export function hourly(list) {
  const m = new Map(), mean = (v) => (v.length ? Math.round((100 * v.reduce((a, b) => a + b, 0)) / v.length) / 100 : null);
  for (const f of list) { const p = f.properties ?? f, ms = Date.parse(p.timestamp), h = Math.round(ms / 3600e3) * 3600e3; if (!(Math.abs(ms - h) <= 13 * 60e3)) continue; const o = m.get(h) ?? m.set(h, [[], [], []]).get(h), a = p.temperature?.value, r = p.relativeHumidity?.value, d = p.dewpoint?.value ?? (a != null && r != null ? dew(a, r) : null), w = p.windSpeed?.value; if (a != null && a > -45 && a < 35) o[0].push(a); if (a != null && d != null && d > -60 && d <= a + 0.5) o[1].push(d); if (w != null && w >= 0 && w < 250) o[2].push(w / 3.6); }
  return [...m].sort((a, b) => a[0] - b[0]).map(([h, o]) => [h, ...o.map(mean)]).filter((x) => x[1] != null);
}
/** What Deer Valley's weather stations and the two beside the road have measured since `since(id)`, from the National Weather Service. */
export async function mountain(since, now) {
  const got = await Promise.allSettled(MOUNTAIN.map(async (id) => { const a = Math.max(now - 3 * 864e5, since(id)), parts = []; for (let e = now; e > a; e -= 864e5) parts.push([Math.max(a, e - 864e5), e]); return (await Promise.all(parts.map(([s, e]) => json(`https://api.weather.gov/stations/${id}/observations?start=${new Date(s).toISOString().slice(0, 19)}Z&end=${new Date(e).toISOString().slice(0, 19)}Z&limit=500`, { ms: 9000 })))).flatMap((d) => d.features ?? []); })), out = {};
  got.forEach((r, i) => { if (r.status === 'fulfilled') out[MOUNTAIN[i]] = hourly(r.value); }); if (!Object.keys(out).length) throw new Error('no station answered'); return out;
}

const key = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const yes = (v) => /^(yes|true|1)$/i.test(String(v ?? ''));
const n = (v) => { const x = parseFloat(v); return Number.isFinite(x) ? x : null; };
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const minutes = (s) => { const m = /^\s*(\d{1,2})(?::(\d{2}))?\s*([ap])/i.exec(String(s ?? '')); return m ? ((+m[1] % 12) + (/p/i.test(m[3]) ? 12 : 0)) * 60 + +(m[2] ?? 0) : null; };
/** Opening and closing times in minutes after midnight, Sunday first; one pair when every day is the same. */
export function hoursOf(h) { if (!h) return null; const w = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d) => { const a = minutes(h[d]?.Open), b = minutes(h[d]?.Close); return a != null && b != null && b > a ? [a, b] : null; }); return w.every((x) => !x) ? null : w.every((x) => String(x) === String(w[0])) ? [w[0]] : w; }
/** What the resort says is open, groomed and running right now. */
export async function resort() {
  const d = await json('https://mtnpowder.com/feed?resortId=49', { ms: 12000 }), out = { runs: {}, lifts: {}, wx: {}, snow: {}, at: null };
  for (const a of list(d.MountainAreas ?? d.GroomingAreas)) {
    for (const t of list(a.Trails)) {
      const s = String(t.StatusEnglish ?? t.Status ?? '').toLowerCase().replace(/_/g, ' '), g = String(t.Grooming ?? t.GroomingStatus ?? '');
      out.runs[key(t.Name)] = { s: /open|groomer|sched|expect/.test(s) ? (/lower/.test(s) ? 2 : /upper/.test(s) ? 3 : 1) : /hold|delay|pending/.test(s) ? 4 : 0, g: /first/i.test(g) ? 1 : /second|yes/i.test(g) ? 2 : 0, m: yes(t.SnowMaking) ? 1 : 0, c: /choice/.test(s) ? 1 : 0 };   /* c: the groomers' own pick of the day */
    }
    for (const l of list(a.Lifts)) { const s = String(l.StatusEnglish ?? l.Status ?? '').toLowerCase().replace(/_/g, ' '); out.lifts[key(l.Name)] = { n: l.Name, s: /open|running/.test(s) ? 1 : /sched|expect/.test(s) ? 2 : /hold|delay|mechanical|wind/.test(s) ? 4 : 0, h: hoursOf(l.Hours) }; }
  }
  const c = d.CurrentConditions ?? {}, place = (x) => (x ? { t: n(x.TemperatureF), w: n(x.WindStrengthMph), g: n(x.WindGustsMph), d: x.WindDirection ?? null } : null);
  out.wx = { base: place(c.Base), mid: place(c.MidMountain), summit: place(c.Summit) };
  const s = d.SnowReport ?? {}, b = s.BaseArea ?? {}, m = s.MidMountainArea ?? {}, u = s.SummitArea ?? {}, first = (k) => n(m[k]) ?? n(b[k]) ?? n(u[k]);
  out.snow = { h24: first('Last24HoursIn'), h48: first('Last48HoursIn'), d7: first('Last7DaysIn'), base: first('BaseIn'), season: n(s.SeasonTotalIn), words: s.PrimaryConditions ?? m.PrimaryConditions ?? null };
  out.at = d.LastUpdate ?? s.LastUpdate ?? null;
  return out;
}
export { key };
