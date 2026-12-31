// Short forms accepted by the Quick Entry form.

const HOME_STATE = 'CG';
const HOME_RTO = 'CG05'; // Dhamtari

const pad = (n, len = 2) => String(n).padStart(len, '0');

// AB1234 -> CG05AB1234, 4AB12 -> CG04AB0012, CG05AB1234 stays as it is
export function expandRegistration(input) {
  const s = input.toUpperCase().replace(/[^A-Z0-9]/g, '');
  let m = s.match(/^([A-Z]{1,3})(\d{1,4})$/);
  if (m) return `${HOME_RTO}${m[1]}${pad(m[2], 4)}`;
  m = s.match(/^(\d{1,2})([A-Z]{1,3})(\d{1,4})$/);
  if (m) return `${HOME_STATE}${pad(m[1])}${m[2]}${pad(m[3], 4)}`;
  m = s.match(/^([A-Z]{2})(\d{1,2})([A-Z]{1,3})(\d{1,4})$/);
  if (m) return `${m[1]}${pad(m[2])}${m[3]}${pad(m[4], 4)}`;
  return s;
}

// Returns DD-MM-YYYY, '' for blank input, or null when the text is not a valid date.
// 150327 / 15032027 / 15-3-27 are dates; 1y and 6m count from today and end a day earlier.
export function expandDate(input, today = new Date()) {
  const s = input.trim().toLowerCase();
  if (!s) return '';

  let m = s.match(/^(\d{1,2})\s*([ym])$/);
  if (m) {
    const months = Number(m[1]) * (m[2] === 'y' ? 12 : 1);
    if (!months) return null;
    const first = new Date(today.getFullYear(), today.getMonth() + months, 1);
    const lastDay = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const end = new Date(first.getFullYear(), first.getMonth(), Math.min(today.getDate(), lastDay) - 1);
    return `${pad(end.getDate())}-${pad(end.getMonth() + 1)}-${end.getFullYear()}`;
  }

  m = s.match(/^(\d{2})(\d{2})(\d{4}|\d{2})$/) || s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4}|\d{2})$/);
  if (!m) return null;
  const [day, month] = [Number(m[1]), Number(m[2])];
  const year = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
  const d = new Date(year, month - 1, day);
  if (year < 1950 || d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return null;
  return `${pad(day)}-${pad(month)}-${year}`;
}

// DD-MM-YYYY <-> YYYY-MM-DD
export const flipDate = (value) => (value ? value.split('-').reverse().join('-') : '');
