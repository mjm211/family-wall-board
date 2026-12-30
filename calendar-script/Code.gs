/*
  Family Wall Board: calendar link.

  This small Google Apps Script is the go-between for the wall board. It
  reads the family calendar and hands the board the next week of events as
  JSON. It runs in your own Google account.

  It can read:
    - iPhone (iCloud) calendars, through each calendar's share link
    - Google calendars in the same Google account, if you want those too

  Setup steps are in the README, under "Connect the calendar".
*/

// iPhone (iCloud) calendars. For each one: in the iPhone Calendar app, tap
// Calendars, tap the (i) next to the calendar, turn on Public Calendar, tap
// Share Link, then Copy. Paste each link here in quotes, separated by commas:
//   const ICLOUD_LINKS = ['webcal://p12-caldav.icloud.com/published/2/...'];
const ICLOUD_LINKS = [];

// Google calendars, by name, for example ['Family']. Use ['*'] for every
// calendar ticked in Google Calendar. Leave empty to skip Google Calendar.
const GOOGLE_CALENDAR_NAMES = [];

// How many days to send, starting today.
const DAYS_AHEAD = 8;

function doGet() {
  const tz = Session.getScriptTimeZone();
  const start = startOfToday(tz);
  const end = new Date(start.getTime() + DAYS_AHEAD * 86400000);
  const events = [];
  const calendars = [];
  const problems = [];

  ICLOUD_LINKS.forEach((link, i) => {
    try {
      const url = String(link).trim().replace(/^webcal:\/\//i, 'https://');
      const text = UrlFetchApp.fetch(url, { followRedirects: true }).getContentText();
      const feed = icsEvents(text, start, end, tz);
      calendars.push(feed.name || 'iPhone calendar ' + (i + 1));
      feed.events.forEach((ev) => events.push({ ...ev, calendar: feed.name }));
    } catch (e) {
      problems.push('iPhone calendar ' + (i + 1) + ': ' + e.message);
    }
  });

  if (GOOGLE_CALENDAR_NAMES.length) {
    const cals = GOOGLE_CALENDAR_NAMES[0] === '*'
      ? CalendarApp.getAllCalendars().filter((cal) => cal.isSelected())
      : GOOGLE_CALENDAR_NAMES.flatMap((name) => CalendarApp.getCalendarsByName(name));
    cals.forEach((cal) => {
      calendars.push(cal.getName());
      cal.getEvents(start, end).forEach((ev) => {
        const allDay = ev.isAllDayEvent();
        events.push({
          id: ev.getId() + '@' + ev.getStartTime().getTime(),
          title: ev.getTitle(),
          calendar: cal.getName(),
          allDay: allDay,
          // All-day events use plain dates (the end date is the day after the
          // last day). Timed events use exact times.
          start: allDay ? dayString(ev.getAllDayStartDate(), tz) : ev.getStartTime().toISOString(),
          end: allDay ? dayString(ev.getAllDayEndDate(), tz) : ev.getEndTime().toISOString(),
          location: ev.getLocation() || '',
          repeats: ev.isRecurringEvent()
        });
      });
    });
  }

  const body = { updated: new Date().toISOString(), timeZone: tz, calendars, problems, events };
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- dates and time zones ---------- */

// Wall-clock parts of a moment in a time zone.
function partsIn(date, tz) {
  const s = Utilities.formatDate(date, tz, "yyyy-MM-dd'T'HH:mm:ss");
  const n = s.match(/\d+/g).map(Number);
  return { y: n[0], mo: n[1], d: n[2], h: n[3], mi: n[4], s: n[5] };
}

// The moment when the clock in a time zone shows these parts.
function zoned(p, tz) {
  const wall = Date.UTC(p.y, p.mo - 1, p.d, p.h || 0, p.mi || 0, p.s || 0);
  let t = wall;
  for (let i = 0; i < 3; i++) {
    const q = partsIn(new Date(t), tz);
    const diff = wall - Date.UTC(q.y, q.mo - 1, q.d, q.h, q.mi, q.s);
    if (!diff) break;
    t += diff;
  }
  return new Date(t);
}

function startOfToday(tz) {
  const p = partsIn(new Date(), tz);
  return zoned({ y: p.y, mo: p.mo, d: p.d }, tz);
}

const pad2 = (n) => String(n).padStart(2, '0');
const ymd = (p) => p.y + '-' + pad2(p.mo) + '-' + pad2(p.d);
function dayString(date, tz) { return ymd(partsIn(date, tz)); }

// Plain calendar dates, counted as whole days since 1970 (no time zone).
const dayNum = (p) => Math.round(Date.UTC(p.y, p.mo - 1, p.d) / 86400000);
function fromDayNum(n) {
  const x = new Date(n * 86400000);
  return { y: x.getUTCFullYear(), mo: x.getUTCMonth() + 1, d: x.getUTCDate() };
}
const weekday = (n) => (n + 4) % 7; // 0 = Sunday; day 0 was a Thursday
const daysInMonth = (y, mo) => new Date(Date.UTC(y, mo, 0)).getUTCDate();

function validZone(tz) {
  if (!tz) return false;
  try { Utilities.formatDate(new Date(), tz, 'yyyy'); return /\//.test(tz) || tz === 'UTC'; } catch (e) { return false; }
}

// One ICS date or date-time value.
function icsTime(prop, defaultTz) {
  const v = prop.value.trim();
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z?))?$/);
  if (!m) throw new Error('Unreadable date ' + v);
  const p = { y: +m[1], mo: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0) };
  if (!m[4] || prop.params.VALUE === 'DATE') return { allDay: true, p };
  const tz = m[7] ? 'UTC' : validZone(prop.params.TZID) ? prop.params.TZID : defaultTz;
  return { allDay: false, p, tz, date: zoned(p, tz) };
}

function durationMs(v) {
  const m = String(v || '').match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return 0;
  const ms = (((+(m[2] || 0) * 7 + +(m[3] || 0)) * 24 + +(m[4] || 0)) * 60 + +(m[5] || 0)) * 60000 + +(m[6] || 0) * 1000;
  return m[1] === '-' ? -ms : ms;
}

/* ---------- reading an ICS feed ---------- */

function icsProps(block) {
  const props = {};
  block.forEach((line) => {
    const colon = line.search(/:(?=(?:[^"]*"[^"]*")*[^"]*$)/);
    if (colon < 0) return;
    const head = line.slice(0, colon).split(';');
    const name = head[0].toUpperCase();
    const params = {};
    head.slice(1).forEach((kv) => {
      const eq = kv.indexOf('=');
      if (eq > 0) params[kv.slice(0, eq).toUpperCase()] = kv.slice(eq + 1).replace(/^"|"$/g, '');
    });
    (props[name] = props[name] || []).push({ params, value: line.slice(colon + 1) });
  });
  return props;
}

const icsText = (s) => String(s || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();

function icsEvents(text, windowStart, windowEnd, tz) {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n');
  let name = '';
  const blocks = [];
  let cur = null;
  let depth = 0;
  lines.forEach((line) => {
    if (/^BEGIN:VEVENT$/i.test(line)) { cur = []; depth = 0; return; }
    if (/^END:VEVENT$/i.test(line)) { if (cur) blocks.push(cur); cur = null; return; }
    if (cur) {
      if (/^BEGIN:/i.test(line)) depth++;
      else if (/^END:/i.test(line)) depth--;
      else if (depth === 0) cur.push(line);
      return;
    }
    if (/^X-WR-CALNAME:/i.test(line)) name = icsText(line.slice(line.indexOf(':') + 1));
  });

  const masters = [];
  const overrides = {}; // uid -> { startKey: true }
  const singles = [];
  blocks.forEach((b) => {
    const p = icsProps(b);
    const one = (k) => (p[k] ? p[k][0] : null);
    if (!one('DTSTART')) return;
    const ev = {
      uid: one('UID') ? one('UID').value : Math.random().toString(36).slice(2),
      title: icsText(one('SUMMARY') && one('SUMMARY').value),
      location: icsText(one('LOCATION') && one('LOCATION').value),
      cancelled: /CANCELLED/i.test(one('STATUS') ? one('STATUS').value : ''),
      start: icsTime(one('DTSTART'), tz),
      end: one('DTEND') ? icsTime(one('DTEND'), tz) : null,
      duration: one('DURATION') ? durationMs(one('DURATION').value) : null,
      rrule: one('RRULE') ? one('RRULE').value : '',
      exdates: (p.EXDATE || []).flatMap((x) => x.value.split(',').map((v) => icsTime({ params: x.params, value: v }, tz))),
      recurrenceId: one('RECURRENCE-ID') ? icsTime(one('RECURRENCE-ID'), tz) : null
    };
    // Part of a repeating series (the board lets a one-off event beat it).
    ev.repeats = !!(ev.rrule || ev.recurrenceId);
    if (ev.recurrenceId) {
      (overrides[ev.uid] = overrides[ev.uid] || {})[occKey(ev.recurrenceId)] = true;
      singles.push(ev);
    } else if (ev.rrule) masters.push(ev);
    else singles.push(ev);
  });

  const out = [];
  const add = (ev, start) => {
    if (ev.cancelled) return;
    const o = occurrence(ev, start, tz);
    if (o.endMs > windowStart.getTime() && o.startMs < windowEnd.getTime()) {
      out.push({ id: ev.uid + '@' + o.startMs, title: ev.title, allDay: o.allDay, start: o.start, end: o.end, location: ev.location, repeats: ev.repeats });
    }
  };
  singles.forEach((ev) => add(ev, ev.start));
  masters.forEach((ev) => {
    const skip = overrides[ev.uid] || {};
    ev.exdates.forEach((x) => { skip[occKey(x)] = true; });
    expand(ev, windowStart, windowEnd, tz).forEach((start) => { if (!skip[occKey(start)]) add(ev, start); });
  });
  return { name, events: out };
}

// A key that matches an occurrence to its EXDATE or RECURRENCE-ID.
function occKey(t) { return t.allDay ? ymd(t.p) : String(t.date.getTime()); }

// Start and end of one occurrence, in the board's format.
function occurrence(ev, start, tz) {
  if (start.allDay) {
    let days = 1;
    if (ev.end && ev.end.allDay) days = Math.max(1, dayNum(ev.end.p) - dayNum(ev.start.p));
    else if (ev.duration) days = Math.max(1, Math.round(ev.duration / 86400000));
    const s = dayNum(start.p);
    return {
      allDay: true, start: ymd(start.p), end: ymd(fromDayNum(s + days)),
      startMs: zoned(start.p, tz).getTime(), endMs: zoned(fromDayNum(s + days), tz).getTime()
    };
  }
  let len = 0;
  if (ev.end && !ev.end.allDay) len = ev.end.date - ev.start.date;
  else if (ev.duration != null) len = ev.duration;
  const s = start.date.getTime();
  return { allDay: false, start: new Date(s).toISOString(), end: new Date(s + len).toISOString(), startMs: s, endMs: s + len };
}

/* ---------- repeating events ---------- */

const DAY_CODES = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };

// Start times of a repeating event that could touch the window.
function expand(ev, windowStart, windowEnd, tz) {
  const r = {};
  ev.rrule.split(';').forEach((kv) => { const [k, v] = kv.split('='); if (k) r[k.toUpperCase()] = v || ''; });
  const freq = r.FREQ;
  if (!/^(DAILY|WEEKLY|MONTHLY|YEARLY)$/.test(freq)) return [ev.start];
  const interval = Math.max(1, +(r.INTERVAL || 1));
  const count = r.COUNT ? +r.COUNT : Infinity;
  const until = r.UNTIL ? icsTime({ params: {}, value: r.UNTIL }, ev.start.tz || tz) : null;
  const untilDay = until ? (until.allDay ? dayNum(until.p) : dayNum(partsIn(until.date, ev.start.tz || tz))) : Infinity;
  const byDay = r.BYDAY ? r.BYDAY.split(',').map((x) => {
    const m = x.match(/^([+-]?\d+)?([A-Z]{2})$/);
    return m ? { n: m[1] ? +m[1] : 0, wd: DAY_CODES[m[2]] } : null;
  }).filter(Boolean) : [];
  const byMonthDay = r.BYMONTHDAY ? r.BYMONTHDAY.split(',').map(Number) : [];
  const byMonth = r.BYMONTH ? r.BYMONTH.split(',').map(Number) : [];
  const wkst = DAY_CODES[r.WKST || 'MO'];

  const s0 = ev.start.p;
  const first = dayNum(s0);
  const firstWeek = first - ((weekday(first) - wkst + 7) % 7);
  const len = ev.start.allDay ? 0 : (ev.end && !ev.end.allDay ? ev.end.date - ev.start.date : ev.duration || 0);
  // Stop a day after the window, since times on that day can still be in it.
  const lastDay = dayNum(partsIn(windowEnd, tz)) + 1;
  const earliestMs = windowStart.getTime() - Math.max(len, 86400000) - 86400000;

  const nthOk = (p, dn, rule) => {
    if (weekday(dn) !== rule.wd) return false;
    if (!rule.n) return true;
    if (rule.n > 0) return Math.ceil(p.d / 7) === rule.n;
    return Math.ceil((daysInMonth(p.y, p.mo) - p.d + 1) / 7) === -rule.n;
  };
  const monthDayOk = (p) => byMonthDay.some((md) => (md > 0 ? p.d === md : p.d === daysInMonth(p.y, p.mo) + md + 1));

  const starts = [];
  let n = 0;
  for (let dn = first; dn <= lastDay && dn <= untilDay && n < count && dn - first < 366 * 30; dn++) {
    const p = fromDayNum(dn);
    let ok = false;
    if (freq === 'DAILY') {
      ok = (dn - first) % interval === 0 && (!byDay.length || byDay.some((b) => b.wd === weekday(dn)));
    } else if (freq === 'WEEKLY') {
      const weekOk = Math.floor((dn - firstWeek) / 7) % interval === 0;
      ok = weekOk && (byDay.length ? byDay.some((b) => b.wd === weekday(dn)) : weekday(dn) === weekday(first));
    } else if (freq === 'MONTHLY') {
      const months = (p.y - s0.y) * 12 + (p.mo - s0.mo);
      ok = months % interval === 0 && (
        byDay.length ? byDay.some((b) => nthOk(p, dn, b)) && (!byMonthDay.length || monthDayOk(p))
          : byMonthDay.length ? monthDayOk(p) : p.d === s0.d);
    } else if (freq === 'YEARLY') {
      const yearOk = (p.y - s0.y) % interval === 0;
      const monthOk = byMonth.length ? byMonth.includes(p.mo) : p.mo === s0.mo;
      ok = yearOk && monthOk && (
        byDay.length ? byDay.some((b) => nthOk(p, dn, b))
          : byMonthDay.length ? monthDayOk(p) : p.d === s0.d);
    }
    if (!ok) continue;
    n++;
    const startP = { y: p.y, mo: p.mo, d: p.d, h: s0.h, mi: s0.mi, s: s0.s };
    const occ = ev.start.allDay
      ? { allDay: true, p: startP }
      : { allDay: false, p: startP, tz: ev.start.tz, date: zoned(startP, ev.start.tz) };
    if (until && !until.allDay && !occ.allDay && occ.date > until.date) break;
    if (!occ.allDay && occ.date.getTime() < earliestMs) continue;
    starts.push(occ);
  }
  return starts;
}
