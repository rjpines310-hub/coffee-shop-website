import type { Settings } from '../types';

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + (m || 0);
};

export function fmtTime(hhmm: string) {
  const [h, m] = hhmm.split(':').map(Number);
  return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'AM' : 'PM'}`;
}

export function isStoreOpen(settings: Settings, at = new Date()) {
  const day = settings.hours[at.getDay()];
  if (!day || day.closed) return false;
  const mins = at.getHours() * 60 + at.getMinutes();
  return mins >= toMinutes(day.open) && mins < toMinutes(day.close);
}

/** "Open now · until 10PM" / "Closed · opens 7AM" */
export function openStatus(settings: Settings, at = new Date()) {
  const today = settings.hours[at.getDay()];
  if (isStoreOpen(settings, at)) return { open: true, label: `Open now · until ${fmtTime(today.close)}` };
  for (let k = 0; k < 7; k++) {
    const d = new Date(at);
    d.setDate(d.getDate() + k);
    const h = settings.hours[d.getDay()];
    if (h.closed) continue;
    if (k === 0 && at.getHours() * 60 + at.getMinutes() >= toMinutes(h.open)) continue;
    return { open: false, label: `Closed · opens ${k === 0 ? '' : k === 1 ? 'tomorrow ' : `${DAY_NAMES[d.getDay()].slice(0, 3)} `}${fmtTime(h.open)}` };
  }
  return { open: false, label: 'Closed' };
}
