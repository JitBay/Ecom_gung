/**
 * US Business-Day & Federal Holiday Delivery Calculator (4–6 business days, including processing)
 */

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addObservedFixedHoliday(set, year, monthIndex, day) {
  const dt = new Date(year, monthIndex, day);
  const dow = dt.getDay();
  if (dow === 6) {
    // Saturday -> observed Friday
    set.add(toDateKey(new Date(year, monthIndex, day - 1)));
  } else if (dow === 0) {
    // Sunday -> observed Monday
    set.add(toDateKey(new Date(year, monthIndex, day + 1)));
  } else {
    set.add(toDateKey(dt));
  }
}

function nthWeekdayOfMonth(year, monthIndex, weekday, nth) {
  const first = new Date(year, monthIndex, 1);
  const offset = (weekday - first.getDay() + 7) % 7;
  const day = 1 + offset + (nth - 1) * 7;
  return toDateKey(new Date(year, monthIndex, day));
}

function lastWeekdayOfMonth(year, monthIndex, weekday) {
  const last = new Date(year, monthIndex + 1, 0);
  const offset = (last.getDay() - weekday + 7) % 7;
  return toDateKey(new Date(year, monthIndex, last.getDate() - offset));
}

const holidayCache = new Map();

export function getUsFederalHolidays(year) {
  if (holidayCache.has(year)) return holidayCache.get(year);
  const set = new Set();

  // Fixed-date US federal holidays (with observed Mon/Fri)
  addObservedFixedHoliday(set, year, 0, 1);   // New Year's Day
  addObservedFixedHoliday(set, year, 5, 19);  // Juneteenth
  addObservedFixedHoliday(set, year, 6, 4);   // Independence Day
  addObservedFixedHoliday(set, year, 10, 11); // Veterans Day
  addObservedFixedHoliday(set, year, 11, 25); // Christmas Day
  // Next year's Jan 1 observed on Dec 31 if Jan 1 falls on Saturday
  addObservedFixedHoliday(set, year + 1, 0, 1);

  // Floating US federal holidays
  set.add(nthWeekdayOfMonth(year, 0, 1, 3));  // MLK Day (3rd Mon Jan)
  set.add(nthWeekdayOfMonth(year, 1, 1, 3));  // Presidents' Day (3rd Mon Feb)
  set.add(lastWeekdayOfMonth(year, 4, 1));    // Memorial Day (Last Mon May)
  set.add(nthWeekdayOfMonth(year, 8, 1, 1));  // Labor Day (1st Mon Sep)
  set.add(nthWeekdayOfMonth(year, 9, 1, 2));  // Columbus Day (2nd Mon Oct)
  set.add(nthWeekdayOfMonth(year, 10, 4, 4)); // Thanksgiving Day (4th Thu Nov)

  holidayCache.set(year, set);
  return set;
}

export function isUsBusinessDay(date) {
  const dow = date.getDay();
  if (dow === 0 || dow === 6) return false;
  const holidays = getUsFederalHolidays(date.getFullYear());
  return !holidays.has(toDateKey(date));
}

export function addUsBusinessDays(startDate, count) {
  const d = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  let added = 0;
  while (added < count) {
    d.setDate(d.getDate() + 1);
    if (isUsBusinessDay(d)) {
      added += 1;
    }
  }
  return d;
}

/**
 * Returns formatted estimated delivery window: today + 4 to + 6 US business days.
 * Example for Sunday Dec 13, 2026: "Thu, Dec 17 – Mon, Dec 21"
 */
export function getEstimatedDeliveryRange(lang = 'en', baseDate = new Date()) {
  const start = addUsBusinessDays(baseDate, 4);
  const end = addUsBusinessDays(baseDate, 6);
  const locale = lang === 'fr' ? 'fr-FR' : 'en-US';
  const fmt = { weekday: 'short', month: 'short', day: 'numeric' };
  return `${start.toLocaleDateString(locale, fmt)} – ${end.toLocaleDateString(locale, fmt)}`;
}
