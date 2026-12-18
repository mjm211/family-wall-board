/* Family Wall Board prototype. Plain JavaScript, no build step. */
(() => {
  'use strict';

  const D = window.BOARD_DATA;
  // A kid's character: one of the drawings in characters.js, or else the text itself (an emoji).
  const charHTML = (k) => (window.BOARD_CHARACTERS || {})[k.character] || esc(k.character);
  const T = D.settings.times;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const DAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  const MODES = {
    planner: { icon: '🗓️', label: 'Planner', hello: 'Our week', bg: '#1f3a6e' },
    morning: { icon: '☀️', label: 'Morning', hello: 'Good morning!', bg: '#f29f1c' },
    menu: { icon: '🍽️', label: 'Menu', hello: 'Dinner time!', bg: '#8a3324' },
    bedtime: { icon: '🌙', label: 'Bedtime', hello: 'Time for bed', bg: '#3b3a7a' },
    sleep: { icon: '💤', label: 'Sleep', hello: 'Good night', bg: '#05060a' }
  };

  const MOM = {
    home: { icon: '🏠', text: 'Mom is home' },
    work: { icon: '💼', text: 'Mom is at work' },
    sleep: { icon: '😴', text: 'Mom is sleeping' }
  };

  const NOTE_SCREENS = [
    ['planner', 'Planner'], ['morning', 'Kid morning'], ['menu', 'Menu and dinner vote'],
    ['bedtime', 'Kid bedtime'], ['other', 'Anything else']
  ];

  /* ---------- small helpers ---------- */

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  // Saved taps live in this browser only. Falls back to memory if storage is blocked.
  const mem = {};
  const store = {
    get(key, fallback) {
      if (key in mem) return mem[key];
      try {
        const raw = localStorage.getItem('fwb:' + key);
        return raw == null ? fallback : JSON.parse(raw);
      } catch (e) { return fallback; }
    },
    set(key, value) {
      mem[key] = value;
      try { localStorage.setItem('fwb:' + key, JSON.stringify(value)); } catch (e) { /* memory only */ }
    }
  };

  // The preview bar can pretend it is another time of day.
  let simOffset = 0;
  const now = () => new Date(Date.now() + simOffset);
  function pretendTime(hhmm) {
    if (!hhmm) { simOffset = 0; return; }
    const [h, m] = hhmm.split(':').map(Number);
    const t = new Date();
    t.setHours(h, m, 0, 0);
    simOffset = t.getTime() - Date.now();
  }

  const mins = (d) => d.getHours() * 60 + d.getMinutes();
  const toMin = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  // One-off changes for a single date (D.dates["YYYY-MM-DD"]) win over the weekly plan.
  const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  // A "Dinner" event on the calendar wins over both, for that day only.
  const dayData = (d) => {
    const day = Object.assign({}, D.week[d.getDay()] || {}, (D.dates || {})[dateKey(d)] || {});
    const dish = calDinnerOn(d);
    if (dish) day.dinner = { dish };
    return day;
  };
  const longDate = (d) => `${MONTHS[d.getMonth()]} ${d.getDate()}`;

  function clockHTML(d) {
    const h = d.getHours();
    return `${h % 12 || 12}:${pad(d.getMinutes())}<small>${h < 12 ? 'am' : 'pm'}</small>`;
  }

  /* ---------- calendar ---------- */

  // The calendar link is kept on the device, never in this public code.
  const calUrl = () => store.get('calendarUrl', '');
  let cal = store.get('calendarCache', null); // { events, fetchedAt, ... }
  let calError = '';
  let calBusy = false;

  async function refreshCalendar() {
    const url = calUrl();
    if (!url || calBusy) return;
    calBusy = true;
    try {
      const res = await fetch(url, { cache: 'no-store', redirect: 'follow' });
      if (!res.ok) throw new Error('The calendar link answered with error ' + res.status + '.');
      let body;
      try { body = await res.json(); } catch (e) {
        throw new Error('The link answered, but not with calendar data. Check the script is deployed with access set to "Anyone".');
      }
      if (!body || !Array.isArray(body.events)) throw new Error('The link answered, but not with calendar data.');
      cal = { ...body, fetchedAt: Date.now() };
      store.set('calendarCache', cal);
      calError = '';
    } catch (e) {
      calError = e instanceof TypeError
        ? 'Could not reach the calendar link. Check the tablet is online and the link is right.'
        : (e.message || String(e));
    } finally {
      calBusy = false;
    }
    renderAll();
    updateSetupStatus();
  }

  const timeLabel = (d) => {
    const h = d.getHours();
    return `${h % 12 || 12}${d.getMinutes() ? ':' + pad(d.getMinutes()) : ''}${h < 12 ? 'a' : 'p'}`;
  };
  const shiftWord = () => (D.settings.momShiftWord || '').trim().toLowerCase();
  const isShift = (e) => !e.allDay && !!shiftWord() && String(e.title || '').toLowerCase().includes(shiftWord());

  // Dinners from the calendar: an event titled "Dinner: Pasta with pesto"
  // (or "Dinner - …", "Dinner is …", "Dinner pasta…" as Alexa types it), or
  // any event in a calendar named "Dinner". Returns the dish, or ''.
  const dinnerWord = () => (D.settings.dinnerWord || '').trim().toLowerCase();
  function dinnerDish(e) {
    const word = dinnerWord();
    if (!word) return '';
    const title = String(e.title || '').trim();
    const inDinnerCal = String(e.calendar || '').trim().toLowerCase() === word;
    const rest = title.toLowerCase().startsWith(word) ? title.slice(word.length) : null;
    // "Dinnerware" is not a dinner.
    if (rest !== null && rest && /^[\s:\-–—]/.test(rest)) {
      const dish = rest.replace(/^[\s:\-–—]+(?:is\s+|will be\s+)?/i, '').trim();
      if (dish) return dish;
    }
    return inDinnerCal ? title : '';
  }
  const isDinner = (e) => !!dinnerDish(e);

  // Tonight's dish from the calendar. A timed event counts on the day it
  // starts. A one-off event beats a repeating one, so "Dinner: Pesto" added
  // on Friday replaces a weekly "Dinner: Soup". Two one-offs show as "A or B".
  function calDinnerOn(date) {
    const all = calEventsOn(date).filter((e) => isDinner(e) && (e.allDay || e.s >= e.dayStart));
    if (!all.length) return '';
    const once = all.filter((e) => !e.repeats);
    const pick = once.length ? once : all;
    return [...new Set(pick.map(dinnerDish))].join(' or ');
  }

  // Calendar events that touch this date, all-day ones first.
  function calEventsOn(date) {
    if (!cal) return [];
    const key = dayKey(date);
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const dayEnd = addDays(dayStart, 1);
    return cal.events
      .filter((e) => (e.allDay
        ? e.start <= key && key < e.end
        : new Date(e.start) < dayEnd && new Date(e.end) > dayStart))
      .map((e) => ({ ...e, s: new Date(e.start), e: new Date(e.end), dayStart }))
      .sort((a, b) => (b.allDay - a.allDay) || (a.allDay ? 0 : a.s - b.s));
  }

  function eventsFor(date) {
    return calEventsOn(date).filter((e) => !isShift(e) && !isDinner(e)).map((e) => ({
      allDay: !!e.allDay,
      time: e.allDay ? '' : e.s >= e.dayStart ? timeLabel(e.s) : 'til ' + timeLabel(e.e),
      what: e.title || '(no title)'
    }));
  }

  // Mom's status: typed in data.js wins, otherwise read from shift events.
  function momFor(date) {
    const typed = dayData(date).mom;
    if (typed && typed.status) return typed;
    const shifts = calEventsOn(date).filter(isShift);
    const starts = shifts.find((e) => e.s >= e.dayStart);
    if (starts) return { status: 'work', shift: `${timeLabel(starts.s)}-${timeLabel(starts.e)}` };
    if (shifts.length) return { status: 'sleep' }; // a night shift that ends this morning
    return null;
  }

  function syncNoteHTML() {
    if (!calUrl()) return '<span class="sync-note warn" data-action="setup">Calendar not connected · tap to set up</span>';
    if (calError || !cal) return '<span class="sync-note warn" data-action="setup">⚠️ Calendar not updating</span>';
    if (Date.now() - cal.fetchedAt > 60 * 60 * 1000) {
      return `<span class="sync-note warn" data-action="setup">⚠️ Calendar last updated ${timeLabel(new Date(cal.fetchedAt))}</span>`;
    }
    return '';
  }

  /* ---------- which screen, by the clock ---------- */

  function autoMode(d) {
    const t = mins(d);
    if (t >= toMin(T.sleepStart) || t < toMin(T.sleepEnd)) return 'sleep';
    if (t >= toMin(T.morningStart) && t < toMin(T.morningEnd)) return 'morning';
    // No dinner typed in yet: stay on the planner instead of an empty menu.
    if (t >= toMin(T.menuStart) && t < toMin(T.bedtimeStart)) return dinnerLabel(d).text ? 'menu' : 'planner';
    if (t >= toMin(T.bedtimeStart) && t < toMin(T.bedtimeEnd)) return 'bedtime';
    return 'planner';
  }
  const isEvening = (d) => mins(d) >= toMin(T.eveningStart) || mins(d) < toMin(T.sleepEnd);

  let manualMode = null; // null means follow the clock
  let mode = null;
  let overlay = null;    // { type, offset }
  let kidFoodAway = null;
  let curtainTimers = [];

  /* ---------- sound ---------- */

  let audio;
  function tone(freq, start, dur, type = 'triangle', vol = 0.14) {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const t = audio.currentTime + start;
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    } catch (e) { /* no sound available */ }
  }
  const sfx = {
    done() { tone(660, 0, 0.15); tone(990, 0.1, 0.28); },
    undo() { tone(300, 0, 0.2, 'sine', 0.1); },
    pick() { tone(784, 0, 0.22); },
    kidDone() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.32)); },
    party() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.13, 0.36, 'square', 0.06)); }
  };

  function confetti() {
    const box = $('#confetti');
    const colors = ['#2b7de9', '#ee7a1f', '#d64545', '#1f8a8a', '#f2c230', '#7fb38a'];
    let html = '';
    for (let i = 0; i < 90; i++) {
      const style = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};` +
        `animation-delay:${(Math.random() * 0.9).toFixed(2)}s;animation-duration:${(2.4 + Math.random() * 1.8).toFixed(2)}s;` +
        `transform:rotate(${Math.floor(Math.random() * 360)}deg)`;
      html += `<i style="${style}"></i>`;
    }
    box.innerHTML = html;
    setTimeout(() => { box.innerHTML = ''; }, 5200);
  }

  /* ---------- dinner and votes ---------- */

  const votesFor = (date) => store.get('vote:' + dayKey(date), {});

  // Returns the winning option number, 'tie', or null while a vote is still open.
  function voteResult(date) {
    const votes = votesFor(date);
    const picks = D.kids.map((k) => votes[k.id]);
    if (picks.some((p) => p == null)) return null;
    return picks.every((p) => p === picks[0]) ? picks[0] : 'tie';
  }

  function dinnerLabel(date) {
    const dinner = dayData(date).dinner;
    if (!dinner) return { text: '', vote: false };
    if (!dinner.vote) return { text: dinner.dish || '', note: dinner.note, vote: false };
    const res = voteResult(date);
    if (typeof res === 'number') return { text: dinner.vote[res].name, note: 'the kids voted', vote: false };
    return { text: dinner.vote.map((o) => o.name).join(' or '), vote: true };
  }

  /* ---------- planner ---------- */

  function buildPlannerShell() {
    $('#screen-planner').innerHTML = `
      <header class="topbar">
        <div class="brand"><h1>Our Week</h1><span>Organized &amp; Connected</span></div>
        <div class="countdown" id="p-countdown"></div>
        <div id="p-sync"></div>
        <div class="clock" data-clock></div>
      </header>
      <div class="planner-grid">
        <article class="today" id="p-today"></article>
        <div class="week" id="p-week"></div>
        <aside class="rail">
          <h2>🍽️ Dinner this week</h2>
          <ol class="dinners" id="p-dinners"></ol>
          <figure class="photo" id="p-photo"></figure>
          <button class="groc-btn" data-action="groceries">
            <span class="groc-icon">🛒</span><span>Groceries</span><span class="groc-count" id="p-groc-count"></span>
          </button>
        </aside>
      </div>`;

    const photo = $('#p-photo');
    photo.innerHTML = D.photos.map((src, i) => `<img src="${esc(src)}" alt="" class="${i === 0 ? 'on' : ''}">`).join('');
    let shown = 0;
    setInterval(() => {
      const imgs = $$('img', photo);
      if (imgs.length < 2) return;
      imgs[shown].classList.remove('on');
      shown = (shown + 1) % imgs.length;
      imgs[shown].classList.add('on');
    }, D.settings.photoSeconds * 1000);
  }

  function countdownHTML(d) {
    const today = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const next = D.countdowns
      .map((c) => ({ ...c, when: new Date(c.date + 'T00:00:00') }))
      .filter((c) => c.when >= today)
      .sort((a, b) => a.when - b.when)[0];
    if (!next) return '';
    const sleeps = Math.round((next.when - today) / 86400000);
    if (sleeps === 0) return `<span class="cd-pic">${next.pic}</span><b>Today is ${esc(next.name)}!</b>`;
    return `<span class="cd-pic">${next.pic}</span><b>${sleeps}</b> ${sleeps === 1 ? 'sleep' : 'sleeps'} until ${esc(next.name)}`;
  }

  function eventsHTML(events, emptyText) {
    if (!events.length) return `<p class="quiet">${emptyText}</p>`;
    // All-day events become coloured tags; timed ones keep their time.
    return `<ul class="events">${events.map((e) => (e.allDay
      ? `<li class="allday"><span>${esc(e.what)}</span></li>`
      : `<li><time>${esc(e.time)}</time><span>${esc(e.what)}</span></li>`)).join('')}</ul>`;
  }

  function groceryCount() {
    const checked = store.get('groceries', {});
    return D.groceries.reduce((n, g) => n + g.items.filter((item) => !checked[item]).length, 0);
  }

  function renderPlanner() {
    const d = now();
    const today = dayData(d);
    const momInfo = momFor(d);
    const mom = momInfo && MOM[momInfo.status];
    const away = mins(d) >= toMin(T.kidFoodAway);
    if (kidFoodAway === null) kidFoodAway = away;
    const tonight = dinnerLabel(d);

    $('#p-countdown').innerHTML = countdownHTML(d);
    $('#p-sync').innerHTML = syncNoteHTML();

    $('#p-today').className = 'today dow-' + d.getDay();
    $('#p-today').innerHTML = `
      <header class="today-head">
        <div class="eyebrow">Today</div>
        <h2>${DAYS[d.getDay()]}</h2>
        <div class="date">${longDate(d)}</div>
      </header>
      ${mom ? `<div class="mom-pill mom-${momInfo.status}">
        <span class="mom-icon">${mom.icon}</span>
        <span><b>${mom.text}</b>${momInfo.shift ? `<em>${esc(momInfo.shift)}</em>` : ''}</span>
      </div>` : ''}
      ${today.star ? `<div class="star"><span>★</span>${esc(today.star)}</div>` : ''}
      ${today.breakfast || today.lunch ? `<section class="kidfood ${kidFoodAway ? 'away' : ''}" id="p-kidfood"><div class="kidfood-in">
        <h3><i class="dot red"></i>Kids' breakfast &amp; lunch</h3>
        ${today.breakfast ? `<p><b>Breakfast</b>${esc(today.breakfast)}</p>` : ''}
        ${today.lunch ? `<p><b>Lunch</b>${esc(today.lunch)}</p>` : ''}
      </div></section>` : ''}
      <section class="block grow">
        <h3>Today's plan</h3>
        ${eventsHTML(eventsFor(d), calUrl() ? 'Nothing on the calendar.' : 'Calendar not connected yet.')}
      </section>
      ${tonight.text ? `<section class="block tonight">
        <h3>🍽️ Dinner tonight</h3>
        <p>${esc(tonight.text)}${tonight.vote ? ' <button class="chip-btn" data-action="vote" data-offset="0">Vote</button>' : ''}</p>
      </section>` : ''}`;

    // Render with the old state first, then flip it, so the box visibly slides.
    if (away !== kidFoodAway) {
      kidFoodAway = away;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const box = $('#p-kidfood');
        if (box) box.classList.toggle('away', away);
      }));
    }

    let cards = '';
    let dinners = '';
    for (let i = 0; i < 7; i++) {
      const date = addDays(d, i);
      const day = dayData(date);
      const label = dinnerLabel(date);
      dinners += `
        <li class="dow-${date.getDay()}${i === 0 ? ' is-today' : ''}">
          <span class="d">${i === 0 ? 'Today' : DAYS_SHORT[date.getDay()]}</span>
          <span class="dish">${esc(label.text)}</span>
          ${label.vote ? `<button class="chip-btn" data-action="vote" data-offset="${i}">Vote</button>` : ''}
        </li>`;
      if (i === 0) continue;
      const dm = momFor(date);
      const m = dm && MOM[dm.status];
      const food = [day.breakfast ? `<b>B</b> ${esc(day.breakfast)}` : '', day.lunch ? `<b>L</b> ${esc(day.lunch)}` : '']
        .filter(Boolean).join('<br>');
      cards += `
        <article class="day dow-${date.getDay()}">
          <header>
            <h3>${i === 1 ? 'Tomorrow' : DAYS[date.getDay()]}<span>${date.getDate()}</span></h3>
            ${m ? `<span class="mom-icon" title="${m.text}">${m.icon}</span>` : ''}
          </header>
          ${dm && dm.shift ? `<div class="shift-chip">${esc(dm.shift)}</div>` : ''}
          ${day.star ? `<div class="star small"><span>★</span>${esc(day.star)}</div>` : ''}
          ${food ? `<div class="mini-food"><i class="dot red"></i><span>${food}</span></div>` : ''}
          <div class="mini-events">${eventsHTML(eventsFor(date), 'Nothing planned')}</div>
        </article>`;
    }
    $('#p-week').innerHTML = cards;
    $('#p-dinners').innerHTML = dinners;

    const count = groceryCount();
    $('#p-groc-count').textContent = count;
    $('#p-groc-count').classList.toggle('zero', count === 0);
  }

  /* ---------- kid modes ---------- */

  const taskState = () => store.get('tasks:' + dayKey(now()), {});
  const kidTasksDone = (state, which, kidId) =>
    D.routines[which].every((t) => state[which] && state[which][kidId] && state[which][kidId][t.id]);

  function renderKid(which, popped) {
    const state = taskState();
    const tasks = D.routines[which];
    const today = dayData(now());
    const showVote = which === 'morning' && today.dinner && today.dinner.vote && voteResult(now()) === null;

    const halves = D.kids.map((k) => {
      const mine = (state[which] && state[which][k.id]) || {};
      const doneCount = tasks.filter((t) => mine[t.id]).length;
      const allDone = doneCount === tasks.length;
      const stars = tasks.map((t, i) => `<span class="${i < doneCount ? 'lit' : ''}">★</span>`).join('');
      const buttons = tasks.map((t) => `
        <button class="task ${mine[t.id] ? 'done' : ''} ${popped === k.id + ':' + t.id ? 'pop' : ''}"
                data-action="task" data-which="${which}" data-kid="${k.id}" data-task="${t.id}">
          <span class="pic">${t.pic}</span><span class="word">${esc(t.word)}</span><span class="check">✓</span>
        </button>`).join('');
      return `
        <div class="half ${allDone ? 'all-done' : ''}" style="--kid:${k.color};--kid-soft:${k.soft};--kid-dark:${k.dark}">
          <header>
            <span class="character">${charHTML(k)}</span>
            <div><h2>${esc(k.name)}</h2><div class="stars">${stars}</div></div>
            <div class="cheer">${allDone ? 'All done!' : ''}</div>
          </header>
          <div class="tasks">${buttons}</div>
        </div>`;
    }).join('');

    $('#screen-' + which).innerHTML = `
      <header class="kid-top ${which}">
        <h1>${which === 'morning' ? '☀️ Good morning!' : '🌙 Time for bed'}</h1>
        ${showVote ? '<button class="kid-vote" data-action="vote" data-offset="0">🍽️ Pick tonight\'s dinner</button>' : ''}
        <div class="clock" data-clock>${clockHTML(now())}</div>
      </header>
      <div class="kid-halves">${halves}</div>`;
  }

  function tapTask(which, kidId, taskId) {
    const key = 'tasks:' + dayKey(now());
    const state = store.get(key, {});
    const wasEveryone = D.kids.every((k) => kidTasksDone(state, which, k.id));
    state[which] = state[which] || {};
    state[which][kidId] = state[which][kidId] || {};
    const nowDone = !state[which][kidId][taskId];
    state[which][kidId][taskId] = nowDone;
    store.set(key, state);
    renderKid(which, kidId + ':' + taskId);

    const everyone = D.kids.every((k) => kidTasksDone(state, which, k.id));
    if (nowDone && kidTasksDone(state, which, kidId)) songForFinish(which, kidId);
    if (!nowDone) sfx.undo();
    else if (everyone && !wasEveryone) celebrate(which);
    else if (kidTasksDone(state, which, kidId)) sfx.kidDone();
    else sfx.done();
  }

  /* ---------- songs on the Alexas ---------- */

  // A Voice Monkey "routine trigger" starts an Alexa routine that plays the
  // kid's song from Spotify. The key stays on this tablet, never in the code.
  // Each kid's trigger ID can be changed in Setup; data.js has the starting one.
  const songKey = () => store.get('songKey', '');
  const songId = (kid) => (store.get('songIds', {})[kid.id] || kid.song || '').trim();
  function saveSongSetup() {
    store.set('songKey', $('#setup-song').value.trim());
    const ids = {};
    $$('[data-song-id]').forEach((el) => { ids[el.dataset.songId] = el.value.trim(); });
    store.set('songIds', ids);
  }
  function playSong(kid) {
    if (!songKey() || !songId(kid)) return false;
    const url = 'https://api-v3.voicemonkey.io/trigger?token=' + encodeURIComponent(songKey()) +
      '&device=' + encodeURIComponent(songId(kid));
    // The answer can't be read from a web page, so this only sends it.
    fetch(url, { mode: 'no-cors', cache: 'no-store' }).catch(() => {});
    return true;
  }
  // Every time a kid's list becomes complete, including after an un-tick and re-tick.
  function songForFinish(which, kidId) {
    if (!(D.settings.songAt || []).includes(which)) return;
    const kid = D.kids.find((k) => k.id === kidId);
    if (kid) playSong(kid);
  }

  function celebrate(which) {
    sfx.party();
    confetti();
    openOverlay('party', { which });
    setTimeout(() => { if (overlay && overlay.type === 'party') closeOverlay(); }, 6000);
  }

  /* ---------- menu ---------- */

  function renderMenu() {
    const d = now();
    const dinner = dayData(d).dinner;
    const label = dinnerLabel(d);
    const tomorrow = dinnerLabel(addDays(d, 1));

    const body = !label.text
      ? '<p class="menu-note">Not picked yet.</p>'
      : label.vote
      ? `<div class="menu-vs">${dinner.vote.map((o) => `<div><span class="menu-pic">${o.pic}</span><h1>${esc(o.name)}</h1></div>`).join('<em>or</em>')}</div>
         <button class="menu-vote" data-action="vote" data-offset="0">Kids, cast your vote</button>`
      : `<h1 class="menu-dish">${esc(label.text)}</h1>
         ${label.note ? `<p class="menu-note">${esc(label.note)}</p>` : ''}`;

    $('#screen-menu').innerHTML = `
      <div class="menu-card">
        <div class="menu-orn">✦ &nbsp; ✦ &nbsp; ✦</div>
        <div class="menu-eyebrow">Tonight's Dinner</div>
        <div class="menu-date">${DAYS[d.getDay()]}, ${longDate(d)}</div>
        <div class="menu-rule"></div>
        ${body}
        <div class="menu-rule"></div>
        <footer>
          ${dinner && dinner.recipe ? `<a href="${esc(dinner.recipe)}" target="_blank" rel="noopener">Recipe for the grown-ups ›</a>` : '<span></span>'}
          <span>${tomorrow.text ? `Tomorrow: ${esc(tomorrow.text)}` : ''}</span>
        </footer>
      </div>`;
  }

  function renderSleep() {
    $('#screen-sleep').innerHTML = `<div class="sleep-clock" data-clock>${clockHTML(now())}</div>`;
  }

  /* ---------- overlays: groceries, vote, party, notes ---------- */

  function groceriesHTML() {
    const checked = store.get('groceries', {});
    const groups = D.groceries.map((g) => `
      <h3>${esc(g.group)}</h3>
      <ul>${g.items.map((item) => `
        <li><button class="groc-item ${checked[item] ? 'got' : ''}" data-action="grocery" data-item="${esc(item)}">
          <span class="box">${checked[item] ? '✓' : ''}</span><span>${esc(item)}</span>
        </button></li>`).join('')}</ul>`).join('');
    return `
      <aside class="panel groceries">
        <header><div><h2>Grocery &amp; ingredients</h2><span>Weekly shopping · ${groceryCount()} to get</span></div>
          <button class="close" data-action="close" aria-label="Close">✕</button></header>
        <div class="panel-body">${groups || '<p class="quiet">The list is empty.</p>'}</div>
      </aside>`;
  }

  function voteHTML(offset) {
    const date = addDays(now(), offset);
    const options = dayData(date).dinner.vote;
    const votes = votesFor(date);
    const res = voteResult(date);
    const result = res === null ? ''
      : res === 'tie' ? "It's a tie! A grown-up gets to pick."
      : `${esc(options[res].name)} wins! 🎉`;
    const cards = options.map((o, i) => `
      <div class="vote-opt ${res === i ? 'winner' : ''}">
        <div class="vote-pic">${o.pic}</div>
        <div class="vote-dish">${esc(o.name)}</div>
        <div class="vote-kids">${D.kids.map((k) => `
          <button class="vote-kid ${votes[k.id] === i ? 'picked' : ''}" style="--kid:${k.color};--kid-soft:${k.soft}"
                  data-action="vote-pick" data-offset="${offset}" data-kid="${k.id}" data-opt="${i}">
            <span>${charHTML(k)}</span>${esc(k.name)}
          </button>`).join('')}</div>
      </div>`).join('<div class="vote-or">or</div>');
    return `
      <div class="card vote">
        <h2>What's for dinner ${offset === 0 ? 'tonight' : 'on ' + DAYS[date.getDay()]}?</h2>
        <p>Tap your name under the dinner you want.</p>
        <div class="vote-opts">${cards}</div>
        <div class="vote-result">${result}</div>
        <button class="btn" data-action="close">Done</button>
      </div>`;
  }

  function partyHTML(which) {
    return `
      <div class="card party" data-action="close">
        <div class="party-chars">${D.kids.map((k) => `<span>${charHTML(k)}</span>`).join('')}</div>
        <h2>${which === 'morning' ? 'Ready to go!' : 'Ready for bed!'}</h2>
        <p>Great job, ${D.kids.map((k) => esc(k.name)).join(' and ')}!</p>
      </div>`;
  }

  function notesHTML() {
    const notes = store.get('notes', {});
    return `
      <div class="card notes">
        <header><h2>Notes for Matt</h2><button class="close" data-action="close" aria-label="Close">✕</button></header>
        <p>Jot down what works and what doesn't. Notes save on this device as you type. Tap Send when you're done.</p>
        <div class="notes-grid">${NOTE_SCREENS.map(([id, name]) => `
          <label><span>${name}</span><textarea data-note="${id}" rows="3" placeholder="What do you think?">${esc(notes[id] || '')}</textarea></label>`).join('')}
        </div>
        <footer><span id="notes-status"></span><button class="btn" data-action="send-notes">Send my notes</button></footer>
      </div>`;
  }

  function setupStatusText() {
    if (!calUrl()) return 'Not connected yet.';
    if (calBusy) return 'Checking the calendar…';
    if (calError) return '⚠️ ' + calError;
    if (!cal) return 'Not checked yet.';
    const n = cal.events.length;
    const names = (cal.calendars || []).join(', ');
    return `✓ Connected. ${n} event${n === 1 ? '' : 's'} in the next week${names ? ' from ' + names : ''}. ` +
      `Last checked ${timeLabel(new Date(cal.fetchedAt))}.`;
  }
  function updateSetupStatus() {
    const el = $('#setup-status');
    if (el) {
      el.textContent = setupStatusText();
      el.className = calError ? 'bad' : '';
    }
  }

  function setupHTML() {
    const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
    return `
      <div class="card setup-card">
        <header><h2>Board setup</h2><button class="close" data-action="close" aria-label="Close">✕</button></header>
        <label><span>Calendar link</span>
          <input id="setup-cal" type="url" inputmode="url" autocomplete="off" spellcheck="false"
                 placeholder="https://script.google.com/macros/s/…/exec" value="${esc(calUrl())}">
        </label>
        <p class="hint">The web app link from the calendar script. It stays on this tablet only.</p>
        <p id="setup-status"></p>
        <label><span>Alexa song key</span>
          <input id="setup-song" type="text" autocomplete="off" spellcheck="false"
                 placeholder="Voice Monkey API token" value="${esc(songKey())}">
        </label>
        <p class="hint">When a kid finishes their list, the Alexas play their song. Leave blank to turn it off. Stays on this tablet only.</p>
        ${D.kids.map((k) => `
        <div class="song-row">
          <label><span>${esc(k.name)}'s trigger ID</span>
            <input data-song-id="${k.id}" type="text" autocomplete="off" spellcheck="false" autocapitalize="off"
                   placeholder="${esc(k.id)}-song" value="${esc(songId(k))}">
          </label>
          <button class="btn alt" data-action="song-test" data-kid="${k.id}">▶ Play</button>
        </div>`).join('')}
        <p id="song-status"></p>
        <footer>
          <button class="btn" data-action="setup-save">Save and check</button>
          ${standalone ? '' : '<button class="btn alt" data-action="fullscreen">⛶ Full screen</button>'}
          <button class="btn alt" data-action="toggle-bar">${document.body.classList.contains('bar-on') ? 'Hide' : 'Show'} test bar</button>
        </footer>
        <p class="hint">Long-press the clock at any time to show or hide the test bar, which has this setup button.</p>
      </div>`;
  }

  function renderOverlay() {
    const root = $('#overlay-root');
    if (!overlay) { root.className = ''; root.innerHTML = ''; return; }
    root.className = 'open ' + overlay.type;
    if (overlay.type === 'groceries') root.innerHTML = groceriesHTML();
    if (overlay.type === 'vote') root.innerHTML = voteHTML(overlay.offset);
    if (overlay.type === 'party') root.innerHTML = partyHTML(overlay.which);
    if (overlay.type === 'notes') root.innerHTML = notesHTML();
    if (overlay.type === 'setup') { root.innerHTML = setupHTML(); updateSetupStatus(); }
  }
  function openOverlay(type, extra = {}) { overlay = { type, ...extra }; renderOverlay(); }
  function closeOverlay() { overlay = null; renderOverlay(); }

  async function sendNotes() {
    const notes = store.get('notes', {});
    const text = 'Family Wall Board notes\n\n' + NOTE_SCREENS
      .filter(([id]) => (notes[id] || '').trim())
      .map(([id, name]) => `${name}:\n${notes[id].trim()}`)
      .join('\n\n');
    const status = $('#notes-status');
    try {
      if (navigator.share) { await navigator.share({ title: 'Family Wall Board notes', text }); status.textContent = ''; return; }
      await navigator.clipboard.writeText(text);
      status.textContent = 'Copied. Paste it into a text or email.';
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      status.textContent = 'Could not copy. Select the text in the boxes and copy it by hand.';
    }
  }

  /* ---------- switching screens ---------- */

  function showScreen(next) {
    $$('.screen').forEach((el) => el.classList.toggle('active', el.id === 'screen-' + next));
    document.body.dataset.mode = next;
  }

  function switchMode(next, instant) {
    if (next === mode) return;
    mode = next;
    if (overlay && overlay.type !== 'notes' && overlay.type !== 'setup') closeOverlay();
    curtainTimers.forEach(clearTimeout);
    const curtain = $('#curtain');
    curtain.classList.remove('run');
    if (instant) { showScreen(next); return; }
    $('#curtain-icon').textContent = MODES[next].icon;
    $('#curtain-text').textContent = MODES[next].hello;
    curtain.style.background = MODES[next].bg;
    void curtain.offsetWidth; // restart the animation
    curtain.classList.add('run');
    curtainTimers = [
      setTimeout(() => showScreen(next), 600),
      setTimeout(() => curtain.classList.remove('run'), 1700)
    ];
  }

  function renderAll() {
    renderPlanner();
    renderKid('morning');
    renderKid('bedtime');
    renderMenu();
    renderSleep();
    if (overlay && overlay.type !== 'notes' && overlay.type !== 'setup') renderOverlay();
  }

  /* ---------- preview bar (prototype only) ---------- */

  const PRETEND_TIMES = [
    ['', 'right now'], ['06:30', '6:30 am'], ['07:25', '7:25 am · morning'], ['08:45', '8:45 am'],
    ['12:00', 'noon'], ['17:15', '5:15 pm · menu'], ['18:30', '6:30 pm · dimmer'],
    ['19:10', '7:10 pm · bedtime'], ['21:00', '9:00 pm'], ['23:30', '11:30 pm · sleep']
  ];

  function buildPreviewBar() {
    const modeButtons = [['auto', '⏱️ By the clock'], ...Object.entries(MODES).map(([id, m]) => [id, `${m.icon} ${m.label}`])]
      .map(([id, label]) => `<button data-action="mode" data-mode="${id}">${label}</button>`).join('');
    $('#preview-bar').innerHTML = `
      <div class="pb-modes">${modeButtons}</div>
      <label class="pb-time">Pretend it's
        <select id="pb-clock">${PRETEND_TIMES.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>
      </label>
      <button data-action="reset">↺ Reset taps</button>
      <button class="pb-notes" data-action="notes">✏️ Notes</button>
      <button data-action="setup">⚙️ Setup</button>
      <button data-action="toggle-bar">✕ Hide bar</button>`;
    $('#pb-clock').addEventListener('change', (e) => {
      pretendTime(e.target.value);
      manualMode = null;
      lastMinute = null;
      tick();
    });
  }

  function updatePreviewBar() {
    const active = manualMode || 'auto';
    $$('#preview-bar [data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === active));
  }

  /* ---------- clock tick ---------- */

  let lastMinute = null;
  function tick() {
    const d = now();
    const html = clockHTML(d);
    $$('[data-clock]').forEach((el) => { if (el.innerHTML !== html) el.innerHTML = html; });
    const minute = dayKey(d) + ' ' + mins(d);
    if (minute === lastMinute) return;
    const first = lastMinute === null && mode === null;
    lastMinute = minute;
    document.body.classList.toggle('evening', isEvening(d));
    renderAll();
    switchMode(manualMode || autoMode(d), first);
    updatePreviewBar();
  }

  // Nudge the whole board a few pixels now and then, to spare an always-on screen.
  function driftAgainstBurnIn() {
    const px = () => (Math.random() * 6 - 3).toFixed(1) + 'px';
    $('#stage').style.transform = `translate(${px()}, ${px()})`;
  }

  /* ---------- taps ---------- */

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) {
      if (overlay && e.target.id === 'overlay-root') closeOverlay();
      return;
    }
    const a = el.dataset;
    switch (a.action) {
      case 'mode':
        manualMode = a.mode === 'auto' ? null : a.mode;
        switchMode(manualMode || autoMode(now()));
        updatePreviewBar();
        break;
      case 'task':
        tapTask(a.which, a.kid, a.task);
        break;
      case 'groceries':
        openOverlay('groceries');
        break;
      case 'grocery': {
        const checked = store.get('groceries', {});
        checked[a.item] = !checked[a.item];
        store.set('groceries', checked);
        renderOverlay();
        renderPlanner();
        break;
      }
      case 'vote':
        openOverlay('vote', { offset: Number(a.offset) });
        break;
      case 'vote-pick': {
        const date = addDays(now(), Number(a.offset));
        const votes = votesFor(date);
        votes[a.kid] = Number(a.opt);
        store.set('vote:' + dayKey(date), votes);
        const res = voteResult(date);
        if (typeof res === 'number') { sfx.kidDone(); confetti(); } else sfx.pick();
        renderAll();
        break;
      }
      case 'notes':
        openOverlay('notes');
        break;
      case 'send-notes':
        sendNotes();
        break;
      case 'reset': {
        const d = now();
        store.set('tasks:' + dayKey(d), {});
        for (let i = 0; i < 7; i++) store.set('vote:' + dayKey(addDays(d, i)), {});
        store.set('groceries', {});
        renderAll();
        break;
      }
      case 'setup':
        openOverlay('setup');
        break;
      case 'setup-save': {
        saveSongSetup();
        const url = $('#setup-cal').value.trim();
        store.set('calendarUrl', url);
        if (!url) { cal = null; calError = ''; store.set('calendarCache', null); renderAll(); updateSetupStatus(); break; }
        calError = '';
        calBusy = false;
        refreshCalendar();
        updateSetupStatus();
        break;
      }
      case 'song-test': {
        saveSongSetup();
        const kid = D.kids.find((k) => k.id === a.kid);
        $('#song-status').textContent = !songKey() ? 'Paste the Alexa song key first.'
          : kid && playSong(kid) ? `Sent. ${kid.name}'s song should start on the Alexas in a few seconds.`
          : 'Fill in the trigger ID first.';
        break;
      }
      case 'fullscreen':
        goFullscreen();
        break;
      case 'toggle-bar':
        setBar(!document.body.classList.contains('bar-on'));
        if (overlay && overlay.type === 'setup') renderOverlay();
        break;
      case 'close':
        closeOverlay();
        if (mode) renderAll();
        break;
    }
  });

  document.addEventListener('input', (e) => {
    const id = e.target.dataset && e.target.dataset.note;
    if (!id) return;
    const notes = store.get('notes', {});
    notes[id] = e.target.value;
    store.set('notes', notes);
  });

  /* ---------- go ---------- */

  /* ---------- tablet: test bar, full screen, keep awake ---------- */

  function setBar(on) {
    document.body.classList.toggle('bar-on', on);
    store.set('showBar', on);
  }

  function goFullscreen() {
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) Promise.resolve(req.call(el, { navigationUI: 'hide' })).catch(() => {});
  }

  // Long-press any clock to show or hide the test bar.
  let pressTimer = null;
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('[data-clock]')) return;
    pressTimer = setTimeout(() => {
      pressTimer = null;
      setBar(!document.body.classList.contains('bar-on'));
    }, 900);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => document.addEventListener(t, () => {
    clearTimeout(pressTimer);
    pressTimer = null;
  }));
  document.addEventListener('contextmenu', (e) => e.preventDefault());

  // Keep the screen on while the board is showing.
  let wakeLock = null;
  async function keepAwake() {
    if (!('wakeLock' in navigator) || wakeLock || document.visibilityState !== 'visible') return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch (e) { /* not allowed right now; try again on the next tap */ }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    keepAwake();
    refreshCalendar();
  });
  document.addEventListener('pointerup', keepAwake);

  // A link with ?cal=... saves the calendar link on this device, then hides it from the address.
  const params = new URLSearchParams(location.search);
  // ?song=... does the same for the Alexa song key.
  if (params.get('cal')) store.set('calendarUrl', params.get('cal').trim());
  if (params.get('song')) store.set('songKey', params.get('song').trim());
  if (params.get('cal') || params.get('song')) history.replaceState(null, '', location.pathname);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  // Pick up a new version of the board within a few minutes of it going live.
  const fingerprint = async () => {
    const texts = await Promise.all(['data.js', 'characters.js', 'app.js', 'styles.css', 'index.html']
      .map((f) => fetch(f, { cache: 'no-store' }).then((r) => (r.ok ? r.text() : ''))));
    if (texts.some((t) => !t)) return null;
    return texts.map((t) => t.length + ':' + t.slice(-200)).join('|');
  };
  let shipped = null;
  fingerprint().then((f) => { shipped = f; }).catch(() => {});
  setInterval(async () => {
    try {
      const f = await fingerprint();
      if (!shipped) shipped = f;
      else if (f && f !== shipped && !overlay) location.reload();
    } catch (e) { /* offline; try again later */ }
  }, 3 * 60 * 1000);

  // Also reload once a night, while everyone sleeps.
  const startedDay = dayKey(new Date());
  setInterval(() => {
    const d = new Date();
    if (dayKey(d) !== startedDay && d.getHours() === 3 && !overlay) location.reload();
  }, 5 * 60 * 1000);

  document.body.classList.toggle('bar-on', store.get('showBar', false));
  buildPlannerShell();
  buildPreviewBar();
  tick();
  setInterval(tick, 1000);
  setInterval(driftAgainstBurnIn, 4 * 60 * 1000);
  keepAwake();
  if (calUrl()) refreshCalendar();
  else openOverlay('setup');
  setInterval(refreshCalendar, (D.settings.calendarRefreshMinutes || 5) * 60 * 1000);
})();
