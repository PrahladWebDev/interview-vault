// Days are counted in the user's own time zone, so work done at 1 AM in India
// belongs to that day and not to the day before (as it did with UTC).
export const DEFAULT_TZ = 'Asia/Kolkata';
const DAY = 86400000;

export function validTz(tz) {
  if (!tz || typeof tz !== 'string' || tz.length > 60) return false;
  try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true; } catch { return false; }
}

const fmt = new Map();
function parts(date, tz) {
  if (!fmt.has(tz)) {
    fmt.set(tz, new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    }));
  }
  return Object.fromEntries(fmt.get(tz).formatToParts(date).map((p) => [p.type, p.value]));
}

// '2026-12-25' for that moment in that time zone
export function dayKey(tz, date = new Date()) {
  const p = parts(date, tz);
  return `${p.year}-${p.month}-${p.day}`;
}

export const hourIn = (tz, date = new Date()) => Number(parts(date, tz).hour);

export function addDays(key, n) {
  return new Date(Date.parse(`${key}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);

// The moment a local day begins
export function startOfDay(tz, key) {
  const guess = Date.parse(`${key}T00:00:00Z`);
  const offset = (t) => {
    const p = parts(new Date(t), tz);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - t;
  };
  const first = guess - offset(guess);
  return new Date(guess - offset(first)); // second pass: right on days when clocks change
}

// Everything before this moment is due "today"
export const endOfToday = (tz) => startOfDay(tz, addDays(dayKey(tz), 1));
