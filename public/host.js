// Presenter screen ("game show" style). mountHost(rootElement, transport).
// Screens: lobby → questions (race + reveal) → recap (thanks + pledges) → roadmap (animated timeline) → finale.
(function (root) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const emphasise = s => esc(s).replace(/(\d+%|“[^”]+”)/g, '<span class="hl">$1</span>');
  const LANES = ['#5fb8ff', '#3b6fff', '#8fd3ff', '#8f7bff', '#2fc6e0', '#a9b8ff'];
  const LIGHTS = ['#ffffff', '#8fd3ff', '#ffc400', '#5fb8ff'];
  const DAY = 864e5;
  const day = s => new Date(s + 'T00:00:00').getTime();
  const hash = w => [...String(w)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const moodOf = (o, i) => (typeof o.score === 'number' ? Math.max(3, o.score) : [5, 4, 5, 4, 5, 4][i % 6]);
  const CROWN = '<svg class="crown" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="none" stroke="#ffc400" stroke-width="2.5"/><circle class="ring-dash" cx="32" cy="32" r="30" fill="none" stroke="#fff3c4" stroke-width="2.5" stroke-dasharray="3 9" stroke-linecap="round"/></svg>';
  const initials = p => PulseCore.playerName(p).split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const FLAG = '<svg class="flag" viewBox="0 0 20 40" aria-hidden="true"><path d="M3 2 V38" stroke="#1d1b3a" stroke-width="2.5" stroke-linecap="round"/><path d="M4 3 h14 v12 h-14z" fill="#fff" stroke="#1d1b3a" stroke-width="2"/><path d="M4 3 h3.5 v3 h-3.5z M11 3 h3.5 v3 h-3.5z M7.5 6 h3.5 v3 h-3.5z M14.5 6 h3.5 v3 h-3.5z M4 9 h3.5 v3 h-3.5z M11 9 h3.5 v3 h-3.5z M7.5 12 h3.5 v3 h-3.5z M14.5 12 h3.5 v3 h-3.5z" fill="#1d1b3a"/></svg>';
  const PHONE = '<svg class="phone-ico" viewBox="0 0 40 60" aria-hidden="true"><rect x="3" y="3" width="34" height="54" rx="7" fill="#fff" stroke="#1d1b3a" stroke-width="3"/><rect x="10" y="14" width="8" height="8" fill="#1d1b3a"/><rect x="22" y="14" width="8" height="8" fill="#1d1b3a"/><rect x="10" y="26" width="8" height="8" fill="#1d1b3a"/><rect x="24" y="28" width="4" height="4" fill="#1d1b3a"/><rect x="22" y="34" width="8" height="2.5" fill="#1d1b3a"/><path class="scanline" d="M7 18 H33" stroke="#ff5a5f" stroke-width="2.5"/><rect x="15" y="47" width="10" height="3" rx="1.5" fill="#1d1b3a"/></svg>';

  const SHELL = `
  <div class="deck" id="deck">
    <div class="backdrop" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
    <div class="rays" aria-hidden="true"></div>
    <canvas class="snow" id="snow" aria-hidden="true"></canvas>
    <canvas class="fireworks" id="fireworks" aria-hidden="true"></canvas>
    <div class="lights" id="lights" aria-hidden="true"></div>
    <div class="baubles" id="baubles" aria-hidden="true"></div>
    <div class="topbar">
      <span class="tag" id="team"></span>
      <span class="event" id="event"></span>
      <canvas class="pulse" id="pulse" aria-hidden="true"></canvas>
      <nav class="chapters" id="chapters" aria-label="Chapters"></nav>
      <span class="holiday" id="holiday"></span>
      <span class="live"><i></i>LIVE</span>
    </div>
    <div class="titleblock" id="titleblock"></div>
    <div id="content"></div>
    <div class="foot">
      <span class="foot-k" id="source"></span>
      <div class="ticker"><div class="ticker-in" id="ticker"></div></div>
      <span class="tk" id="tk" hidden></span>
      <span class="pager" id="pager"></span>
    </div>
  </div>
  <div class="wipe" id="wipe" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
  <div class="slam" id="slam" aria-hidden="true"><span></span></div>
  <canvas id="confetti" aria-hidden="true"></canvas>
  <div class="toast" id="toast" role="status"></div>
  <div class="status" id="status"></div>
  <div class="controls" id="controls">
    <button data-a="prev" title="Previous (←)" aria-label="Previous">←</button>
    <span class="ctl-label" id="ctlLabel"></span>
    <button data-a="next" title="Next (→ or space)" aria-label="Next">→</button>
    <span class="ctl-sep"></span>
    <button data-a="reveal" id="ctlReveal" title="H">Reveal now</button>
    <button data-a="snow" id="ctlSnow" title="S">Snow on</button>
    <button data-a="sim" id="ctlSim" hidden>▶ Simulate the room</button>
    <button data-a="reset" id="ctlReset">Reset</button>
    <span class="ctl-sep"></span>
    <button data-a="full" title="F">Full screen</button>
    <button data-a="help" title="?">Guide</button>
  </div>`;

  function mountHost(rootEl, T) {
    rootEl.innerHTML = SHELL;
    document.body.classList.add('presenting');
    const $ = id => document.getElementById(id);
    const U = () => Math.min(innerWidth / 100, innerHeight * 1.7778 / 100);

    const snow = new FX.Snow($('snow'), { rgb: '255,255,255', intensity: .9 });
    const pulse = new FX.PulseLine($('pulse'), { color: '#8fd3ff' });
    const confetti = new FX.Confetti($('confetti'));
    const fireworks = new FX.Fireworks($('fireworks'));
    buildLights();

    let view = null, latest = null, transitioning = false, fresh = false;
    let lastTicker = '', lastN = null, revealedPrev = null, cardsKey = '', titleKey = '';
    let timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    // the round badge next to a question: "Q2 of 3", "AI1 of 4"; a group with one question shows just its kind
    const qbadge = s => s.qtotal < 2 ? `<b>${s.group === 'ai' ? 'AI' : 'Poll'}</b>`
      : `<b>${s.group === 'checkin' ? s.qn : s.group === 'ai' ? 'AI' + s.qn : 'Q' + s.qn}</b><span>of ${s.qtotal}</span>`;
    const cloudEls = new Map();

    // ---------- string lights (flash on every vote) ----------
    function buildLights() {
      const n = 28;
      let html = '<svg class="wire" viewBox="0 0 1000 60" preserveAspectRatio="none"><path d="M-5 6 Q 125 52 250 8 Q 375 52 500 8 Q 625 52 750 8 Q 875 52 1005 6"/></svg>';
      for (let i = 0; i < n; i++) {
        const x = (i + .5) / n, seg = (x * 4) % 1, y = 8 + 4 * seg * (1 - seg) * 21;
        html += `<i style="left:${(x * 100).toFixed(2)}%;top:${(y / 60 * 100).toFixed(1)}%;--c:${LIGHTS[i % LIGHTS.length]};--d:${(Math.random() * 2.4).toFixed(2)}s"></i>`;
      }
      $('lights').innerHTML = html;
    }
    function flashLights() { const l = $('lights'); l.classList.remove('flash'); void l.offsetWidth; l.classList.add('flash'); }

    // The countdown chip in the top bar: days to the date in config.countdown (falls back to the holiday break).
    const CAL = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10 H20.5 M8 3 V7 M16 3 V7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="7" y="13" width="4" height="4" rx="1" fill="currentColor"/></svg>';
    function countdownChip(s) {
      const c = s.countdown || (s.holidayDate ? { date: s.holidayDate, label: 'the holiday break' } : null);
      if (!c || !c.date) return '';
      const today = new Date(); today.setHours(0, 0, 0, 0);
      const d = Math.round((day(c.date) - today.getTime()) / DAY);
      const what = c.label || 'the big day', What = what.charAt(0).toUpperCase() + what.slice(1);
      const txt = d > 1 ? `${d} days to ${what}` : d === 1 ? `${What} starts tomorrow!` : d === 0 ? `${What} starts today!` : (c.after || `${What} is under way`);
      return `${c.date === s.holidayDate ? icon('help:snow') : CAL}<span>${esc(txt)}</span>`;
    }

    // Big bouncy title: each letter its own colour, bouncing in a wave.
    function bouncy(text, cls = '') {
      let i = 0;
      return `<h1 class="bouncy ${cls}">` + String(text).split(' ').map(word =>
        `<span class="word">${[...word].map(ch => `<span style="--i:${i};--c:${LANES[i++ % LANES.length]}">${esc(ch)}</span>`).join('')}</span>`
      ).join('<span class="sp"> </span>') + '</h1>';
    }

    // ---------- routing between screens ----------
    const LABELS = { lobby: 'Lobby', recap: 'Recap', roadmap: 'Road ahead', finale: 'Finale' };
    function render(s, meta = {}) {
      latest = s;
      $('team').textContent = s.team;
      $('event').textContent = s.event;
      $('holiday').innerHTML = countdownChip(s);
      renderChapters(s);
      renderClock(s);
      const label = s.stage === 'question' ? (s.question.type === 'award' ? 'Award vote' : s.qtotal < 2 ? (s.group === 'checkin' ? 'Check-in' : s.group === 'ai' ? 'AI warm-up' : 'Poll') : s.group === 'checkin' ? `Check-in ${s.qn} of ${s.qtotal}` : s.group === 'ai' ? `AI ${s.qn} of ${s.qtotal}` : `Q${s.qn} of ${s.qtotal}`) : s.nav || LABELS[s.stage] || '';
      $('pager').textContent = `${s.stepNo || s.index + 1} / ${s.stepTotal || s.stepCount}`;
      $('ctlLabel').textContent = label;
      $('ctlReveal').hidden = s.stage !== 'question' && !s.tug && !s.game;
      $('ctlReveal').textContent = s.game ? (PulseCore.gameNext(s) || {}).label || '' : s.tug ? (s.tug.phase === 'done' ? 'Rematch' : 'Start the tug of war') : s.revealed ? 'Hide results' : 'Reveal now';
      if (meta.pop) { pulse.spike(1); flashLights(); }

      const v = s.stage + s.index;   // every screen builds afresh (two timelines in a row, for example)
      if (v !== view) {
        const first = view === null;
        view = v;
        if (first || FX.reduce) { build(s); paint(latest, meta); return; }
        transitioning = true;
        const w = $('wipe');
        w.classList.remove('go'); void w.offsetWidth; w.classList.add('go');
        setTimeout(() => { build(latest); transitioning = false; paint(latest, {}); }, 520);
        return;
      }
      if (!transitioning) paint(s, meta);
    }

    // the chapter bar at the top: where we are in the meeting
    let chapKey = '';
    function renderChapters(s) {
      const list = s.chapters || [], cur = s.chapter ?? -1;
      const key = list.join('|') + ':' + cur + ':' + (s.part || '');
      if (key === chapKey) return;
      chapKey = key;
      $('chapters').innerHTML = cur < 0 ? (s.extra ? `<span class="ch on">${esc(s.partLabel || 'February check-in')}</span>` : '')
        : list.map((n, i) => `<span class="ch ${i < cur ? 'done' : i === cur ? 'on' : ''}" ${i === cur ? 'aria-current="step"' : ''}>${esc(n)}</span>`).join('');
    }

    // ---------- timekeeper ----------
    // A small, wordless agenda bar in the footer: one segment per part, as wide as its planned minutes. The light fill
    // is the clock; the thicker segment is the part we are in. Time that runs past the end of that part spills into the
    // next segments in amber (behind); a gap before it means ahead. The words are only in the presenter view.
    let clk = null, tkKey = '';
    function renderClock(s) {
      clk = s.clock && s.clock.on && s.part !== 'checkin' ? { cv: s.clock, skew: Date.now() - (s.clock.now || Date.now()), bonus: !!s.part } : null;   // after the meeting: the whole bar
      tickClock();
    }
    function tickClock() {
      const el = $('tk'), info = clk && PulseCore.clockInfo(clk.cv, Date.now() - clk.skew);
      if (!info) { if (!el.hidden) { el.hidden = true; tkKey = ''; } return; }
      el.hidden = false;
      const cv = clk.cv, cur = clk.bonus ? -1 : info.k, key = cv.mins.join(',') + ':' + cur;
      if (key !== tkKey) {
        tkKey = key;
        el.innerHTML = cv.mins.map((m, i) => `<i class="${i < cur ? 'tk-done' : i === cur ? 'tk-on' : ''}" style="flex:${m} 1 0"><b></b></i>`).join('');
      }
      const em = info.elapsed / 60000;
      [...el.children].forEach((seg, i) => {
        const f = Math.min(1, Math.max(0, (em - cv.starts[i]) / cv.mins[i]));
        seg.firstChild.style.transform = `scaleX(${f.toFixed(4)})`;
        seg.classList.toggle('tk-spill', cur >= 0 && i > cur && f > 0);
      });
      el.classList.toggle('tk-over', em > cv.total);
    }
    setInterval(tickClock, 1000);

    function build(s) {
      timers.forEach(clearTimeout); timers = []; gStop();
      cloudEls.clear(); lastN = null; lastTicker = ''; cardsKey = ''; titleKey = ''; revealedPrev = null; fresh = true; rankKey = '';
      stopTimer(); fireworks.stop();
      $('deck').classList.remove('xmas', 'cinema'); $('baubles').innerHTML = ''; filmFrame = null;
      $('deck').dataset.stage = s.stage;
      $('ticker').innerHTML = '';
      const builders = { lobby: buildLobby, question: buildQuestion, slide: buildSlide, recap: buildRecap, roadmap: buildRoadmap, finale: buildFinale };
      (builders[s.stage] || buildLobby)(s);
      $('deck').dataset.layout = s.stage === 'slide' ? s.slide.type : '';
      // festive screens (opening, sections, joining, the award, the finale) get the full effects; the rest stays calm
      const layout = s.stage === 'slide' ? (s.slide || {}).type : '';
      const festive = s.stage === 'lobby' || s.stage === 'finale' || ['title', 'section', 'tug', 'elimination'].includes(layout) || (s.stage === 'question' && s.question.type === 'award');
      $('deck').dataset.mood = festive ? 'festive' : 'calm';
      snow.setIntensity(festive ? ({ lobby: 1, finale: 1.8 }[s.stage] ?? .9) : s.stage === 'recap' ? .5 : (s.roadmap && s.roadmap.style) === 'peak' && s.stage === 'roadmap' ? .8 : .15);
      document.body.classList.remove('entering'); void $('content').offsetWidth; document.body.classList.add('entering');
    }

    // ---------- BAR CHART slide: stacked columns (e.g. reported quarters + an outlook), one axis, with a takeaway ----------
    // slide = { type: 'chart', bars: [{ label, note, parts: [{ label, value, max?, outlook? }], total? }], unit, callout, source }
    // Colour shows what kind of figure it is, not the year: reported is solid, the outlook is the same hue hatched.
    // Validated against the dark slide surface (dataviz validator).
    const CHART_COLOR = '#38a0ea';
    // The reveal, kept calm and businesslike: the earlier years grow in quickly. After a pause the last bar (this
    // year) builds up part by part with a live counter on its top, which turns gold once it passes the year before.
    // A short pause, the outlook rises, the total settles in gold and the takeaway fades in beside it.
    // No confetti, flashes or shaking here. On a resize the chart is redrawn in its final state.
    let chartRun = 0;
    function drawBarChart(sl, animate = true) {
      const box = $('chBox');
      if (!box) return;
      const run = ++chartRun;
      const still = !animate || matchMedia('(prefers-reduced-motion: reduce)').matches;
      const W = box.clientWidth, H = box.clientHeight, u = U();
      const bars = sl.bars || [];
      const partV = p => p.max != null ? (p.value + p.max) / 2 : p.value;
      const sum = b => b.parts.reduce((t, p) => t + partV(p), 0);
      const top = b => b.parts.reduce((t, p) => t + (p.max != null ? p.max : p.value), 0);
      const step = 10, maxV = Math.ceil(Math.max(...bars.map(top)) * 1.08 / step) * step;
      const padL = u * 4.2, padR = u * 1, padT = u * 4.4, padB = u * 4.6;
      const pw = W - padL - padR, ph2 = H - padT - padB;
      const y = v => padT + ph2 - (v / maxV) * ph2;
      const bw = Math.min(u * 11, pw / (bars.length * 2.2)), gap = 2;
      const cx = i => padL + pw * (i + .5) / bars.length;
      const fmt = v => (Math.round(v * 10) / 10).toLocaleString('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
      const hero = bars.length > 1 ? bars.length - 1 : -1;   // this year: the last bar gets the big reveal
      const totalText = b => b.total || '€' + fmt(sum(b)) + ' bn';

      // the timeline of the reveal, in ms
      const plan = [];   // per segment: { i, j, start, dur }
      let t = 300, heroStart = 0;
      bars.forEach((b, i) => {
        if (i === hero) {
          t += 700; heroStart = t;
          b.parts.forEach((p, j) => {
            if (p.outlook) { t += 500; plan.push({ i, j, start: t, dur: 1300 }); t += 1300; }
            else { plan.push({ i, j, start: t, dur: 650 }); t += 650 + 200; }
          });
        } else {
          b.parts.forEach((p, j) => plan.push({ i, j, start: t + j * 300, dur: 700 }));
          t += 550 + (b.parts.length - 1) * 300;
        }
      });
      const recordAt = Math.max(...plan.map(q => q.start + q.dur)) + 120;
      const planOf = (i, j) => plan.find(q => q.i === i && q.j === j);

      let svg = `<defs><pattern id="chHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="8" height="8" fill="${CHART_COLOR}" opacity=".28"/><line x1="0" y1="0" x2="0" y2="8" stroke="${CHART_COLOR}" stroke-width="3"/></pattern></defs>`;
      for (let v = 0; v <= maxV; v += step) svg += `<line class="ch-grid ${v ? '' : 'base'}" x1="${padL}" x2="${W - padR}" y1="${y(v)}" y2="${y(v)}"/><text class="ch-ylab" x="${padL - u * .7}" y="${y(v)}" dy=".35em">${v}</text>`;
      let html = '';
      const heroSegs = [];
      bars.forEach((b, i) => {
        let acc = 0, end = 0;
        b.parts.forEach((p, j) => {
          const v = partV(p), q = planOf(i, j);
          const y0 = y(acc), y1 = y(acc + v), last = j === b.parts.length - 1;
          const h = Math.max(1, y0 - y1 - (acc > 0 ? gap : 0));
          const x = cx(i) - bw / 2, yTop = y1;
          const r = last ? 4 : 0;
          const path = `M${x} ${yTop + h} V${yTop + r} Q${x} ${yTop} ${x + r} ${yTop} H${x + bw - r} Q${x + bw} ${yTop} ${x + bw} ${yTop + r} V${yTop + h} Z`;
          const tip = `${b.label}${p.label ? ' ' + p.label : ''}: €${p.max != null ? `${fmt(p.value)}–${fmt(p.max)}` : fmt(v)} bn${p.outlook ? ' (outlook)' : ''}`;
          // each segment grows up from its own base, so the stack builds upward
          svg += `<path class="ch-seg ${p.outlook ? 'outlook' : ''} ${i === hero ? 'ch-hero' : ''}" id="chS${i}_${j}" style="--t:${q.start}ms;--dur:${q.dur}ms;transform-origin:${cx(i)}px ${y0}px" d="${path}" fill="${p.outlook ? 'url(#chHatch)' : CHART_COLOR}" ${p.outlook ? `stroke="${CHART_COLOR}" stroke-width="1.5" stroke-dasharray="4 3"` : ''}><title>${esc(tip)}</title></path>`;
          // a bar of one part needs no label inside: its total sits on top
          if (b.parts.length > 1 && h > u * 2.4) html += `<div class="ch-in ${p.outlook ? 'outlook' : ''} ${i === hero ? 'ch-hero' : ''}" id="chL${i}_${j}" style="left:${cx(i)}px;top:${yTop + h / 2}px;--t:${q.start + q.dur - 150}ms"><b>${esc(p.label)}</b> ${p.max != null ? `${fmt(p.value)}–${fmt(p.max)}` : fmt(v)}</div>`;
          if (i === hero) heroSegs.push({ j, acc, v, shown: p.value, outlook: !!p.outlook, ...q });
          acc += v; end = q.start + q.dur;
        });
        if (i === hero) html += `<div class="ch-total ch-count" id="chCount" style="left:${cx(i)}px;top:${y(0)}px"></div>`;
        else html += `<div class="ch-total" style="left:${cx(i)}px;top:${y(top(b))}px;--t:${end}ms">${esc(totalText(b))}</div>`;
        html += `<div class="ch-xlab" style="left:${cx(i)}px;top:${y(0)}px"><b>${esc(b.label)}</b>${b.note ? `<span>${esc(b.note)}</span>` : ''}</div>`;
      });
      box.classList.toggle('still', still);
      box.innerHTML = `<svg class="ch-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc((sl.title || '') + ': ' + bars.map(b => `${b.label} ${totalText(b)}`).join(', '))}">${svg}</svg>${html}
        <div class="ch-unit" style="left:${padL - u * .7}px;top:${padT - u * 2.2}px">${esc(sl.unit || '')}</div>`;

      const side = document.querySelector('.ch-side'), big = side && side.querySelector('.ch-big');
      const bigText = big ? big.dataset.v || (big.dataset.v = big.textContent) : '';
      const count = $('chCount');
      const finish = () => {
        if (count) { const hb = bars[hero]; count.textContent = totalText(hb); count.style.top = y(sum(hb)) + 'px'; count.classList.add('past'); }
        heroSegs.forEach(g => { const el = $(`chS${hero}_${g.j}`); if (el) el.style.transform = 'none'; const l = $(`chL${hero}_${g.j}`); if (l) l.classList.add('on'); });
        if (big) big.textContent = bigText;
        if (side) side.classList.add('go');
      };
      if (still || hero < 0) { if (side) side.classList.add('still'); finish(); return; }
      if (side) side.classList.remove('go', 'still');

      // this year's bar, driven frame by frame so the counter rides exactly on its top
      const prevTop = sum(bars[hero - 1]);
      const easeOut = k => 1 - Math.pow(1 - k, 3);
      const easeRise = k => k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      const t0 = performance.now();
      let passed = false, done = false, landed = new Set();
      count.style.opacity = '0';
      const frame = now => {
        if (run !== chartRun || !box.isConnected || done) return;
        const el = now - t0;
        let topV = 0, shown = 0;
        heroSegs.forEach(g => {
          const k = Math.max(0, Math.min(1, (el - g.start) / g.dur));
          const e = k <= 0 ? 0 : g.outlook ? easeRise(k) : easeOut(k);
          const seg = $(`chS${hero}_${g.j}`);
          if (seg) seg.style.transform = `scaleY(${e.toFixed(4)})`;
          if (k > 0) { topV = g.acc + g.v * Math.min(e, 1); shown = g.acc + g.shown * Math.min(e, 1); }
          if (k >= 1 && !landed.has(g.j)) {
            landed.add(g.j);
            const l = $(`chL${hero}_${g.j}`); if (l) l.classList.add('on');
          }
        });
        if (el >= heroStart) {
          count.style.opacity = '1';
          count.style.top = y(topV) + 'px';
          count.textContent = '€' + fmt(shown) + ' bn';
          if (!passed && shown >= prevTop) { passed = true; count.classList.add('past'); }
        }
        if (el < recordAt) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);

      // the total settles, then the takeaway
      later(() => {
        if (run !== chartRun || !box.isConnected) return;
        done = true;
        finish(); side && side.classList.remove('go');
        later(() => {
          if (run !== chartRun || !side) return;
          side.classList.add('go');
          // count the big figure up, e.g. "+35–38%": 0 → 35, then the full text
          const m = /^(\D*)(\d+)(.*)$/.exec(bigText);
          if (big && m) {
            const to = Number(m[2]), suf = /%/.test(m[3]) ? '%' : '', s0 = performance.now();
            const tick = now => {
              if (run !== chartRun) return;
              const k = Math.min(1, (now - s0) / 1100), e = 1 - Math.pow(1 - k, 3);
              big.textContent = k < 1 ? `${m[1]}${Math.round(to * e)}${suf}` : bigText;
              if (k < 1) requestAnimationFrame(tick);
            };
            big.textContent = `${m[1]}0${suf}`;
            requestAnimationFrame(tick);
          }
        }, 350);
      }, recordAt);
    }

    // ---------- TUG OF WAR: Team Debit vs Team Credit ----------
    // The presenter starts a round (H). The projector runs it: 3-2-1, then "PULL!" for `seconds`, then it freezes
    // the score. Phones tap; the rope follows the share of pulls. H again starts a rematch.
    const TUG_COLORS = ['#5fb8ff', '#a08cff'];
    let tugRun = {}, tugPos = 0, tugAim = 0, tugRaf = 0, tugLast = [0, 0];
    function buildTug(s) {
      const sl = s.slide || {}, teams = sl.teams || ['Debit', 'Credit'], secs = sl.seconds || 20;
      $('titleblock').innerHTML = `${bouncy(sl.title || 'Tug of war', 'mid')}${sl.subtitle ? `<p class="sub">${ph(sl.subtitle)}</p>` : ''}`;
      const crew = k => Array.from({ length: 5 }, (_, i) => `<i style="--i:${i}">${orb(TUG_COLORS[k])}</i>`).join('');
      const team = k => `
        <div class="tug-team t${k}" id="tugT${k}" style="--c:${TUG_COLORS[k]}">
          <div class="tug-name">Team ${esc(teams[k])}</div>
          <div class="tug-n"><b id="tugN${k}" data-v="0">0</b><span>pulls</span></div>
          <div class="tug-p"><b id="tugP${k}">0</b> players</div>
          <div class="tug-crown">${TROPHY}<span>Winner</span></div>
        </div>`;
      $('content').innerHTML = `
        <div class="tug" id="tug" data-phase="ready">
          <div class="tug-head">${team(0)}
            <div class="tug-mid"><div class="tug-big" id="tugBig">${secs}</div><div class="tug-msg" id="tugMsg">Get your thumbs ready</div></div>
          ${team(1)}</div>
          <div class="tug-field">
            <div class="tug-zone z0"></div><div class="tug-zone z1"></div><div class="tug-line"></div>
            <div class="tug-rope" id="tugRope">
              <div class="tug-crew c0" style="--c:${TUG_COLORS[0]}">${crew(0)}</div>
              <div class="tug-cord"><i></i></div>
              <div class="tug-knot"><i></i></div>
              <div class="tug-crew c1" style="--c:${TUG_COLORS[1]}">${crew(1)}</div>
            </div>
          </div>
          <div class="tug-foot"><div class="qr">${T.qrHtml()}</div><span>Your phone already picked your team. When the screen says <b>PULL!</b>, tap as fast as you can.</span></div>
        </div>`;
      $('source').textContent = T.canControl ? 'Press H to start · H again for a rematch' : 'Tug of war';
      $('ticker').innerHTML = '';
      tugRun = {}; tugPos = tugAim = 0; tugLast = [0, 0];
      cancelAnimationFrame(tugRaf);
      const loop = () => {
        const rope = $('tugRope');
        if (!rope) return;
        tugPos += (tugAim - tugPos) * .07;
        rope.style.setProperty('--p', tugPos.toFixed(4));
        tugRaf = requestAnimationFrame(loop);
      };
      loop();
    }
    function tugAct(what) { if (T.canControl) T.act('tug', what); }
    function paintTug(s) {
      const el = $('tug');
      if (!el) return;
      const t = s.tug, sl = s.slide || {}, teams = sl.teams || ['Debit', 'Credit'], secs = sl.seconds || 20;
      const [a, b] = t.taps;
      el.dataset.phase = t.phase || 'ready';
      FX.tween($('tugN0'), a); FX.tween($('tugN1'), b);
      $('tugP0').textContent = t.players[0]; $('tugP1').textContent = t.players[1];
      [a, b].forEach((v, k) => { if (v > tugLast[k]) { const tm = $('tugT' + k); tm.classList.remove('pull'); void tm.offsetWidth; tm.classList.add('pull'); el.classList.toggle('pull' + k, true); setTimeout(() => el.classList.remove('pull' + k), 380); } });
      tugLast = [a, b];
      const total = a + b;
      if (t.phase !== 'done') tugAim = total ? Math.max(-1, Math.min(1, ((b - a) / Math.max(total, 24)) * 1.8)) : 0;
      if (!t.id || t.phase === 'ready') {
        el.classList.remove('won0', 'won1', 'draw');
        $('tugBig').textContent = secs;
        $('tugMsg').textContent = t.players[0] + t.players[1] ? `${t.players[0] + t.players[1]} players on the rope` : 'Get your thumbs ready';
      } else if (t.phase === 'countdown' && tugRun.id !== t.id) {
        tugRun = { id: t.id };
        el.classList.remove('won0', 'won1', 'draw');
        $('tugMsg').textContent = 'Get ready…';
        [3, 2, 1].forEach((n, i) => later(() => { if (latest.tug && latest.tug.id === t.id && latest.tug.phase === 'countdown') { const big = $('tugBig'); big.textContent = n; big.classList.remove('beat'); void big.offsetWidth; big.classList.add('beat'); pulse.spike(.6); } }, i * 1000));
        later(() => tugAct('go:' + t.id), 3000);
      } else if (t.phase === 'go') {
        if (tugRun.go !== t.id) {
          tugRun = { id: t.id, go: t.id };
          slam('PULL!'); flashLights();
          const tick = () => {
            const cur = latest && latest.tug;
            if (!$('tugBig') || !cur || cur.id !== t.id || cur.phase !== 'go') return;
            const left = Math.max(0, secs * 1000 - (Date.now() - (cur.goAt || Date.now())));
            $('tugBig').textContent = Math.ceil(left / 1000);
            $('tugBig').classList.toggle('hurry', left < 5500);
            if (left > 0) later(tick, 200);
            else tugAct(`done:${t.id}:${cur.taps[0]}:${cur.taps[1]}`);
          };
          tick();
        }
        $('tugMsg').textContent = a === b ? 'Neck and neck!' : `Team ${teams[a > b ? 0 : 1]} is pulling ahead!`;
      } else if (t.phase === 'done' && tugRun.done !== t.id) {
        tugRun = { id: t.id, go: t.id, done: t.id };
        const w = a === b ? -1 : a > b ? 0 : 1;
        tugAim = w < 0 ? 0 : w ? 1.15 : -1.15;
        el.classList.add(w < 0 ? 'draw' : 'won' + w);
        $('tugBig').textContent = '';
        $('tugBig').classList.remove('hurry');
        $('tugMsg').textContent = w < 0 ? `A draw: ${a} – ${b}` : `${Math.max(a, b)} to ${Math.min(a, b)}`;
        slam(w < 0 ? "IT'S A DRAW!" : `TEAM ${String(teams[w]).toUpperCase()} WINS!`); flashLights();
        $('deck').classList.remove('shake'); void $('deck').offsetWidth; $('deck').classList.add('shake');
        later(() => { confetti.burst('cannons'); flashLights(); fireworks.start(); }, 500);
        later(() => fireworks.stop(), 6500);
      }
    }

    // ---------- LAST ONE STANDING: the elimination game ----------
    // The presenter opens the lobby and starts each round (H). This screen runs the round: a round card with 3-2-1,
    // the answer window, then it closes the round and shows who goes out. One player left: the winner. After the last
    // round (or earlier, L): a lottery reel among everyone still standing. The winner's name is the secret name; the
    // winner's phone shows a check code that only the presenter view knows.
    const GKIND = { quiz: 'Quiz', flip: 'Coin flip', tap: 'Tap sprint', clock: 'Stop the clock' };
    const GHOW = {
      quiz: 'Pick the right answer on your phone. Wrong or no answer: out',
      flip: 'Pick a side on your phone. Then the coin decides who stays in',
      tap: 'Tap as fast as you can. The slowest third is out',
      clock: 'Press start, count in your head, press stop. The furthest half is out',
    };
    let gRun = { key: '' }, gTimers = [], gNamesKey = '', gTick = 0;
    const gLater = (fn, ms) => gTimers.push(setTimeout(fn, ms));
    function gStop() { gTimers.forEach(clearTimeout); gTimers = []; clearInterval(gTick); gTick = 0; }
    const gColor = p => LANES[((p && p.c) || 0) % LANES.length];
    const gAct = word => { if (T.canControl) T.act('game', word); };
    const gSec = ms => (Math.round(ms / 10) / 100).toFixed(2);
    const LETTERS = 'ABCDEF';
    function buildGame(s) {
      const sl = s.slide || {}, rounds = sl.rounds || [];
      $('titleblock').innerHTML = `${bouncy(sl.title || 'Last one standing', 'mid')}${sl.subtitle ? `<p class="sub">${ph(sl.subtitle)}</p>` : ''}`;
      $('content').innerHTML = `
        <div class="el" id="el" data-phase="ready">
          <div class="el-main">
            <div class="el-stage" id="elStage"></div>
            <div class="el-side">
              <div class="el-count"><b id="elN">0</b><span id="elNl"></span></div>
              <div class="el-names" id="elNames"></div>
            </div>
          </div>
          <div class="el-foot">
            <div class="qr">${T.qrHtml()}</div>
            <span class="el-hint" id="elHint"></span>
            <div class="el-rounds" id="elRounds" aria-label="Rounds">${rounds.map((r, i) => `<span class="el-rd" data-i="${i}" title="${esc(GKIND[r.kind] || '')}">${gameIcon(r.kind)}<b>${i + 1}</b></span>`).join('')}<span class="el-rd lot" data-i="${rounds.length}" title="Lottery final">${gameIcon('lottery')}</span></div>
          </div>
        </div>`;
      $('source').textContent = T.canControl ? 'Bonus game · H: next step · L: lottery now' : 'Bonus game';
      gRun = { key: '' }; gNamesKey = null;
    }
    // As many columns as give the biggest letters while every name fits: a chip is about 13 em wide (the orb and a
    // long name) and 2.35 em tall, with gaps of about .4 em.
    function fitNames(box, n) {
      const W = box.clientWidth, H = box.clientHeight;
      if (!W || !H) return;
      let best = { cols: 2, fs: 0 };
      for (let cols = 2; cols <= 8; cols++) {
        const rows = Math.max(1, Math.ceil(n / cols));
        const fs = Math.min(W / (cols * 13 + (cols - 1) * .45), H / (rows * 2.35 + (rows - 1) * .35), U() * 1.5);
        if (fs > best.fs + .05) best = { cols, fs };
      }
      box.style.setProperty('--cols', best.cols);
      box.style.setProperty('--fs', best.fs.toFixed(1) + 'px');
    }
    // the names on the right: who is (still) in the game, the ones going out struck through, the winner in gold
    function paintNames(items) {
      const box = $('elNames');
      const key = items.map(x => x.k + x.cls).join(',');
      if (!box || key === gNamesKey) return;
      gNamesKey = key;
      fitNames(box, items.length);
      const want = new Set(items.map(x => x.k));
      [...box.children].forEach(c => { if (!want.has(c.dataset.k)) c.remove(); });
      const have = new Map([...box.children].map(c => [c.dataset.k, c]));
      let ref = box.firstChild;
      for (const x of items) {
        let c = have.get(x.k);
        if (!c) {
          c = document.createElement('div');
          c.dataset.k = x.k;
          c.className = 'el-chip pop';
          c.style.setProperty('--c', gColor(x.p));
          c.style.setProperty('--d', ((hash(x.k) % 12) / 20) + 's');
          c.innerHTML = `${orbText(gColor(x.p), initials(x.p))}<span>${esc(PulseCore.playerName(x.p))}</span>`;
        }
        c.classList.toggle('gone', x.cls === 'gone');
        c.classList.toggle('win', x.cls === 'win');
        if (c === ref) ref = ref.nextSibling; else box.insertBefore(c, ref);
      }
      box.classList.toggle('empty', !items.length);
    }
    function gRules(s, g) {
      const rounds = (s.slide || {}).rounds || [], kinds = [...new Set(rounds.map(r => r.kind))].map(k => ({ quiz: 'a quiz', flip: 'a coin flip', tap: 'a tap sprint', clock: 'stop the clock' }[k]));
      const list = kinds.length > 1 ? kinds.slice(0, -1).join(', ') + ' and ' + kinds[kinds.length - 1] : kinds[0] || 'the rounds';
      return `<div class="el-rules">
        <div class="el-big">${g.phase === 'lobby' ? 'Join now!' : 'Ready to play?'}</div>
        <ol>
          <li>${icon('help:team')}<span><b>Join with your phone.</b> You get a secret name: look for it on this screen.</span></li>
          <li>${gameIcon('quiz')}<span><b>Survive ${rounds.length} rounds:</b> ${esc(list)}.</span></li>
          <li>${gameIcon('clock')}<span><b>Wrong, too slow or no answer?</b> You are out. Keep cheering!</span></li>
          <li>${gameIcon('crown')}<span><b>The last one standing wins.</b> Still a crowd after the last round? A lottery decides.</span></li>
        </ol>
      </div>`;
    }
    function gRoundHead(s, g) {
      const rounds = (s.slide || {}).rounds || [];
      return `<div class="el-rk">${gameIcon(g.kind)}<span>Round ${g.r + 1} of ${rounds.length} · ${esc(GKIND[g.kind] || '')}</span></div>`;
    }
    function gBody(s, g) {
      const r = g.round || {};
      if (g.kind === 'quiz') return `<h2 class="el-q">${ph(r.q || '')}</h2>
        <div class="el-opts n${(r.options || []).length}">${(r.options || []).map((o, i) => `<div class="el-opt" data-i="${i}"><i>${LETTERS[i]}</i><span>${ph(o)}</span><em></em></div>`).join('')}</div>`;
      if (g.kind === 'flip') {
        const sides = r.sides || ['Debit', 'Credit'];
        return `<h2 class="el-q">${ph(r.q || `${sides[0]} or ${sides[1]}?`)}</h2>
          <div class="el-flip">
            <div class="el-fs s0"><b>${esc(sides[0])}</b><em></em></div>
            <div class="el-coin" id="elCoin"><i class="f0">${esc(String(sides[0]).charAt(0))}</i><i class="f1">${esc(String(sides[1]).charAt(0))}</i></div>
            <div class="el-fs s1"><b>${esc(sides[1])}</b><em></em></div>
          </div>`;
      }
      if (g.kind === 'tap') return `<h2 class="el-q">${ph(r.q || 'Tap as fast as you can!')}</h2>
        <div class="el-tap"><b id="elTaps">0</b><span>taps</span></div>
        <div class="el-tbar"><i id="elTbar"></i></div>`;
      return `<h2 class="el-q">${ph(r.q || `Stop the clock at exactly ${gSec(g.target)} seconds`)}</h2>
        <div class="el-watch"><b>${gSec(g.target)}</b><span>The clock on your phone hides after one second. Count in your head!</span></div>`;
    }
    function gResult(g) {
      const res = g.res || {}, r = g.round || {}, out = res.out || 0;
      let line = '';
      if (res.saved) line = res.kind === 'quiz' ? 'Nobody got it right… so everyone stays in!' : 'That would knock everyone out… so everyone stays in!';
      else if (res.kind === 'quiz') line = `The answer is <b>${LETTERS[res.ans] || ''}: ${ph((r.options || [])[res.ans] || '')}</b>`;
      else if (res.kind === 'flip') line = `The coin says <b>${esc((r.sides || ['Debit', 'Credit'])[res.ans])}</b>!`;
      else if (res.kind === 'tap') line = res.best != null ? `Fastest thumbs: <b>${res.best} taps</b>.${res.bar != null && out ? ` ${res.bar} or more: still in.` : ''}` : 'Nobody tapped!';
      else if (res.kind === 'clock') line = res.best != null ? `Closest: <b>${gSec(res.best)} s</b>.${res.bar != null && out ? ` Within ${gSec(res.bar)} s: still in.` : ''}` : 'Nobody stopped the clock!';
      return `<div class="el-res ${res.saved ? 'saved' : ''}">
        <p class="el-line">${line}</p>
        <div class="el-drop"><b>${res.before || 0}</b><i aria-hidden="true">→</i><b class="to">${res.after || 0}</b><span>${out ? `${out} out` : 'nobody out'}</span></div>
      </div>`;
    }
    // the round clock on this screen: from the moment the round started (or, with a clock far off, from now)
    function gStart(g) {
      const age = Date.now() - (g.at || 0);
      return age > -3000 && age < (g.roundMs || 0) + 15000 ? Math.min(g.at, Date.now()) : Date.now();
    }
    function gStage(s, g) {
      const st = $('elStage');
      const sl = s.slide || {};
      gStop();
      st.className = 'el-stage ph-' + g.phase;
      if (g.phase === 'ready' || g.phase === 'lobby') { st.innerHTML = gRules(s, g); return; }
      if (g.phase === 'play') {
        st.innerHTML = `<div class="el-round k-${g.kind}">${gRoundHead(s, g)}
          <div class="el-intro" id="elIntro"><span>${gameIcon(g.kind)}${esc(GKIND[g.kind] || '')}</span><b id="elCd"></b></div>
          <div class="el-body" id="elBody" hidden>${gBody(s, g)}</div>
          <div class="el-meta" id="elMeta" hidden><span class="el-time"><b id="elT"></b>s</span><span class="el-ans"><b id="elA">0</b> of ${g.aliveN} answered</span></div>
        </div>`;
        const t0 = gStart(g), intro = g.introMs || 3500, close = (g.roundMs || 0) + (g.kind === 'tap' ? 2200 : 1200);
        let lastCd = '';
        const tick = () => {
          const el = Date.now() - t0, body = $('elBody');
          if (!body) return gStop();
          if (el < intro) {
            const show = el < intro - 3000 ? '' : String(Math.max(1, Math.ceil((intro - el) / 1000)));
            if (show !== lastCd) { lastCd = show; const b = $('elCd'); b.textContent = show; if (show) { b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); pulse.spike(.5); } }
            return;
          }
          if (body.hidden) { body.hidden = false; $('elMeta').hidden = false; $('elIntro').hidden = true; flashLights(); }
          const left = Math.max(0, (g.roundMs || 0) - el);
          $('elT').textContent = Math.ceil(left / 1000);
          $('elMeta').classList.toggle('hurry', left < 4000);
          const bar = $('elTbar'); if (bar) bar.style.transform = `scaleX(${(left / (1000 * (g.secs || 5))).toFixed(3)})`;
          if (el >= close) { gStop(); gAct(`end:${g.id}:${g.r}`); }
        };
        tick(); gTick = setInterval(tick, 100);
        return;
      }
      if (g.phase === 'result') {
        st.innerHTML = `<div class="el-round k-${g.kind}">${gRoundHead(s, g)}<div class="el-body">${gBody(s, g)}</div>${gResult(g)}</div>`;
        const res = g.res || {};
        if (g.kind === 'quiz') st.querySelectorAll('.el-opt').forEach(o => { const i = Number(o.dataset.i); o.classList.add(i === res.ans ? 'is-right' : 'is-wrong'); o.querySelector('em').textContent = ((res.counts || [])[i] || 0) + ''; });
        if (g.kind === 'flip') {
          const coin = $('elCoin'); coin.style.setProperty('--to', res.ans ? '1980deg' : '1800deg'); coin.classList.add('spin');
          st.querySelectorAll('.el-fs').forEach((f, i) => { f.querySelector('em').textContent = `${(res.counts || [])[i] || 0} picked`; gLater(() => f.classList.add(i === res.ans ? 'is-right' : 'is-wrong'), FX.reduce ? 0 : 2300); });
        }
        if (g.kind === 'tap') { const b = $('elTaps'); if (b) b.textContent = res.best || 0; const tb = $('elTbar'); if (tb) tb.style.transform = 'scaleX(0)'; }
        const wait = g.kind === 'flip' && !FX.reduce ? 2300 : 300;
        gLater(() => { const r = st.querySelector('.el-res'); if (r) r.classList.add('on'); if (!res.saved && res.out) { pulse.spike(1); flashLights(); } paintGame(latest || s); }, wait);
        if (g.aliveN === 1) gLater(() => gAct(`win:${g.id}`), wait + 4200);
        return;
      }
      if (g.phase === 'final') {
        const lotto = g.lotto || [];
        const reel = [];
        for (let i = 0; i < 5; i++) reel.push(...lotto);
        // the reel lands on the winner in its last lap, in the middle of the window (one name above, one below)
        const wi = reel.length - 2 * lotto.length + Math.max(0, lotto.findIndex(x => x.k === g.winner));
        st.innerHTML = `<div class="el-lot"><div class="el-rk">${gameIcon('lottery')}<span>Lottery final</span></div>
          <h2 class="el-q">${g.aliveN} still standing. Chance decides!</h2>
          <div class="el-reel"><div class="el-reel-in" id="elReel">${reel.map(x => `<div class="el-ri" style="--c:${gColor(x.p)}">${orbText(gColor(x.p), initials(x.p))}<span>${esc(PulseCore.playerName(x.p))}</span></div>`).join('')}</div><i class="el-reel-mark" aria-hidden="true"></i></div>
        </div>`;
        const inner = $('elReel'), item = inner.firstElementChild;
        const h = item ? item.getBoundingClientRect().height : 0;
        const spin = FX.reduce ? 0 : 6200;
        inner.style.setProperty('--y', `${-((wi - 1) * h)}px`);
        inner.style.setProperty('--dur', spin + 'ms');
        requestAnimationFrame(() => inner.classList.add('go'));
        gLater(() => { const w = inner.children[wi]; if (w) w.classList.add('win'); flashLights(); pulse.spike(1); }, spin + 150);
        gLater(() => gAct(`win:${g.id}`), spin + 2400);
        return;
      }
      if (g.phase === 'done') {
        const p = g.wp || {};
        st.innerHTML = `<div class="el-win">
          <div class="el-crown">${gameIcon('crown')}</div>
          <div class="el-wk">The last one standing is…</div>
          <div class="el-wname" style="--c:${gColor(p)}">${orbText(gColor(p), initials(p))}<b>${esc(PulseCore.playerName(p))}</b></div>
          <p class="el-wq">Is this you? <b>Stand up and show your phone!</b></p>
        </div>`;
        slam('WE HAVE A WINNER!'); flashLights();
        $('deck').classList.remove('shake'); void $('deck').offsetWidth; $('deck').classList.add('shake');
        gLater(() => { confetti.burst('cannons'); fireworks.start(); }, 600);
        gLater(() => confetti.burst('top'), 2200);
        gLater(() => fireworks.stop(), 8000);
      }
    }
    function paintGameNames(s) {
      const g = s.game || {}, list = g.list || [];
      let items = [];
      if (g.phase === 'lobby') items = list.map(x => ({ ...x, cls: '' }));
      else if (g.phase === 'play' || g.phase === 'final') items = list.filter(x => !x.out).map(x => ({ ...x, cls: '' }));
      else if (g.phase === 'result') items = list.filter(x => !x.out || x.out === g.r + 1).map(x => ({ ...x, cls: x.out ? 'gone' : '' }));
      else if (g.phase === 'done') items = list.filter(x => !x.out).map(x => ({ ...x, cls: x.k === g.winner ? 'win' : '' }));
      const box = $('elNames');
      if (box) box.dataset.msg = g.phase === 'lobby' ? 'Waiting for the first players…' : g.phase === 'ready' || !g.phase ? 'The names appear here when the lobby opens' : '';
      paintNames(items);
    }
    function paintGame(s) {
      const el = $('el');
      if (!el) return;
      const g = s.game || { phase: 'ready' }, rounds = (s.slide || {}).rounds || [];
      el.dataset.phase = g.phase;
      const cur = g.phase === 'play' || g.phase === 'result' ? g.r : g.phase === 'final' || g.phase === 'done' ? rounds.length : -1;
      $('elRounds').querySelectorAll('.el-rd').forEach(c => { const i = Number(c.dataset.i); c.classList.toggle('on', i === cur); c.classList.toggle('past', i < cur); });
      const n = g.phase === 'ready' ? s.connected || 0 : g.phase === 'lobby' ? g.joined || 0 : g.phase === 'result' && !(gRun.key && $('elStage').querySelector('.el-res.on')) ? (g.res ? g.res.before : g.aliveN) : g.phase === 'done' ? 1 : g.aliveN || 0;
      const nb = $('elN');
      if (nb.dataset.v !== String(n)) FX.tween(nb, n);
      $('elNl').textContent = g.phase === 'ready' ? `phone${n === 1 ? '' : 's'} connected` : g.phase === 'lobby' ? `player${n === 1 ? '' : 's'} in` : g.phase === 'done' ? 'winner' : g.phase === 'final' ? 'in the draw' : `still standing${g.roster ? ` of ${g.roster}` : ''}`;
      $('elHint').innerHTML = g.phase === 'ready' ? 'Scan the QR code with your phone camera to play'
        : g.phase === 'lobby' ? 'Scan to join. Your secret name pops up on this screen'
        : g.phase === 'play' ? esc(GHOW[g.kind] || '')
        : g.phase === 'result' ? (g.aliveN === 1 ? 'And then there was one…' : `${g.aliveN} still standing. Out? Keep cheering on your phone!`)
        : g.phase === 'final' ? 'Everyone still standing is in the draw'
        : 'Thanks for playing!';
      const key = `${g.id || ''}|${g.phase}|${g.r}`;
      if (key !== gRun.key) { gRun = { key }; gStage(s, g); if (g.phase !== 'result') paintGameNames(s); }
      else if (g.phase !== 'result' || $('elStage').querySelector('.el-res.on')) paintGameNames(s);
      if (g.phase === 'play') {
        const a = $('elA'); if (a) a.textContent = g.answered || 0;
        const tp = $('elTaps'); if (tp && tp.dataset.v !== String(g.taps || 0)) { FX.tween(tp, g.taps || 0); }
        // everyone answered: close the round a moment later (not the tap sprint: that runs its full time)
        if (g.kind !== 'tap' && g.aliveN && g.answered >= g.aliveN && !gRun.early && !$('elBody').hidden) { gRun.early = true; gLater(() => gAct(`end:${g.id}:${g.r}`), 1500); }
      }
    }

    // ---------- KUDOS WALL ----------
    // Colleagues thank each other from their phones. One card at a time is in the spotlight (a new one goes there
    // straight away); the rest form a living wall. The presenter can remove a card with a click (U brings it back).
    const KUDOS_KINDS = {
      thanks: { label: 'Thank you', icon: 'help:heart', c: '#5fb8ff' },
      hero: { label: 'Hero of the year', icon: 'help:trophy', c: '#ffc400' },
      team: { label: 'Team player', icon: 'help:team', c: '#a08cff' },
      calm: { label: 'Calm in the storm', icon: 'help:snow', c: '#8fd3ff' },
      boost: { label: 'Energy boost', icon: 'help:boost', c: '#2fc6e0' },
    };
    const kudosKind = k => KUDOS_KINDS[k] || KUDOS_KINDS.thanks;
    const kudosTilt = id => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return ((Math.abs(h) % 7) - 3) * .4; };
    const kudosCard = (k, cls = '') => {
      const m = kudosKind(k.kind);
      return `<div class="kd-card ${cls}" data-id="${esc(k.id)}" style="--c:${m.c};--t:${kudosTilt(k.id)}deg">
        <div class="kd-top"><span class="kd-ico">${icon(m.icon)}</span><span class="kd-kind">${esc(m.label)}</span></div>
        <div class="kd-to">For <b>${esc(k.to)}</b></div>
        <p class="kd-text">${esc(k.text)}</p>
      </div>`;
    };
    let kwKey = null, kwFeat = 0, kwSeen = new Set(), kwFeatId = '', kwSince = 0;
    function buildKudos(s) {
      const sl = s.slide || {};
      $('titleblock').innerHTML = `
        <div class="pk-head">
          <div>${bouncy(sl.title || 'Kudos wall', 'mid')}${sl.subtitle ? `<p class="sub">${ph(sl.subtitle)}</p>` : ''}</div>
          <div class="kw-join st" style="--i:1"><div class="qr">${T.qrHtml()}</div><div><b id="kwN" data-v="0">0</b><span>kudos sent</span><small>Scan to send one</small></div></div>
        </div>`;
      $('content').innerHTML = `<div class="kw" id="kw"><div class="kw-feature" id="kwFeature"></div><div class="kw-wall" id="kwWall"></div></div>`;
      $('source').textContent = T.canControl ? 'Click a card to remove it · U brings removed cards back' : 'Kudos wall';
      $('ticker').innerHTML = '';
      kwKey = null; kwFeat = 0; kwSeen = new Set(); kwFeatId = ''; kwSince = Date.now();
      // every card gets about seven seconds in the spotlight; a new kudos starts its own seven seconds
      const rotate = () => { if (!$('kw')) return; if (Date.now() - kwSince > 7000) { kwFeat++; showFeature(latest, true); kwSince = Date.now(); } later(rotate, 500); };
      later(rotate, 500);
      $('kw').addEventListener('click', e => {
        const c = e.target.closest('.kd-card[data-id]');
        if (c && T.canControl) T.act('kudos', 'hide:' + c.dataset.id);
      });
    }
    function showFeature(s, rotating) {
      const list = (s && s.kudos) || [], box = $('kwFeature');
      if (!box || !list.length) return;
      const f = list[kwFeat % list.length];
      if (f.id === kwFeatId) return;
      kwFeatId = f.id;
      kwSince = Date.now();
      box.innerHTML = kudosCard(f, 'feat');
      document.querySelectorAll('#kwWall .kd-card').forEach(c => c.classList.toggle('is-feat', c.dataset.id === f.id));
      if (!rotating) pulse.spike(.6);
    }
    function paintKudos(s) {
      const list = s.kudos || [], wall = $('kwWall');
      if (!wall) return;
      FX.tween($('kwN'), list.length);
      const key = list.map(k => k.id).join(',');
      if (key === kwKey) return;
      kwKey = key;
      if (!list.length) {
        $('kwFeature').innerHTML = `<div class="kd-card feat kd-invite"><div class="kd-top"><span class="kd-ico">${icon('help:heart')}</span><span class="kd-kind">Kudos</span></div>
          <p class="kd-text">Who deserves a thank-you?</p><div class="kd-to">Scan the code and send a kudos to a colleague or a whole team. It appears right here.</div></div>`;
        wall.innerHTML = [0, 1, 2, 3, 4, 5].map(i => `<div class="kd-card kd-ghost" style="--t:${(i % 3 - 1) * .5}deg"><i></i><i></i><i></i></div>`).join('');
        kwFeatId = '';
        return;
      }
      wall.querySelectorAll('.kd-ghost').forEach(g => g.remove());
      const fresh = list.filter(k => !kwSeen.has(k.id));
      const had = kwSeen.size > 0;
      fresh.forEach(k => kwSeen.add(k.id));
      // the wall: the latest cards, keeping the ones already there
      const old = new Map([...wall.querySelectorAll('.kd-card[data-id]')].map(c => [c.dataset.id, c]));
      const shown = list.slice(0, 14);
      shown.forEach(k => {
        let c = old.get(k.id);
        if (!c) { wall.insertAdjacentHTML('beforeend', kudosCard(k, had ? 'new' : '')); c = wall.lastElementChild; }
        wall.appendChild(c);
        old.delete(k.id);
      });
      old.forEach(c => c.remove());
      // a new kudos goes straight into the spotlight
      if (had && fresh.length) { kwFeat = list.indexOf(fresh[0]); kwFeatId = ''; }
      showFeature(s, !(had && fresh.length));
    }

    // ---------- live Q&A board ----------
    let qaKeyHost = '';
    function paintQa(s) {
      const board = $('qaBoard');
      if (!board) return;
      const list = (s.qa || []).slice(0, 7), more = (s.qa || []).length - list.length;
      const key = JSON.stringify([list, more]);
      if (key === qaKeyHost) return;
      qaKeyHost = key;
      if (!list.length) { board.innerHTML = '<div class="qa-wait"><b>Questions appear here</b><span>Scan the code and ask anything. It stays anonymous.</span></div>'; return; }
      const before = new Map([...board.querySelectorAll('.qa-card')].map(el => [el.dataset.id, el.getBoundingClientRect().top]));
      const old = new Map([...board.querySelectorAll('.qa-card')].map(el => [el.dataset.id, el]));
      board.querySelector('.qa-wait')?.remove();
      board.querySelector('.qa-more')?.remove();
      list.forEach((x, k) => {
        let el = old.get(x.id);
        if (!el) {
          el = document.createElement('div');
          el.className = 'card qa-card new'; el.dataset.id = x.id;
          el.innerHTML = '<div class="qa-votes"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3 L13.5 10 H2.5 Z" fill="currentColor"/></svg><b>0</b></div><p></p>';
          el.querySelector('p').textContent = x.text;
          if (T.canControl) el.onclick = () => T.act('qa', `${el.classList.contains('qa-done') ? 'hide' : 'done'}:${x.id}`);
          pulse.spike(.5);
        }
        const b = el.querySelector('.qa-votes b');
        if (b.textContent !== String(x.votes)) { b.textContent = x.votes; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
        el.classList.toggle('qa-done', x.done);
        el.classList.toggle('top', k === 0 && x.votes > 0 && !x.done);
        board.appendChild(el);
        old.delete(x.id);
      });
      old.forEach(el => el.remove());
      if (more > 0) board.insertAdjacentHTML('beforeend', `<div class="qa-more">+ ${more} more question${more === 1 ? '' : 's'}</div>`);
      // slide the cards from their old to their new place
      board.querySelectorAll('.qa-card').forEach(el => {
        const was = before.get(el.dataset.id);
        if (was == null) return;
        const dy = was - el.getBoundingClientRect().top;
        if (!dy) return;
        el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }

    function paint(s, meta) {
      if (s.stage === 'slide' && s.qa) paintQa(s);
      if (s.stage === 'slide' && s.tug) paintTug(s);
      if (s.stage === 'slide' && s.game) paintGame(s);
      if (s.stage === 'slide' && s.kudos) paintKudos(s);
      if (s.stage === 'slide' && s.awards) paintAwardsSlide(s);
      if (s.stage === 'slide' && s.slide && s.slide.type === 'film') paintFilm(s);
      if (s.stage === 'lobby') paintLobby(s);
      else if (s.stage === 'question') paintQuestion(s, meta);
      else if (s.stage === 'recap') paintRecap(s);
      else if (s.stage === 'finale') paintFinale(s);
      fresh = false;
    }

    // ---------- LOBBY ----------
    function buildLobby(s) {
      const L = s.lobby || {};
      $('titleblock').innerHTML = `${bouncy(L.title || 'Mood Pulse', 'big')}<p class="sub">${esc(L.intro || '')}</p>`;
      $('content').innerHTML = `
        <div class="lobby">
          <div class="card how st" style="--i:0">
            <div class="card-h"><b>How it works</b><span>One scan for the whole session</span></div>
            <div class="steps">
              <div class="step" style="--k:0"><div class="num">1</div><div class="sico">${PHONE}</div><b>Scan the code</b><span>No app, no login</span></div>
              <div class="arrow" style="--k:0"></div>
              <div class="step" style="--k:1"><div class="num">2</div><div class="sico">${orbIcon(LANES[1], 'signal:4')}</div><b>Vote and react</b><span>Polls, kudos, Q&amp;A and more</span></div>
              <div class="arrow" style="--k:1"></div>
              <div class="step" style="--k:2"><div class="num">3</div><div class="sico race-ico">${CROWN}${orbIcon(LANES[0], 'chart:rocket')}</div><b>Watch your answers</b><span>Live on this screen</span></div>
            </div>
          </div>
          <div class="card join-card call st" style="--i:1">
            <div class="join-k">Scan to join in</div>
            <div class="qr">${T.qrHtml()}</div>
            <div class="join-url">${esc(T.joinLabel || T.joinUrl.replace(/^https?:\/\//, ''))}</div>
            <div class="join-hint">No name · no login · 100% anonymous</div>
          </div>
          <div class="card players st" style="--i:2">
            <div class="players-n"><span id="joinedN" data-v="0">0</span><small>colleagues joined</small></div>
            <div class="chips" id="chips"><div class="chips-empty">Your secret player name appears here when you join…</div></div>
          </div>
        </div>`;
      $('source').textContent = 'Grab your phone';
      $('ticker').innerHTML = ['Scan the code to join', ...(s.ticker || [])].map(t => `<span class="joke">${esc(t)}</span>`).join('');
    }

    function paintLobby(s) {
      const n = s.connected || 0;
      const prev = Number($('joinedN').dataset.v || 0);
      FX.tween($('joinedN'), n);
      if (n > prev && !fresh) { pulse.spike(.7); flashLights(); }
      renderChips($('chips'), (s.players || []).slice(-24).reverse());
    }
    function renderChips(box, players) {
      if (!players.length) return;
      const want = players.map(p => `${p.a}-${p.n}-${p.c}`);
      const have = [...box.querySelectorAll('.chip')].map(c => c.dataset.k);
      if (want.join() === have.join()) return;
      const old = new Set(have);
      box.innerHTML = players.map((p, i) => {
        const k = want[i];
        return `<div class="chip ${old.has(k) ? '' : 'pop'}" data-k="${k}" style="--c:${LANES[p.c % LANES.length]};--d:${(hash(k) % 20) / 10}s">${orbText(LANES[p.c % LANES.length], initials(p))}<span>${esc(PulseCore.playerName(p))}</span></div>`;
      }).join('');
    }

    // ---------- QUESTION ----------
    function buildQuestion(s) {
      if (s.question.type === 'award') return buildAward(s);
      if (s.question.type === 'nextword') return buildNextWord(s);
      if (s.question.type === 'spot') return buildSpot(s);
      if (s.question.type === 'rate') return buildRate(s);
      const q = s.question, scored = q.options.some(o => typeof o.score === 'number');
      $('titleblock').innerHTML = `
        <div class="qrow">
          <div class="qbadge">${qbadge(s)}</div>
          <div class="qtext"><h1 id="qtitle">${esc(q.title)}</h1>${q.context ? `<div class="ctx">${esc(q.context)}</div>` : ''}</div>
          <div class="timer" id="timer" hidden>
            <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="t-bg" cx="50" cy="50" r="42"/><circle class="t-fg" id="tfg" cx="50" cy="50" r="42" pathLength="100"/></svg>
            <b id="tnum">25</b>
          </div>
        </div>
        <div class="banner" id="banner"></div>`;
      $('content').innerHTML = `
        <div class="body" id="body">
          <div class="card race st" id="race" style="--i:0">
            <div class="card-h"><b>The race</b><span id="nlabel"></span></div>
            <div class="lanes">
              ${q.options.map((o, i) => `
                <div class="lane" data-id="${esc(o.id)}" style="--c:${LANES[i % LANES.length]};--i:${i}">
                  <div class="badge"><span class="ic">${icon(o.icon)}</span><span class="lab">${esc(o.label)}</span></div>
                  <div class="track">
                    <div class="trail"></div>
                    ${FLAG}
                    <div class="runner" style="--f:0">
                      ${o.note ? `<div class="bubble">${esc(o.note)}</div>` : ''}
                      ${CROWN}
                      <div class="body-wrap" style="--d:${(i * .37).toFixed(2)}s">${orb(LANES[i % LANES.length])}</div>
                    </div>
                  </div>
                  <div class="pct" data-v="0">0%</div>
                </div>`).join('')}
            </div>
          </div>
          <div class="right">
            <div class="card words st" style="--i:1">
              <div class="card-h"><b>In your words</b><span id="wlabel"></span></div>
              <div class="cloud ${T.canControl ? 'can-edit' : ''}" id="cloud"><div class="w" id="measure" style="visibility:hidden;transition:none"><i></i></div></div>
              <div class="cloud-empty" id="cloudEmpty">Type a word on your phone<br>and watch it pop up here</div>
            </div>
            <div class="minis">
              <div class="card mini meter st" style="--i:2" id="meterCard">
                ${scored ? `<div class="mini-k">${esc(q.meterLabel || 'Team energy')}</div>
                  <svg class="gauge" viewBox="0 0 120 70" aria-hidden="true">
                    <path d="M12 62 A48 48 0 0 1 26.1 28.1" class="seg" stroke="#2a1fd1"/>
                    <path d="M26.1 28.1 A48 48 0 0 1 60 14" class="seg" stroke="#3b6fff"/>
                    <path d="M60 14 A48 48 0 0 1 93.9 28.1" class="seg" stroke="#5fb8ff"/>
                    <path d="M93.9 28.1 A48 48 0 0 1 108 62" class="seg" stroke="#8fd3ff"/>
                    <g class="needle" id="needle"><path d="M60 62 L60 22" stroke="#ffffff" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="62" r="7" fill="#ffffff"/></g>
                  </svg>
                  <div class="mini-v"><span id="k-avg" data-v="0">?</span><small>/ 5</small></div>
                  ${s.compare ? `<div class="mini-cmp" id="cmp" hidden></div>` : ''}`
                : `<div class="mini-k">In the lead</div><div class="leader" id="leader"><span class="q">?</span></div>`}
              </div>
              <div class="card mini qr-mini st" style="--i:3" id="joinCard">
                <div class="mini-k">Scan to play</div>
                <div class="qr">${T.qrHtml()}</div>
                <div class="mini-n"><b id="k-n" data-v="0">0</b> votes</div>
              </div>
            </div>
          </div>
        </div>`;
    }

    function paintQuestion(s, meta) {
      if (s.question.type === 'award') return paintAward(s, meta);
      if (s.question.type === 'nextword') return paintNextWord(s);
      if (s.question.type === 'spot') return paintSpot(s);
      if (s.question.type === 'rate') return paintRate(s);
      const q = s.question, n = s.stats.n;
      $('body').classList.toggle('concealed', !s.revealed);
      $('race').classList.toggle('racing', !s.revealed);
      $('joinCard').classList.toggle('call', n < 3);
      $('nlabel').textContent = n ? `${n} vote${n === 1 ? '' : 's'}` : 'Waiting for votes…';

      const key = s.revealed ? 'r:' + s.takeaway : n ? 'v' : 'w';
      if (key !== titleKey) {
        titleKey = key;
        const b = $('banner');
        b.className = 'banner ' + (s.revealed && s.takeaway ? 'result' : 'hint');
        b.innerHTML = s.revealed && s.takeaway ? emphasise(s.takeaway) : n ? 'Votes are pouring in… who will win the race?' : 'Grab your phone, scan the code, pick your answer!';
        if (s.revealed && s.takeaway) FX.splitWords(b, 45);
        b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
      }

      const max = Math.max(1, ...Object.values(s.counts));
      [...document.querySelectorAll('.lane')].forEach(lane => {
        const c = s.counts[lane.dataset.id] || 0, pct = n ? Math.round(100 * c / n) : 0;
        lane.querySelector('.runner').style.setProperty('--f', (c / max).toFixed(3));
        lane.querySelector('.trail').style.setProperty('--f', (c / max).toFixed(3));
        FX.tween(lane.querySelector('.pct'), pct, v => Math.round(v) + '%');
        lane.classList.toggle('top', n > 0 && lane.dataset.id === s.stats.topId);
      });
      FX.tween($('k-n'), n);
      // after the reveal the race turns into a ranked bar chart (a moment later, so the race result lands first)
      if (!s.revealed || !n) rankResults(null);
      else if (revealedPrev === false) later(() => latest && latest.revealed && rankResults(latest), 1300);
      else rankResults(s);
      if ($('needle')) {
        if (s.revealed && s.stats.avg != null) { $('needle').style.setProperty('--a', ((s.stats.avg - 1) / 4 * 180 - 90).toFixed(1) + 'deg'); FX.tween($('k-avg'), s.stats.avg, v => v.toFixed(1)); }
        else $('k-avg').textContent = '?';
        if ($('cmp')) {
          const c = s.compare, show = s.revealed && c && c.avg != null && s.stats.avg != null;
          $('cmp').hidden = !show;
          if (show) { const d = +(s.stats.avg - c.avg).toFixed(1); $('cmp').innerHTML = `${esc(c.label)}: <b>${c.avg}</b> <span class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(d)}</span>`; }
        }
      } else {
        const opt = q.options.find(o => o.id === s.stats.topId), i = q.options.indexOf(opt);
        const html = s.revealed && opt ? `${orbIcon(LANES[i % LANES.length], opt.icon)}<b>${esc(opt.label)}</b>` : '<span class="q">?</span>';
        if ($('leader').dataset.k !== html) { $('leader').dataset.k = html; $('leader').innerHTML = html; }
      }
      if (meta.pop) hop(meta.pop);
      scheduleCloud(s);

      // live words, with a light-hearted ticker line after every few words (or only jokes until words arrive)
      const jokes = s.ticker || [], words = s.recent || [];
      const parts = [];
      words.forEach((w, k) => { parts.push(`<span>${esc(w)}</span>`); if (k % 4 === 3 && jokes.length) parts.push(`<span class="joke">${esc(jokes[(s.index + k) % jokes.length])}</span>`); });
      if (!words.length) jokes.forEach(j => parts.push(`<span class="joke">${esc(j)}</span>`));
      const tick = parts.join('');
      if (tick !== lastTicker) { lastTicker = tick; $('ticker').innerHTML = tick; }
      $('source').textContent = words.length ? 'Live feed' : 'Finance news';

      if (!s.revealed && s.timeLeft > 0) startTimer(s.timeLeft, s.timerTotal);
      else stopTimer(!s.revealed && s.timerTotal > 0);
      if (revealedPrev === false && s.revealed) revealMoment(timesUp ? "TIME'S UP!" : 'REVEAL!');
      revealedPrev = s.revealed;

      if (lastN !== null && n > lastN) {
        const hit = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500].find(m => lastN < m && n >= m);
        if (hit) { FX.toast($('toast'), `🎉 ${hit} votes and counting!`); confetti.burst('top'); }
      }
      lastN = n;
    }

    // The question header shared by the AI warm-up screens: badge, title, context, timer and banner.
    const qHead = (s, q) => `
        <div class="qrow">
          <div class="qbadge">${qbadge(s)}</div>
          <div class="qtext"><h1 id="qtitle">${esc(q.title)}</h1>${q.context ? `<div class="ctx">${esc(q.context)}</div>` : ''}</div>
          <div class="timer" id="timer" hidden>
            <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="t-bg" cx="50" cy="50" r="42"/><circle class="t-fg" id="tfg" cx="50" cy="50" r="42" pathLength="100"/></svg>
            <b id="tnum">25</b>
          </div>
        </div>
        <div class="banner" id="banner"></div>`;
    function setBanner(key, html, result) {
      if (key === titleKey) return;
      titleKey = key;
      const b = $('banner');
      b.className = 'banner ' + (result ? 'result' : 'hint');
      b.innerHTML = html;
      if (result) FX.splitWords(b, 45);
      b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
    }
    // timer, the reveal moment and the vote milestones, as on a normal poll
    function questionTail(s, n) {
      if (!s.revealed && s.timeLeft > 0) startTimer(s.timeLeft, s.timerTotal);
      else stopTimer(!s.revealed && s.timerTotal > 0);
      if (revealedPrev === false && s.revealed) revealMoment(timesUp ? "TIME'S UP!" : 'REVEAL!');
      revealedPrev = s.revealed;
      if (lastN !== null && n > lastN) {
        const hit = [10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500].find(m => lastN < m && n >= m);
        if (hit) FX.toast($('toast'), `${hit} answers and counting!`);
      }
      lastN = n;
    }

    // ---------- AI WARM-UP: guess the next word ----------
    // question = { type: 'nextword', sentence: 'The results were better than ___', options: [{ id: 'w', label: 'Your word' }],
    //              model: [{ word, p }], lesson }. Phones type one word; the room's words form the cloud. On the reveal
    // the blank fills with the model's pick and its ranking (an illustration) appears next to the room's words.
    const sentenceHtml = (q, fill) => {
      const [a, b = ''] = String(q.sentence || '').split(/_{2,}/);
      return `${esc(a)}<span class="nw-blank${fill ? ' filled' : ''}">${fill ? esc(fill) : '<i></i><i></i><i></i>'}</span>${esc(b)}`;
    };
    function buildNextWord(s) {
      const q = s.question;
      $('titleblock').innerHTML = qHead(s, q);
      $('content').innerHTML = `
        <div class="nw" id="nw">
          <div class="card nw-sent st" style="--i:0">
            <p class="nw-text" id="nwText">${sentenceHtml(q)}</p>
            <div class="nw-scan"><div class="qr">${T.qrHtml()}</div><div><b id="k-n" data-v="0">0</b><span>answers</span></div></div>
          </div>
          <div class="nw-grid">
            <div class="card words st" style="--i:1">
              <div class="card-h"><b>The room</b><span id="wlabel"></span></div>
              <div class="cloud ${T.canControl ? 'can-edit' : ''}" id="cloud"><div class="w" id="measure" style="visibility:hidden;transition:none"><i></i></div></div>
              <div class="cloud-empty" id="cloudEmpty">Type your next word on your phone<br>and watch the room's words appear</div>
            </div>
            <div class="card nw-model st" style="--i:2" id="nwModel">
              <div class="card-h"><b>A language model</b><span>Illustration</span></div>
              <div class="nw-wait" id="nwWait"><div class="nw-dots"><i></i><i></i><i></i></div><span>Its pick is revealed after yours</span></div>
              <div class="nw-bars" id="nwBars">${(q.model || []).map((m, k) => `
                <div class="nw-bar ${k === 0 ? 'top' : ''}" style="--k:${k};--p:${Math.max(0, Math.min(100, Number(m.p) || 0))}">
                  <span class="nw-w">${esc(m.word)}</span><span class="nw-track"><i></i></span><b>${Math.round(Number(m.p) || 0)}%</b>
                </div>`).join('')}</div>
              ${q.lesson ? `<p class="nw-lesson" id="nwLesson">${esc(q.lesson)}</p>` : ''}
            </div>
          </div>
        </div>`;
      $('source').textContent = 'AI warm-up';
      $('ticker').innerHTML = '';
    }
    function paintNextWord(s) {
      const q = s.question, n = s.stats.n;
      const top = Object.entries(s.words || {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      const total = Object.values(s.words || {}).reduce((a, c) => a + c, 0);
      const model = (q.model || [])[0];
      FX.tween($('k-n'), n);
      $('nw').classList.toggle('revealed', !!s.revealed);
      const fill = s.revealed && model ? model.word : '';
      const txt = $('nwText');
      if (txt.dataset.f !== fill) { txt.dataset.f = fill; txt.innerHTML = sentenceHtml(q, fill); }
      if (s.revealed) {
        const same = top && model && norm(top[0]) === norm(model.word);
        const pct = top && total ? Math.round(100 * top[1] / total) : 0;
        const html = !top ? emphasise(`A language model would pick “${model ? model.word : '?'}”`)
          : same ? emphasise(`${pct}% of you picked “${top[0]}”. So would a language model.`)
          : emphasise(`You picked “${top[0]}”. A language model would pick “${model ? model.word : '?'}”.`);
        setBanner('r:' + html, html, true);
      } else setBanner(n ? 'v' : 'w', n ? 'Words are coming in… what is the most likely next word?' : 'Grab your phone and finish the sentence with one word', false);
      scheduleCloud(s);
      $('source').textContent = 'AI warm-up';
      questionTail(s, n);
    }
    const norm = w => String(w || '').toLowerCase().trim();

    // ---------- AI WARM-UP: spot the hallucination ----------
    // question = { type: 'spot', prompt, options: [{ id, label (a sentence), correct? }], explain, lesson }.
    // The big screen shows an assistant's answer; phones pick the sentence they think is made up. On the reveal the
    // made-up sentence is marked, with how many spotted it and why it is wrong. "correct" never goes to the phones.
    function buildSpot(s) {
      const q = s.question;
      $('titleblock').innerHTML = qHead(s, q);
      $('content').innerHTML = `
        <div class="spot" id="sp">
          <div class="card sp-chat st" style="--i:0">
            <div class="sp-head"><span class="sp-ava">${icon('help:spark')}</span><div><b>AI assistant</b>${q.prompt ? `<small>${esc(q.prompt)}</small>` : ''}</div></div>
            <ol class="sp-list">${q.options.map((o, k) => `
              <li class="sp-s" data-id="${esc(o.id)}" style="--k:${k}">
                <span class="sp-num">${k + 1}</span>
                <span class="sp-text">${esc(String(o.label).replace(/[\[\]]/g, ''))}</span>
                <span class="sp-res"><span class="sp-track"><i></i></span><b class="sp-pct">0%</b></span>
                <span class="sp-stamp">Made up</span>
              </li>`).join('')}</ol>
          </div>
          <div class="sp-side">
            <div class="card mini qr-mini st" style="--i:1">
              <div class="mini-k">Which one is made up?</div>
              <div class="qr">${T.qrHtml()}</div>
              <div class="mini-n"><b id="k-n" data-v="0">0</b> answers</div>
            </div>
            <div class="card sp-why st" style="--i:2" id="spWhy">
              <div class="mini-k">Why it is wrong</div>
              <p>${esc(q.explain || '')}</p>
              ${q.lesson ? `<p class="sp-lesson">${esc(q.lesson)}</p>` : ''}
            </div>
          </div>
        </div>`;
      $('source').textContent = 'AI warm-up';
      $('ticker').innerHTML = '';
    }
    function paintSpot(s) {
      const q = s.question, n = s.stats.n, made = q.options.find(o => o.correct);
      FX.tween($('k-n'), n);
      $('sp').classList.toggle('revealed', !!s.revealed);
      document.querySelectorAll('.sp-s').forEach(li => {
        const c = s.counts[li.dataset.id] || 0, pct = n ? Math.round(100 * c / n) : 0;
        li.classList.toggle('made', !!(s.revealed && made && made.id === li.dataset.id));
        li.style.setProperty('--f', s.revealed ? pct / 100 : 0);
        FX.tween(li.querySelector('.sp-pct'), s.revealed ? pct : 0, v => Math.round(v) + '%');
      });
      if (s.revealed) {
        const pct = n && made ? Math.round(100 * (s.counts[made.id] || 0) / n) : 0;
        const html = !n ? emphasise('The made-up sentence is marked') : pct >= 60 ? emphasise(`Sharp eyes: ${pct}% spotted it`)
          : pct >= 30 ? emphasise(`${pct}% spotted it. Convincing, right?`) : emphasise(`Only ${pct}% spotted it. That is how convincing AI can sound.`);
        setBanner('r:' + html, html, true);
      } else setBanner(n ? 'v' : 'w', n ? 'Answers are coming in… which sentence did the AI make up?' : 'One sentence is made up. Find it on your phone', false);
      questionTail(s, n);
    }

    // ---------- FILM: a private HTML film (for example a teaser with sound), full screen ----------
    // slide = { type: 'film', media: '<id>', title }. The film is fetched with the presenter key (never in the public
    // pages) and plays in a sandboxed frame: it runs its own scripts but cannot reach this page. It starts when the
    // screen opens; H (or Reveal on the phone remote) skips it or plays it again. Leaving the screen stops it.
    let filmFrame = null, filmLast = 0;
    // A small bridge inside the film: it passes play / skip / stop on to the film and reports back when it starts,
    // ends or waits for a click (when the browser holds the sound back). It knows teasers with a .z2a API
    // (an element with .z2a) and plain <video>.
    const FILM_BRIDGE = `<script>(() => {
      const tell = (s, extra) => parent.postMessage(Object.assign({ pulseFilmState: s }, extra || {}), '*');
      const teaser = () => { const r = document.querySelector('[data-z2a-teaser]'); return r && r.z2a ? r.z2a : null; };
      addEventListener('message', e => {
        const m = e.data && e.data.pulseFilm; if (!m) return;
        const z = teaser(), v = document.querySelector('video');
        if (z) { if (m === 'stop') z.reset(); else if (m === 'play' || (m === 'toggle' && z.state !== 'playing')) z.play(); else z.finish(); }
        else if (v) { if (m === 'stop') { v.pause(); v.currentTime = 0; } else if (m === 'play' || (m === 'toggle' && v.paused)) { if (v.ended) v.currentTime = 0; v.play(); } else { v.currentTime = v.duration || 0; } }
      });
      document.addEventListener('z2a-start', () => tell('playing'), true);
      document.addEventListener('z2a-end', () => tell('done'), true);
      document.addEventListener('z2a-ready', () => { const z = teaser(); if (z) tell('ready', { duration: z.duration }); setTimeout(() => { const z2 = teaser(); if (z2 && z2.state === 'gate') tell('gate'); }, 900); }, true);
      const v = document.querySelector('video');
      if (v) { v.addEventListener('loadedmetadata', () => tell('ready', { duration: v.duration })); v.addEventListener('play', () => tell('playing')); v.addEventListener('ended', () => tell('done')); }
    })();<\/script>`;
    // The film opens inside the slide: the deck's header, title and footer stay, and in the middle the HTML file
    // itself opens in a frame (it stays HTML: nothing is turned into a video). With "fullscreen": true it covers
    // the whole screen instead.
    let filmShow = null;
    function filmFrameFor(html, sl) {
      const f = document.createElement('iframe');
      f.className = 'film-frame'; f.title = sl.title || 'Film';
      f.setAttribute('sandbox', 'allow-scripts');
      f.setAttribute('allow', 'autoplay; fullscreen');
      f.srcdoc = /<\/body>/i.test(html) ? html.replace(/<\/body>(?![\s\S]*<\/body>)/i, FILM_BRIDGE + '</body>') : html + FILM_BRIDGE;
      return f;
    }
    function buildFilm(s) {
      const sl = s.slide || {}, idx = s.index, full = !!sl.fullscreen;
      filmLast = s.film ? s.film.at : 0; filmShow = null;
      $('source').textContent = sl.label || sl.title || 'Film';
      $('ticker').innerHTML = '';
      const missing = `This film is not uploaded yet.${T.canControl ? ` Put it in media/${esc(sl.media || '…')}.html and run npm run content:push.` : ''}`;
      const load = T.media ? T.media(sl.media) : Promise.reject(new Error('no media'));
      if (full) {
        $('titleblock').innerHTML = '';
        $('content').innerHTML = `<div class="film" id="film"><div class="film-wait" id="filmWait"><div class="nw-dots"><i></i><i></i><i></i></div><span>Loading the film…</span></div></div>`;
        $('deck').classList.add('cinema');
        load.then(html => {
          if (!$('film') || !latest || latest.index !== idx) return;
          const f = filmFrameFor(html, sl);
          $('film').appendChild(f); filmFrame = f;
          f.addEventListener('load', () => { const w = $('filmWait'); if (w) w.remove(); });
        }).catch(() => { const w = $('filmWait'); if (w) w.innerHTML = `<span>${missing}</span>`; });
        return;
      }
      $('titleblock').innerHTML = sl.title ? `${bouncy(sl.title, 'mid')}${sl.subtitle ? `<p class="sub">${ph(sl.subtitle)}</p>` : ''}` : '';
      $('content').innerHTML = `<div class="film-slide" id="film"><div class="film-box"><div class="film-player" id="filmPlayer"></div></div></div>`;
      // the frame opens (CSS); the HTML fades in once it really starts, so its end card never flashes first
      Promise.all([load, new Promise(res => later(res, 900))]).then(([html]) => {
        if (!$('filmPlayer') || !latest || latest.index !== idx) return;
        const f = filmFrameFor(html, sl);
        $('filmPlayer').appendChild(f); filmFrame = f;
        filmShow = () => f.classList.add('in');
        f.addEventListener('load', () => later(() => filmShow && filmShow(), 6000));   // HTML without the bridge shows after a moment
      }).catch(() => { const p = $('filmPlayer'); if (p) p.innerHTML = `<span class="film-miss">${missing}</span>`; });
    }
    function paintFilm(s) {
      const f = s.film;
      if (!f || f.at <= filmLast) return;
      filmLast = f.at;
      if (filmFrame && filmFrame.contentWindow) filmFrame.contentWindow.postMessage({ pulseFilm: f.cmd }, '*');
    }
    addEventListener('message', e => {
      if (!filmFrame || e.source !== filmFrame.contentWindow || !e.data || !e.data.pulseFilmState) return;
      const st = e.data.pulseFilmState;
      if (st === 'gate') FX.toast($('toast'), 'Click the film once to start it with sound');
      if ((st === 'playing' || st === 'done' || st === 'gate') && filmShow) filmShow();
    });
    // fetch the films a little after start, so they are ready when their screen comes up
    setTimeout(() => {
      const cfg = T.config || null;
      if (cfg && T.media) (cfg.show || []).filter(st => st.type === 'film' && st.media).forEach(st => T.media(st.media).catch(() => {}));
    }, 2500);

    // ---------- LOCAL SLIDE: a file from this laptop (for example a confidential slide) ----------
    // slide = { type: 'local', local: '<id>', title?, subtitle?, label? }. The presenter chooses the file (PNG, JPG or
    // PDF) or drags it in; the browser keeps it on this laptop (see local.js). Nothing is uploaded anywhere, and the
    // phones only see "Look up!". The slide's header, title and footer stay around it, as with a film.
    let localUrl = null, localRefresh = null, rmArmed = 0;
    const LOCK_ICO = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
    function buildLocal(s) {
      const sl = s.slide || {}, id = sl.local || 'slide', idx = s.index;
      $('titleblock').innerHTML = sl.title ? `${bouncy(sl.title, 'mid')}${sl.subtitle ? `<p class="sub">${ph(sl.subtitle)}</p>` : ''}` : '';
      $('content').innerHTML = `<div class="film-slide lc" id="lc"><div class="film-box"><div class="film-player lc-frame" id="lcFrame"></div></div><input type="file" id="lcFile" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,application/pdf" hidden></div>`;
      $('source').textContent = sl.label || sl.title || 'Shown from this laptop only';
      $('ticker').innerHTML = '';
      const load = f => {
        if (!f || !T.canControl) return;
        if (!/^image\/(png|jpeg|webp|gif|svg\+xml)$|^application\/pdf$/.test(f.type)) { FX.toast($('toast'), 'Use an image (PNG or JPG) or a PDF'); return; }
        if (f.size > 60 * 1024 * 1024) { FX.toast($('toast'), 'That file is too big (60 MB at most)'); return; }
        PulseLocal.put(id, f).then(show);
      };
      const show = () => (root.PulseLocal ? PulseLocal.get(id) : Promise.resolve(null)).then(v => {
        const fr = $('lcFrame');
        if (!fr || !latest || latest.index !== idx) return;
        if (localUrl) { URL.revokeObjectURL(localUrl); localUrl = null; }
        if (!v) {
          fr.classList.remove('has');
          fr.innerHTML = T.canControl
            ? `<div class="lc-empty"><span class="lc-ico">${LOCK_ICO}</span><b>Load this slide from your laptop</b><span>Choose a PNG, JPG or PDF, or drag it here. It stays on this laptop: nothing is uploaded, and the phones do not get it.</span><button class="lc-btn" id="lcPick" type="button">Choose file…</button></div>`
            : `<div class="lc-empty"><span class="lc-ico">${LOCK_ICO}</span><b>This slide is shown from the presenter's laptop</b></div>`;
          const b = $('lcPick'); if (b) b.onclick = () => $('lcFile').click();
          return;
        }
        localUrl = URL.createObjectURL(v.blob);
        fr.classList.add('has');
        fr.innerHTML = (v.type === 'application/pdf'
          ? `<iframe class="lc-doc" src="${localUrl}#toolbar=0&navpanes=0&view=Fit" title="${esc(v.name)}"></iframe>`
          : `<img class="lc-doc" src="${localUrl}" alt="">`)
          + (T.canControl ? `<div class="lc-tools"><span>${LOCK_ICO}${esc(v.name)} · on this laptop only</span><button type="button" id="lcRe">Replace</button><button type="button" id="lcRm">Remove</button></div>` : '');
        const re = $('lcRe'), rm = $('lcRm');
        if (re) re.onclick = () => $('lcFile').click();
        if (rm) rm.onclick = () => {
          if (Date.now() - rmArmed > 3000) { rmArmed = Date.now(); rm.textContent = 'Click again to remove'; setTimeout(() => { if ($('lcRm')) $('lcRm').textContent = 'Remove'; }, 3000); return; }
          rmArmed = 0; PulseLocal.remove(id).then(show);
        };
      });
      localRefresh = show;
      $('lcFile').onchange = e => { load(e.target.files && e.target.files[0]); e.target.value = ''; };
      const lc = $('lc');
      lc.addEventListener('dragover', e => { if (!T.canControl) return; e.preventDefault(); $('lcFrame').classList.add('drop'); });
      lc.addEventListener('dragleave', e => { if (!lc.contains(e.relatedTarget)) $('lcFrame').classList.remove('drop'); });
      lc.addEventListener('drop', e => { if (!T.canControl) return; e.preventDefault(); $('lcFrame').classList.remove('drop'); load(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]); });
      show();
    }
    // a file loaded in another window on this laptop (the presenter view) shows up here straight away
    if (root.PulseLocal) PulseLocal.onChange(() => { if (latest && latest.slide && latest.slide.type === 'local' && localRefresh) localRefresh(); });

    // ---------- NEW JOINERS: headshots from this laptop ----------
    // Each card on a "shoutouts" slide can show a photo instead of the initials. The presenter hovers a card and
    // clicks the camera, or drags photos onto the cards (several at once fill the next cards). Like a local slide,
    // the browser keeps them on this laptop only (PulseLocal): nothing is uploaded, and the phones never get them.
    // A photo belongs to the card's position, or to the person's "photo" id when the content gives one.
    const CAMERA_ICO = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5h3l1.6-2.5h6.8L17 8.5h3a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/></svg>';
    const PHOTO_TYPES = /^image\/(png|jpeg|webp|gif)$/;
    let photoUrls = [], photoRefresh = null, photoArmed = { k: -1, at: 0 };
    const joinerKey = (s, k, kind) => `${(s.slide && s.slide.local) || 'welcome-' + s.index}:${kind}:${((s.slide.people || [])[k] || {}).photo || k}`;
    const photoId = (s, k) => joinerKey(s, k, 'photo');
    // a new colleague's colour: "ring" in the content (a team colour such as "orange", or a #hex), else the lane colour
    const RINGS = { orange: '#ff8a3d', green: '#3fd08a', yellow: '#ffd23f', purple: '#b18cff', blue: '#5fb8ff', teal: '#2fc6e0', pink: '#ff7eb6', red: '#ff5f6d' };
    const ringOf = p => { const r = String((p && p.ring) || '').trim().toLowerCase(); return RINGS[r] || (/^#[0-9a-f]{3}([0-9a-f]{3})?$/.test(r) ? r : ''); };
    const joinerColor = (p, k) => ringOf(p) || LANES[k % LANES.length];
    const initials = name => String(name || '?').replace(/[\[\]]/g, '').split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase() || '★';
    // phone photos are often 5 to 10 MB: keep a copy of at most 1000 px, which is plenty for a circle on screen
    async function shrinkPhoto(f) {
      try {
        const url = URL.createObjectURL(f);
        const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
        URL.revokeObjectURL(url);
        const sc = Math.min(1, 1000 / Math.max(img.naturalWidth, img.naturalHeight));
        if (sc === 1 && f.size < 1.5e6) return f;
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * sc); c.height = Math.round(img.naturalHeight * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        const png = f.type === 'image/png', b = await new Promise(res => c.toBlob(res, png ? 'image/png' : 'image/jpeg', 0.9));
        return b ? new File([b], f.name.replace(/\.\w+$/, '') + (png ? '.png' : '.jpg'), { type: b.type }) : f;
      } catch (e) { return f; }
    }
    function joinerPhotos(s) {
      const idx = s.index, people = (s.slide && s.slide.people) || [];
      let target = 0;
      const show = () => Promise.all(people.map((p, k) => root.PulseLocal ? PulseLocal.get(photoId(s, k)) : null)).then(vals => {
        if (!latest || latest.index !== idx || !$('shouts')) return;
        photoUrls.forEach(u => URL.revokeObjectURL(u)); photoUrls = [];
        let n = 0;
        vals.forEach((v, k) => {
          const card = document.querySelector(`.s-shout[data-k="${k}"]`); if (!card) return;
          const img = card.querySelector('.s-photo'), av = card.querySelector('.s-avatar');
          if (v && v.blob) { const u = URL.createObjectURL(v.blob); photoUrls.push(u); img.src = u; n++; }
          else img.removeAttribute('src');
          av.classList.toggle('has', !!(v && v.blob));
        });
      });
      photoRefresh = show;
      if (T.canControl) {
        const load = async (files, from) => {
          const list = [...(files || [])].filter(f => PHOTO_TYPES.test(f.type));
          if (!list.length) { if (files && files.length) FX.toast($('toast'), 'Use a JPG or PNG photo'); return; }
          // fill this card and the next ones; dropped on the grid itself, fill the empty cards first
          let ks = people.map((p, k) => k).filter(k => k >= from);
          if (from < 0) {
            const have = await Promise.all(people.map((p, k) => PulseLocal.get(photoId(s, k))));
            ks = people.map((p, k) => k).filter(k => !have[k]).concat(people.map((p, k) => k).filter(k => have[k]));
          }
          for (let i = 0; i < list.length && i < ks.length; i++) await PulseLocal.put(photoId(s, ks[i]), await shrinkPhoto(list[i]));
          if (list.length > ks.length) FX.toast($('toast'), `${ks.length} photo${ks.length === 1 ? '' : 's'} added: there ${ks.length === 1 ? 'is' : 'are'} no more cards`);
          show();
        };
        const grid = $('shouts'), input = $('shFile');
        input.onchange = e => { load(e.target.files, target); e.target.value = ''; };
        grid.addEventListener('click', e => {
          const b = e.target.closest('button[data-a]'), card = e.target.closest('.s-shout'); if (!b || !card) return;
          const k = Number(card.dataset.k);
          if (b.dataset.a === 'add') { target = k; input.click(); return; }
          if (photoArmed.k !== k || Date.now() - photoArmed.at > 3000) {
            photoArmed = { k, at: Date.now() }; b.textContent = 'Click again to remove';
            setTimeout(() => { if (b.isConnected) b.textContent = 'Remove'; }, 3000); return;
          }
          photoArmed = { k: -1, at: 0 }; PulseLocal.remove(photoId(s, k)).then(show);
        });
        grid.addEventListener('dragover', e => {
          e.preventDefault();
          grid.querySelectorAll('.s-shout.drop').forEach(c => c.classList.remove('drop'));
          const card = e.target.closest('.s-shout'); if (card) card.classList.add('drop');
        });
        grid.addEventListener('dragleave', e => { if (!grid.contains(e.relatedTarget)) grid.querySelectorAll('.s-shout.drop').forEach(c => c.classList.remove('drop')); });
        grid.addEventListener('drop', e => {
          e.preventDefault();
          grid.querySelectorAll('.s-shout.drop').forEach(c => c.classList.remove('drop'));
          const card = e.target.closest('.s-shout');
          load(e.dataTransfer && e.dataTransfer.files, card ? Number(card.dataset.k) : -1);
        });
      }
      show();
    }
    // Names, job titles and teams typed on the slide itself (presenter screen): click one and type, Enter goes
    // to the next one. Kept on this laptop only (PulseLocal), never in the content, never online, never on phones.
    let textRefresh = null, textQueue = Promise.resolve();
    // content: { name, title, team }; older content used "team" for the job title and had no team field
    const FIELD = { name: { max: 40, ph: '[Name]', of: p => p.name }, title: { max: 60, ph: '[Job title]', of: p => 'title' in p ? p.title : p.team },
      team: { max: 50, ph: '[Team]', of: p => 'title' in p ? p.team : '' } };
    function joinerTexts(s) {
      const idx = s.index, people = (s.slide && s.slide.people) || [], grid = $('shouts');
      const show = () => Promise.all(people.map((p, k) => root.PulseLocal ? PulseLocal.get(joinerKey(s, k, 'text')) : null)).then(vals => {
        if (!latest || latest.index !== idx || !$('shouts')) return;
        vals.forEach((v, k) => {
          const card = document.querySelector(`.s-shout[data-k="${k}"]`), typed = (v && v.value) || {};
          if (!card) return;
          card.querySelectorAll('[data-f]').forEach(el => {
            if (el === document.activeElement) return;   // never overwrite what someone is typing
            const f = el.dataset.f, t = typed[f];
            el.innerHTML = t ? esc(t) : ph(FIELD[f].of(people[k]) || FIELD[f].ph);
            el.classList.toggle('typed', !!t);
          });
          const orbEl = card.querySelector('.s-avatar .orb');
          if (orbEl) orbEl.outerHTML = orbText(joinerColor(people[k], k), initials(typed.name || people[k].name));
        });
        // a hint for the presenter while a name is still a placeholder; then the footer shows the team name again
        $('source').textContent = T.canControl && $('shouts').querySelector('.s-name .ph') ? 'All information is stored on this laptop only' : s.team;
      });
      textRefresh = show;
      if (T.canControl && grid && root.PulseLocal) {
        const fields = [...grid.querySelectorAll('[data-f]')];
        const save = el => {
          const k = Number(el.closest('.s-shout').dataset.k), f = el.dataset.f, id = joinerKey(s, k, 'text');
          const txt = el.textContent.replace(/\s+/g, ' ').trim().slice(0, FIELD[f].max);
          textQueue = textQueue.then(() => PulseLocal.get(id)).then(v => {
            const val = { ...((v && v.value) || {}) };
            if (txt) val[f] = txt; else delete val[f];
            return Object.keys(val).length ? PulseLocal.set(id, val) : PulseLocal.remove(id);
          }).then(show, show);
        };
        fields.forEach((el, i) => {
          try { el.contentEditable = 'plaintext-only'; } catch (e) {}
          if (el.contentEditable !== 'plaintext-only') el.contentEditable = 'true';
          el.spellcheck = false;
          el.title = 'Click to type · saved on this laptop only';
          el.addEventListener('focus', () => {
            el.dataset.before = el.classList.contains('typed') ? el.textContent : '';
            if (!el.classList.contains('typed')) el.textContent = '';
            const r = document.createRange(); r.selectNodeContents(el);
            const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
          });
          el.addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); const nx = fields[i + 1]; if (nx) nx.focus(); else el.blur(); }
            else if (e.key === 'Escape') { e.preventDefault(); el.textContent = el.dataset.before || ''; el.blur(); }
          });
          el.addEventListener('beforeinput', e => {
            if (/^insert/.test(e.inputType) && e.inputType !== 'insertFromPaste' && el.textContent.length >= FIELD[el.dataset.f].max && getSelection().isCollapsed) e.preventDefault();
          });
          el.addEventListener('paste', e => {
            e.preventDefault();
            const t = ((e.clipboardData && e.clipboardData.getData('text/plain')) || '').replace(/\s+/g, ' ').trim();
            if (t) document.execCommand('insertText', false, t.slice(0, FIELD[el.dataset.f].max));
          });
          el.addEventListener('blur', () => save(el));
        });
      }
      show();
    }
    if (root.PulseLocal) PulseLocal.onChange(() => {
      if (latest && latest.slide && latest.slide.type === 'nominees' && faceRefresh) return faceRefresh();
      if (!latest || !latest.slide || latest.slide.type !== 'shoutouts') return;
      if (photoRefresh) photoRefresh();
      if (textRefresh) textRefresh();
    });
    // a file dropped beside its target must not open in the browser: that would leave the show
    const hasFiles = e => !!(e.dataTransfer && [...(e.dataTransfer.types || [])].includes('Files'));
    addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); });
    addEventListener('drop', e => { if (hasFiles(e)) e.preventDefault(); });

    // ---------- IMPROVEMENT AWARDS: rate each improvement on five criteria ----------
    // One colour per improvement, the same on every screen. Blue, orange and aqua from the validated reference
    // palette (dataviz validator, against the dark slide surface: all checks pass, also for colour blindness).
    const SERIES = ['#338ced', '#e76624', '#00a888'];
    const serie = k => SERIES[k % SERIES.length];
    const plainTxt = t => String(t || '').replace(/[\[\]]/g, '');
    const whoOf = x => [x.presenter, x.team].filter(Boolean).map(ph).join(' · ');
    function buildRate(s) {
      const q = s.question, R = s.rate, me = R.list.find(x => x.qi === R.current) || R.list[0];
      $('titleblock').innerHTML = `
        <div class="qrow">
          <div class="qbadge award"><span class="aw-ico">${TROPHY}</span><span>${me.k + 1} of ${R.list.length}</span></div>
          <div class="qtext"><h1 id="qtitle">${R.pick ? '' : 'Rate: '}${ph(q.title)}</h1>${whoOf(me) ? `<div class="ctx">${whoOf(me)}</div>` : ''}</div>
        </div>
        <div class="banner" id="banner"></div>`;
      const C = R.criteria.length;
      $('content').innerHTML = `
        <div class="rt" id="rt">
          <div class="card rt-chart st" style="--i:0">
            <div class="card-h"><b>${R.pick ? 'What stands out' : 'Strengths side by side'}</b><span>${R.pick ? 'Share of the votes per idea · no totals, no ranking' : 'Average rating from 1 to 5 · no totals, no ranking'}</span></div>
            <div class="rt-plot" style="--n:${C}">
              <div class="rt-area" style="--nb:${R.list.length}">
                ${(R.pick ? [25, 50, 75, 100] : [1, 2, 3, 4, 5]).map(v => `<i class="rt-line" style="--v:${R.pick ? v / 20 : v}"><span>${R.pick ? v + '%' : v}</span></i>`).join('')}
                ${R.criteria.map(c => `<div class="rt-g" data-c="${esc(c.id)}">${R.list.map(x => `
                  <div class="rt-bar ${x.qi === R.current ? 'cur' : ''}" data-q="${x.qi}" style="--c:${serie(x.k)};--h:0"><b data-v="0"></b></div>`).join('')}</div>`).join('')}
              </div>
              <div class="rt-xs">${R.criteria.map(c => `<div class="rt-x">${icon(c.icon || 'help:target')}<span>${esc(c.label)}</span></div>`).join('')}</div>
            </div>
            <div class="rt-legend">${R.list.map(x => `<span class="${x.qi === R.current ? 'cur' : ''}"><i style="--c:${serie(x.k)}"></i><b>${ph(x.title)}</b><small id="rtN${x.qi}"></small></span>`).join('')}</div>
          </div>
          <div class="rt-side">
            <div class="card rt-now st" style="--i:1;--c:${serie(me.k)}">
              <div class="mini-k">${R.pick ? 'Now voting on' : 'Now rating'}</div>
              <b>${ph(me.title)}</b>
              ${whoOf(me) ? `<span>${whoOf(me)}</span>` : ''}
              ${me.idea ? `<p>${ph(me.idea)}</p>` : ''}
            </div>
            <div class="card mini qr-mini st" style="--i:2">
              <div class="mini-k">${R.pick ? 'Scan to vote' : 'Scan to rate'}</div>
              <div class="qr">${T.qrHtml()}</div>
              <div class="mini-n"><b id="k-n" data-v="0">0</b> ${R.pick ? 'votes' : 'ratings'}</div>
            </div>
          </div>
        </div>`;
      $('source').textContent = 'Improvement Awards · anonymous';
      $('ticker').innerHTML = '';
    }
    function paintRate(s) {
      const R = s.rate, n = R.n;
      FX.tween($('k-n'), n);
      for (const x of R.list) {
        for (const c of R.criteria) {
          const bar = document.querySelector(`.rt-g[data-c="${c.id}"] .rt-bar[data-q="${x.qi}"]`);
          if (!bar) continue;
          const v = R.pick ? (x.n ? x.share[c.id] : null) : x.avg[c.id];
          bar.style.setProperty('--h', v == null ? 0 : (R.pick ? v : v / 5).toFixed(3));
          bar.classList.toggle('empty', v == null);
          const b = bar.querySelector('b');
          if (v == null) { b.textContent = ''; b.dataset.v = 0; }
          else if (R.pick) FX.tween(b, Math.round(v * 100), t => Math.round(t) + '%', 700);
          else FX.tween(b, v, t => t.toFixed(1), 700);
        }
        const nEl = $('rtN' + x.qi);
        const word = R.pick ? 'vote' : 'rating';
        if (nEl) nEl.textContent = x.n ? `${x.n} ${word}${x.n === 1 ? '' : 's'}` : x.qi === R.current ? (R.pick ? 'voting now' : 'rating now') : 'up next';
      }
      if (R.pick) setBanner(n ? 'v' + Math.min(n, 1) : 'w', n ? 'Votes are coming in. One tap: what stands out most?' : `Scan the code and tap what stands out most: ${R.criteria.map(c => c.label).join(', ').replace(/, ([^,]*)$/, ' or $1')}`, false);
      else setBanner(n ? 'v' + Math.min(n, 1) : 'w', n ? 'Ratings are coming in. Rate all five on your phone' : 'Scan the code and rate this improvement: five criteria, 1 to 5, fully anonymous', false);
      lastN = n;
    }

    // "Now presenting": the improvement on stage, and what people will rate afterwards
    function buildPresenting(s) {
      const x = s.presenting;
      $('titleblock').innerHTML = '';
      $('content').innerHTML = `
        <div class="pr" style="--c:${serie(x.k)}">
          <div class="card pr-card st" style="--i:0">
            <div class="pr-k">Now presenting · Improvement ${x.k + 1} of ${x.of}</div>
            <h1 class="pr-name">${ph(x.title)}</h1>
            ${whoOf(x) ? `<div class="pr-who">${whoOf(x)}</div>` : ''}
            ${x.idea ? `<p class="pr-idea">${ph(x.idea)}</p>` : ''}
          </div>
          <div class="card pr-next st" style="--i:1">
            <div class="mini-k">${x.pick ? 'After the talk, one tap: what stands out most?' : 'After the talk, rate it on'}</div>
            <div class="pr-crit">${(x.criteria || []).map((c, i) => `<span style="--k:${i}">${icon(c.icon || 'help:target')}${esc(c.label)}</span>`).join('')}</div>
            <div class="pr-note">${x.pick ? 'Anonymous · no totals and no ranking: every improvement wins its own award' : 'Anonymous · 1 to 5 · no totals and no ranking: every improvement wins two category awards'}</div>
          </div>
        </div>`;
      $('source').textContent = 'Improvement Awards';
      $('ticker').innerHTML = '';
    }

    // The category awards: every improvement gets two, for its strongest scores compared with its own average.
    let awardsKey = '';
    function buildAwardsSlide(s) {
      const sl = s.slide || {};
      $('titleblock').innerHTML = `${bouncy(sl.title || 'And the awards go to…', 'mid')}<p class="sub">${ph(sl.subtitle || (s.awards && s.awards.pick ? 'One award each, for what stood out most' : 'Two category awards each, for the strongest scores compared with their own average'))}</p>`;
      $('content').innerHTML = `<div class="awd" id="awd"></div>`;
      $('source').textContent = 'Improvement Awards';
      $('ticker').innerHTML = '';
      awardsKey = '';
      paintAwardsSlide(s);
    }
    function paintAwardsSlide(s) {
      const box = $('awd'), A = s.awards;
      if (!box || !A) return;
      const key = JSON.stringify(A.list.map(x => [x.n, x.awards.map(w => w.id + w.score)]));
      if (key === awardsKey) return;
      const first = !awardsKey;
      awardsKey = key;
      const crit = A.criteria;
      let j = 0;
      box.style.setProperty('--n', A.list.length);
      box.classList.toggle('many', A.list.length > 2);   // three or more cards: criteria as icons under the bars
      box.classList.toggle('one', !!A.pick);              // one-tap mode: one big award each, no scores
      box.innerHTML = A.list.map(x => `
        <div class="card awd-card st" style="--i:${x.k};--c:${serie(x.k)}">
          <div class="awd-top"><span class="awd-dot"></span><div><b>${ph(x.title)}</b>${whoOf(x) ? `<span>${whoOf(x)}</span>` : ''}</div></div>
          <div class="awd-badges">${x.awards.length ? x.awards.map(w => `
            <div class="awd-b" style="--j:${j++}"><span class="awd-ico">${TROPHY}</span><div><b>${esc(w.award)}</b><small>${A.pick ? 'Chosen by the room' : `${w.score.toFixed(1)} out of 5`}</small></div>${A.pick ? `<span class="awd-q">${icon(w.icon || 'help:target')}</span>` : ''}</div>`).join('')
            : `<div class="awd-wait">Waiting for ratings…</div>`}</div>
          ${A.pick ? '' : `<div class="awd-prof">${crit.map(c => {
            const v = x.avg[c.id], won = x.awards.some(w => w.id === c.id);
            return `<div class="awd-pb ${won ? 'won' : ''}" title="${esc(c.label)}"><i style="--h:${v == null ? 0 : (v / 5).toFixed(3)}"></i><b>${v == null ? '–' : v.toFixed(1)}</b><span>${esc(c.label)}</span>${icon(c.icon || 'help:target')}</div>`;
          }).join('')}</div>`}
        </div>`).join('');
    }

    // ---------- AWARD: three nominees, a secret vote, a drumroll reveal ----------
    const TROPHY = icon('help:trophy');
    // art: the topic picture (option "icon", e.g. "topic:dashboard"); people: the presenters' photo circles ("Meet them" only)
    const nomineeCard = (o, k, extra = '', art = false, people = false) => `
      <div class="card aw-card${art && o.icon ? ' aw-pic' : ''}" data-id="${esc(o.id)}" style="--k:${k};--c:${LANES[k % LANES.length]}">
        <span class="aw-num" aria-hidden="true">${k + 1}</span>
        ${art && o.icon ? `<div class="aw-head"><div class="aw-art">${icon(o.icon)}<span class="aw-art-n">${k + 1}</span></div>${people ? faces(o, k) : ''}</div>` : ''}
        <div class="aw-top">${art && o.icon ? '' : orbText(LANES[k % LANES.length], String(k + 1))}<div class="aw-name"><b>${ph(o.label || '')}</b>${o.team ? `<span>${ph(o.team)}</span>` : ''}</div></div>
        ${o.idea ? `<p class="aw-idea">${ph(o.idea)}</p>` : ''}
        ${extra}
      </div>`;
    // The presenters' photos on the "Meet them" cards: a circle per presenter (initials until a photo is added),
    // filled from the presenter's laptop like the new joiners. Kept on this laptop only (PulseLocal), never uploaded.
    const faceKey = PulseCore.faceKey;
    const faces = (o, k) => {
      const ps = PulseCore.presentersOf(o);
      return ps.length ? `<div class="aw-faces">${ps.map((p, j) => `
        <div class="aw-face" data-key="${esc(faceKey(o, p))}" style="--j:${j}" title="${esc(p)}">${orbText(LANES[k % LANES.length], initials(p))}<img class="s-photo" alt="">${T.canControl
          ? `<button type="button" class="aw-pic-add" data-a="add" title="Add a photo of ${esc(p)} from this laptop">${CAMERA_ICO}</button>
             <div class="aw-pic-tools"><button type="button" data-a="add">Replace</button><button type="button" data-a="rm">Remove</button></div>` : ''}</div>`).join('')}</div>` : '';
    };
    let faceUrls = [], faceRefresh = null, faceArmed = { key: '', at: 0 };
    function nomineeFaces(s) {
      const idx = s.index, box = document.querySelector('.aw.nominees');
      if (!box) return;
      const slots = [...box.querySelectorAll('.aw-face')];
      let target = 0;
      const show = () => Promise.all(slots.map(el => root.PulseLocal ? PulseLocal.get(el.dataset.key) : null)).then(vals => {
        if (!latest || latest.index !== idx || !box.isConnected) return;
        faceUrls.forEach(u => URL.revokeObjectURL(u)); faceUrls = [];
        vals.forEach((v, i) => {
          const el = slots[i], img = el.querySelector('.s-photo');
          if (v && v.blob) { const u = URL.createObjectURL(v.blob); faceUrls.push(u); img.src = u; } else img.removeAttribute('src');
          el.classList.toggle('has', !!(v && v.blob));
        });
      });
      faceRefresh = show;
      if (T.canControl && slots.length && root.PulseLocal) {
        box.insertAdjacentHTML('beforeend', '<input type="file" id="awFile" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden>');
        const input = $('awFile');
        // fill this circle and the next ones; dropped elsewhere on the slide, fill the empty circles first
        const load = async (files, from) => {
          const list = [...(files || [])].filter(f => PHOTO_TYPES.test(f.type));
          if (!list.length) { if (files && files.length) FX.toast($('toast'), 'Use a JPG or PNG photo'); return; }
          let order = slots.map((el, i) => i).filter(i => i >= from);
          if (from < 0) {
            const have = await Promise.all(slots.map(el => PulseLocal.get(el.dataset.key)));
            order = slots.map((el, i) => i).filter(i => !have[i]).concat(slots.map((el, i) => i).filter(i => have[i]));
          }
          for (let i = 0; i < list.length && i < order.length; i++) await PulseLocal.put(slots[order[i]].dataset.key, await shrinkPhoto(list[i]));
          if (list.length > order.length) FX.toast($('toast'), `${order.length} photo${order.length === 1 ? '' : 's'} added: there ${order.length === 1 ? 'is' : 'are'} no more circles`);
          show();
        };
        input.onchange = e => { load(e.target.files, target); e.target.value = ''; };
        box.addEventListener('click', e => {
          const b = e.target.closest('button[data-a]'), el = e.target.closest('.aw-face'); if (!b || !el) return;
          const i = slots.indexOf(el), key = el.dataset.key;
          if (b.dataset.a === 'add') { target = i; input.click(); return; }
          if (faceArmed.key !== key || Date.now() - faceArmed.at > 3000) {
            faceArmed = { key, at: Date.now() }; b.textContent = 'Click again to remove';
            setTimeout(() => { if (b.isConnected) b.textContent = 'Remove'; }, 3000); return;
          }
          faceArmed = { key: '', at: 0 }; PulseLocal.remove(key).then(show);
        });
        const clearDrop = () => box.querySelectorAll('.aw-face.drop').forEach(el => el.classList.remove('drop'));
        box.addEventListener('dragover', e => { e.preventDefault(); clearDrop(); const el = e.target.closest('.aw-face') || (e.target.closest('.aw-card') || box).querySelector('.aw-face'); if (el) el.classList.add('drop'); });
        box.addEventListener('dragleave', e => { if (!box.contains(e.relatedTarget)) clearDrop(); });
        box.addEventListener('drop', e => {
          e.preventDefault(); clearDrop();
          const el = e.target.closest('.aw-face'), card = e.target.closest('.aw-card');
          const at = el ? slots.indexOf(el) : card ? slots.indexOf(card.querySelector('.aw-face')) : -1;
          load(e.dataTransfer && e.dataTransfer.files, at);
        });
      }
      show();
    }
    let rolling = false;
    const GIFT = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="8.5" width="17" height="4" rx="1"/><path d="M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5M12 8.5V21"/><path d="M12 8.5C10.5 5 7 4.5 7 6.5S10 8.5 12 8.5zM12 8.5C13.5 5 17 4.5 17 6.5S14 8.5 12 8.5z"/></svg>';
    function buildAward(s) {
      const q = s.question;
      $('titleblock').innerHTML = `
        <div class="qrow">
          <div class="qbadge award"><span class="aw-ico">${TROPHY}</span><span>Award</span></div>
          <div class="qtext"><h1 id="qtitle">${esc(q.title)}</h1>${q.context ? `<div class="ctx">${esc(q.context)}</div>` : ''}</div>
          <div class="timer" id="timer" hidden>
            <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="t-bg" cx="50" cy="50" r="42"/><circle class="t-fg" id="tfg" cx="50" cy="50" r="42" pathLength="100"/></svg>
            <b id="tnum">25</b>
          </div>
        </div>
        <div class="aw-bwrap"><div class="banner" id="banner"></div></div>`;
      // With categories each story wins at least one award: while the votes come in, every card shows the award it
      // leads right now, and at the reveal that badge lights up as the award (with its prize, if one is set). Without:
      // one winner. No prize set: the footer leaves the prize out.
      // By default the screen keeps the votes secret until the reveal: only how many are in, not who gets them, so
      // nobody is seen to win or lose. liveLeads: true shows the race (shares and leading badges) instead.
      const cat = PulseCore.isCatAward(q), secret = cat && !q.liveLeads;
      const slot = secret ? `<div class="aw-slot"><div class="aw-hold"></div><div class="aw-myst">${GIFT}<span>Award revealed<br>after the vote</span></div></div>`
        : '<div class="aw-hold"></div><div class="aw-live"><div class="aw-lbar"><i></i></div><b class="aw-lpct" data-v="0">0%</b><small class="aw-lof">of all votes</small></div>';
      $('content').innerHTML = `
        <div class="aw ${cat ? 'cats' : ''} ${secret ? 'secret' : ''}" id="aw">
          <div class="aw-cards" style="--n:${q.options.length}">
            ${q.options.map((o, k) => nomineeCard(o, k, cat ? slot : `
              <div class="aw-res"><div class="aw-bar"><i></i></div><span class="aw-pct">?</span></div>
              <div class="aw-ribbon">${TROPHY}<span>Winner${q.prize ? ` · ${ph(q.prize)}` : ''}</span></div>`, cat)).join('')}
          </div>
          <div class="card aw-foot st" style="--i:4">
            <div class="qr" id="awQr">${T.qrHtml()}</div>
            ${secret ? `<div class="aw-prog"><div class="aw-count"><b id="k-n" data-v="0">0</b><span id="awOf">votes in</span></div><div class="aw-pbar"><i id="awBar"></i></div></div>`
              : '<div class="aw-count"><b id="k-n" data-v="0">0</b><span>votes in</span></div>'}
            ${cat ? `<div class="aw-catlist">${q.categories.map((c, i) => `<div class="aw-cat" data-c="${esc(c.id)}" style="--ac:${tintOf(c, i)}">${icon(c.icon || 'help:trophy')}<b>${esc(c.award || c.label + ' Award')}</b></div>`).join('')}</div>
            ${q.prize ? `<div class="aw-prize">${GIFT}<div><small>Each award comes with</small><b>${ph(q.prize)}</b></div></div>` : ''}`
            : q.prize ? `<div class="aw-prize">${TROPHY}<div><small>The winner takes home</small><b>${ph(q.prize)}</b></div></div>` : ''}
          </div>
        </div>`;
      $('source').textContent = cat ? 'Improvement Awards' : 'Improvement Award';
      $('ticker').innerHTML = (s.ticker || []).map(j => `<span class="joke">${esc(j)}</span>`).join('');
      rolling = false;
      holdShown = 0; clearTimeout(holdTimer); shownCats.clear();
      alignNames();
    }
    // Titles of different length: pad the shorter ones on top, so the presenters' names line up across the cards.
    function alignNames() {
      const els = [...document.querySelectorAll('.aw-cards .aw-name b')];
      els.forEach(e => { e.style.paddingTop = ''; });
      if (els.length < 2) return;
      const hs = els.map(e => e.offsetHeight), max = Math.max(...hs);
      els.forEach((e, i) => { if (max > hs[i]) e.style.paddingTop = (max - hs[i]) + 'px'; });
    }
    addEventListener('resize', () => alignNames());
    if (document.fonts) document.fonts.ready.then(() => alignNames());
    // The ticker keeps the same reading speed (about 7% of the stage width a second) whether it holds a few lines
    // or a long run of jokes and live words. Small changes leave the pace alone, so it does not jump.
    (function tickerPace() {
      const el = $('ticker');
      if (!el || !window.MutationObserver) return;
      let cur = 0;
      const pace = () => {
        const u = Math.min(innerWidth, innerHeight * 1.7778) / 100, d = Math.max(20, el.offsetWidth / (7 * u));
        if (!cur || Math.abs(d - cur) / cur > .25) { cur = d; el.style.animationDuration = d.toFixed(1) + 's'; }
      };
      new MutationObserver(pace).observe(el, { childList: true, subtree: true, characterData: true });
      addEventListener('resize', pace);
      pace();
    })();
    // The live race while the votes come in (liveLeads only): per improvement its share of all picks with a "+n"
    // for every new pick, and on each card the award it leads right now (see paintHolds).
    let liveSeen = {};
    function paintLive(s) {
      const C = s.cats && s.cats.counts, q = s.question;
      if (!C || !$('aw')) return;
      const tot = Object.fromEntries(q.options.map(o => [o.id, 0]));
      for (const per of Object.values(C)) for (const [id, v] of Object.entries(per || {})) if (id in tot) tot[id] += v;
      const all = Object.values(tot).reduce((a, b) => a + b, 0);
      const key = 'aw' + s.index;
      if (!liveSeen[key]) liveSeen = { [key]: {} };
      const seen = liveSeen[key];
      document.querySelectorAll('#aw .aw-card').forEach(card => {
        const id = card.dataset.id, v = tot[id] || 0, share = all ? 100 * v / all : 0;
        const bar = card.querySelector('.aw-lbar i'), pct = card.querySelector('.aw-lpct');
        if (!bar) return;
        bar.style.width = share.toFixed(1) + '%';
        FX.tween(pct, Math.round(share), x => Math.round(x) + '%');
        const d = seen[id] == null ? 0 : v - seen[id];
        seen[id] = v;
        if (d > 0) {
          const plus = document.createElement('span');
          plus.className = 'aw-plus'; plus.textContent = '+' + d;
          card.querySelector('.aw-live').appendChild(plus);
          setTimeout(() => plus.remove(), 1500);
          card.classList.remove('aw-tick'); void card.offsetWidth; card.classList.add('aw-tick');
        }
      });
      paintHolds(s);
    }
    // Who leads which award right now: the same sum as the reveal (each story at least one award, the most votes in
    // total, chance on a tie), so the badges show where the awards would go if the vote closed now. A badge flies to
    // its new card when the lead changes. At most one move a second, so a flood of votes stays readable.
    const TINTS = ['#ff9f43', '#3fd8c4', '#ff6fb5', '#b18cff', '#5fb8ff'];
    const tintOf = (c, i) => (c && /^#[0-9a-f]{3,8}$/i.test(c.color || '') ? c.color : TINTS[i % TINTS.length]);
    let holdShown = 0, holdTimer = 0;
    const flying = {};
    const shownCats = new Set();   // secret mode: the awards revealed so far (only these get a badge)
    function paintHolds(s) {
      const aw = $('aw');
      if (!aw || !aw.classList.contains('cats')) return;
      const wait = holdShown + 1000 - Date.now();
      clearTimeout(holdTimer);
      if (wait > 0) { holdTimer = setTimeout(() => latest && latest.question && latest.question.id === s.question.id && paintHolds(latest), wait); return; }
      holdShown = Date.now();
      const secret = aw.classList.contains('secret');
      const q = s.question, W = catWinners(s).filter(w => !secret || shownCats.has(w.category)), order = q.categories.map(c => c.id);
      const from = {};
      aw.querySelectorAll('.aw-hb').forEach(b => {
        const f = flying[b.dataset.c];
        from[b.dataset.c] = (f ? f.ghost : b).getBoundingClientRect();
      });
      const moved = [];
      for (const w of W) {
        const i = order.indexOf(w.category), c = q.categories[i];
        const card = aw.querySelector(`.aw-card[data-id="${CSS.escape(w.option)}"]`), box = card && card.querySelector('.aw-hold');
        if (!box || !c) continue;
        let b = aw.querySelector(`.aw-hb[data-c="${CSS.escape(w.category)}"]`);
        if (!b) {
          box.insertAdjacentHTML('beforeend', `<div class="aw-hb in" data-c="${esc(c.id)}" style="--ac:${tintOf(c, i)}"><span class="aw-hb-i">${icon(c.icon || 'help:trophy')}</span><div><small></small><b>${esc(c.award || c.label + ' Award')}</b>${w.prize ? `<em class="aw-hb-p">${ph(w.prize)}</em>` : ''}</div></div>`);
          b = box.lastElementChild;
          b.addEventListener('animationend', () => b.classList.remove('in', 'land'));
          card.classList.remove('aw-gain'); void card.offsetWidth; card.classList.add('aw-gain');
        } else if (b.parentNode !== box) { b.classList.remove('in', 'land'); box.appendChild(b); moved.push([b, card]); }
        const won = b.classList.contains('won');
        b.classList.toggle('tie', !won && !!w.tie);
        b.querySelector('small').textContent = won ? 'Winner' : w.tie ? 'Tied · chance decides' : 'In the lead for';
      }
      aw.querySelectorAll('.aw-hb').forEach(b => { if (!W.some(w => w.category === b.dataset.c)) b.remove(); });
      // keep the award order within a card; only touch the DOM when needed (moving an element restarts its animations)
      aw.querySelectorAll('.aw-hold').forEach(box => {
        const kids = [...box.children], sorted = kids.slice().sort((a, b) => order.indexOf(a.dataset.c) - order.indexOf(b.dataset.c));
        if (sorted.some((x, i) => x !== kids[i])) sorted.forEach(x => { x.classList.remove('in', 'land'); box.appendChild(x); });
      });
      for (const [b, card] of moved) {
        const c = b.dataset.c, a = from[c], z = b.getBoundingClientRect();
        if (flying[c]) { clearTimeout(flying[c].t); flying[c].ghost.remove(); }
        if (!a) continue;
        const ghost = b.cloneNode(true);
        ghost.classList.remove('in', 'land'); ghost.classList.add('aw-hb-fly');
        ghost.style.setProperty('--lift', `calc(var(--u) * ${[-3.5, 3.5, -7, 7][moved.findIndex(m => m[0] === b) % 4]})`);   // crossing badges pass above and below each other
        Object.assign(ghost.style, { left: a.left + 'px', top: a.top + 'px', width: a.width + 'px', height: a.height + 'px' });
        document.body.appendChild(ghost);
        b.classList.add('wait'); b.classList.remove('land');
        void ghost.offsetWidth;
        Object.assign(ghost.style, { left: z.left + 'px', top: z.top + 'px', width: z.width + 'px', height: z.height + 'px' });
        flying[c] = { ghost, t: setTimeout(() => {
          ghost.remove(); delete flying[c];
          b.classList.remove('wait'); void b.offsetWidth; b.classList.add('land');
          card.classList.remove('aw-gain'); void card.offsetWidth; card.classList.add('aw-gain');
          pulse.spike(.5);
          syncWon();
        }, 900) };
      }
      syncWon();
    }
    // A card that holds a won award glows in that award's colour.
    function syncWon() {
      document.querySelectorAll('#aw .aw-card').forEach(card => {
        const w = [...card.querySelectorAll('.aw-hb.won')].find(b => !b.classList.contains('wait'));
        card.classList.toggle('aw-gotc', !!w);
        if (w) card.style.setProperty('--wc', w.style.getPropertyValue('--ac'));
      });
    }
    const winnersOf = s => {
      const best = Math.max(0, ...Object.values(s.counts));
      return best ? s.question.options.filter(o => (s.counts[o.id] || 0) === best).map(o => o.id) : [];
    };
    function showAwardResult(s) {
      const n = s.stats.n, wins = winnersOf(s), q = s.question;
      $('aw').classList.add('aw-out');
      document.querySelectorAll('.aw-card').forEach(card => {
        const c = s.counts[card.dataset.id] || 0, pct = n ? Math.round(100 * c / n) : 0;
        card.classList.remove('aw-spot');
        card.classList.toggle('aw-win', wins.includes(card.dataset.id));
        card.classList.toggle('aw-lose', wins.length > 0 && !wins.includes(card.dataset.id));
        card.querySelector('.aw-bar i').style.width = pct + '%';
        FX.tween(card.querySelector('.aw-pct'), pct, v => Math.round(v) + '%');
      });
      const names = q.options.filter(o => wins.includes(o.id)).map(o => String(o.label).replace(/[\[\]]/g, ''));
      const b = $('banner');
      const html = !names.length ? 'No votes yet' : names.length > 1 ? emphasise(`It's a tie: “${names.join('” and “')}”!`)
        : emphasise((q.winnerText || 'And the Improvement Award goes to… {winner}!').replace('{winner}', `“${names[0]}”`));
      if (b.dataset.k === html && b.classList.contains('result')) return;   // same winner: leave the banner be
      b.dataset.k = html;
      b.className = 'banner result';
      b.innerHTML = html;
      FX.splitWords(b, 45);
      b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
    }
    function clearAwardResult() {
      $('aw').classList.remove('aw-out');
      document.querySelectorAll('.aw-card').forEach(card => {
        card.classList.remove('aw-win', 'aw-lose', 'aw-spot');
        card.querySelector('.aw-bar i').style.width = '0%';
        card.querySelector('.aw-pct').textContent = '?';
        card.querySelector('.aw-pct').dataset.v = 0;
      });
    }
    // The drumroll: a spotlight jumps between the nominees, slows down and lands on the winner.
    function drumroll() {
      const cards = [...document.querySelectorAll('.aw-card')];
      const s0 = latest, wins = winnersOf(s0);
      if (!cards.length || !wins.length) { showAwardResult(s0); return; }
      rolling = true;
      const b = $('banner');
      b.className = 'banner hint'; b.textContent = 'And the winner is…';
      b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
      const target = cards.findIndex(c => c.dataset.id === wins[0]);
      const hops = cards.length * 4 + ((target - (cards.length * 4) % cards.length) + cards.length) % cards.length;
      let i = 0, k = 0;
      const step = () => {
        if (!rolling || !$('aw')) return;
        cards.forEach((c, j) => c.classList.toggle('aw-spot', j === i));
        pulse.spike(.4);
        if (k >= hops) {
          rolling = false;
          later(() => {
            cardsKey = JSON.stringify(latest.counts);
            showAwardResult(latest);
            document.querySelectorAll('.aw-card.aw-win').forEach(c => { c.classList.remove('aw-thud'); void c.offsetWidth; c.classList.add('aw-thud'); });
          }, 650);
          return;
        }
        i = (i + 1) % cards.length; k++;
        later(step, 70 + 380 * Math.pow(k / hops, 2.2));
      };
      later(step, 600);
    }
    // ---------- the category awards: the live badges become the awards ----------
    const catWinners = s => (s.cats && s.stats.n ? s.cats.winners : []);
    const optName = (q, id) => String((q.options.find(o => o.id === id) || {}).label || '').replace(/[\[\]]/g, '');
    const badgeOf = c => $('aw') && $('aw').querySelector(`.aw-hb[data-c="${CSS.escape(c)}"]`);
    function setBanner(kind, html) {
      const b = $('banner');
      if (b.dataset.k === html && b.classList.contains(kind)) return;
      b.dataset.k = html; b.className = 'banner ' + kind; b.innerHTML = html;
      if (kind === 'result') FX.splitWords(b, 45);
      b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
    }
    // A badge turns into the award where it stands: "Winner" and the prize. Live, it lands with one clean impact: the
    // badge stamps down, a single ripple in the award's colour, a short dip of the card. No confetti, sparkles or
    // flashing lights: this moment stays professional.
    function winBadge(b, late) {
      if (!b) return;
      if (!b.classList.contains('won')) {
        b.classList.remove('in', 'land', 'tie');
        b.classList.add('won');
        b.querySelector('small').textContent = 'Winner';
      }
      if (late) return syncWon();
      b.classList.remove('win-in'); void b.offsetWidth; b.classList.add('win-in');
      b.querySelectorAll('.aw-boom').forEach(x => x.remove());
      const ring = document.createElement('i');
      ring.className = 'aw-boom'; ring.setAttribute('aria-hidden', 'true');
      b.appendChild(ring);
      setTimeout(() => ring.remove(), 1800);
      const card = b.closest('.aw-card');
      if (card) { card.classList.remove('aw-thud'); void card.offsetWidth; card.classList.add('aw-thud'); }
      syncWon();
    }
    function clearCatResult() {
      if (!$('aw')) return;
      $('aw').classList.remove('aw-out');
      document.querySelectorAll('#aw .aw-hb').forEach(b => { b.classList.remove('won', 'win-in'); b.querySelectorAll('.aw-boom').forEach(x => x.remove()); });
      document.querySelectorAll('#aw .aw-card').forEach(card => card.classList.remove('aw-gotc', 'aw-thud', 'aw-win', 'aw-spot'));
      document.querySelectorAll('.aw-cat').forEach(c => c.classList.remove('now', 'done'));
      shownCats.clear();
      if (latest && latest.question && PulseCore.isCatAward(latest.question)) { holdShown = 0; paintHolds(latest); }
    }
    // all awards at once, without the show: after a reload, or when a late vote changes the outcome
    function showCatResult(s) {
      if (!$('aw')) return;
      catWinners(s).forEach(w => shownCats.add(w.category));
      holdShown = 0; paintHolds(s);
      const W = catWinners(s), q = s.question;
      if (!W.length) { clearCatResult(); return setBanner('result', 'No votes yet'); }
      $('aw').classList.add('aw-out');
      for (const w of W) {
        winBadge(badgeOf(w.category), true);
        const chip = document.querySelector(`.aw-cat[data-c="${CSS.escape(w.category)}"]`); if (chip) chip.classList.add('done');
      }
      setBanner('result', emphasise(q.winnerText || 'Congratulations to our award winners!'));
    }
    // The reveal, one award at a time, each in its own colour: by default the award appears on its story (until then
    // the votes were secret); with liveLeads the badge already sits on the right card (the live lead is the result),
    // so nothing moves, the race bars fade and the badge lights up where it stands. Then the finale. The first award comes after AWARD_STEP_MS / 2, then one every AWARD_STEP_MS (the phones wait for it).
    function catRoll() {
      const s0 = latest, q = s0.question;
      if (!$('aw')) return;
      holdShown = 0; paintHolds(s0);
      const W = catWinners(s0);
      if (!W.length) { showCatResult(s0); return; }
      rolling = true;
      $('aw').classList.add('aw-out');
      setBanner('hint', 'The votes are in! And the awards go to…');
      const STEP = PulseCore.AWARD_STEP_MS, t0 = Date.now() + STEP / 2;
      const award = j => {
        if (!rolling || !$('aw')) return;
        const w = W[j];
        if (!shownCats.has(w.category)) { shownCats.add(w.category); holdShown = 0; paintHolds(s0); }   // secret mode: the badge appears now
        winBadge(badgeOf(w.category), false);
        const chip = document.querySelector(`.aw-cat[data-c="${CSS.escape(w.category)}"]`); if (chip) chip.classList.add('done');
        const name = `“${optName(q, w.option)}”`;
        setBanner('result', emphasise(w.tie ? `A tie, so chance decided: the ${w.award} goes to ${name}!` : `The ${w.award} goes to ${name}!`));
        if (j < W.length - 1) later(() => award(j + 1), Math.max(400, t0 + (j + 1) * STEP - Date.now()));
        else later(() => {
          if (!rolling || !$('aw')) return;
          rolling = false;
          cardsKey = JSON.stringify(catWinners(latest).map(x => x.option));
          setBanner('result', emphasise(q.winnerText || 'Congratulations to our award winners!'));
        }, STEP * .8);
      };
      later(() => award(0), Math.max(0, t0 - Date.now()));
    }
    function paintAward(s, meta) {
      const n = s.stats.n;
      FX.tween($('k-n'), n);
      if (meta.pop) { const c = $('k-n').parentElement; c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
      $('awQr').parentElement.classList.toggle('call', n < 3);
      const cat = PulseCore.isCatAward(s.question), secret = cat && !s.question.liveLeads;
      if (cat) paintLive(s);
      if ($('awBar')) {   // secret mode: how many of the connected phones have voted
        const of = Math.max(s.connected || 0, n);
        $('awBar').style.width = (of ? Math.min(100, 100 * n / of) : 0).toFixed(1) + '%';
        $('awOf').textContent = of ? `of ${of} colleague${of === 1 ? '' : 's'} voted` : 'votes in';
      }
      const coming = cat && !secret ? 'Votes are coming in… who leads which award right now?' : cat ? 'Votes are coming in… the awards stay secret until the reveal!' : 'Votes are coming in… the result stays secret until the reveal!';
      if (!s.revealed) {
        if (rolling) rolling = false;
        cardsKey = '';
        if (revealedPrev !== false) {
          cat ? clearCatResult() : clearAwardResult();
          const b = $('banner');
          b.className = 'banner hint'; b.dataset.k = '';
          b.textContent = n ? coming : cat ? 'Scan the code and pick a story for each award' : 'Scan the code and vote for the improvement that impressed you most';
          b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
        } else if (n && $('banner').textContent.startsWith('Scan')) $('banner').textContent = coming;
      } else if (revealedPrev === false) cat ? catRoll() : drumroll();
      else if (!rolling) {
        const key = cat ? JSON.stringify(catWinners(s).map(x => x.option)) : JSON.stringify(s.counts);
        if (cardsKey !== key) { cardsKey = key; cat ? showCatResult(s) : showAwardResult(s); }
      }
      stopTimer(false);
      revealedPrev = s.revealed;
    }

    let rankKey = '';
    function rankResults(s) {
      const race = $('race');
      if (!race) return;
      const key = s ? JSON.stringify(s.counts) : '';
      if (key === rankKey) return;
      rankKey = key;
      race.classList.toggle('ranked', !!s);
      race.querySelector('.card-h b').textContent = s ? 'Results' : 'The race';
      const box = race.querySelector('.lanes'), lanes = [...box.children];
      const before = new Map(lanes.map(l => [l, l.getBoundingClientRect().top]));
      const pos = l => Number(l.style.getPropertyValue('--i')) || 0;
      const order = s ? [...lanes].sort((a, b) => (s.counts[b.dataset.id] || 0) - (s.counts[a.dataset.id] || 0) || pos(a) - pos(b)) : [...lanes].sort((a, b) => pos(a) - pos(b));
      order.forEach(l => box.appendChild(l));
      order.forEach(l => {
        const dy = before.get(l) - l.getBoundingClientRect().top;
        if (dy) l.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.2,.8,.2,1)' });
      });
    }

    function hop(id) {
      const lane = document.querySelector(`.lane[data-id="${CSS.escape(id)}"]`);
      if (!lane) return;
      const r = lane.querySelector('.runner');
      r.classList.remove('hop'); void r.offsetWidth; r.classList.add('hop');
      const p = document.createElement('div'); p.className = 'plus'; p.textContent = '+1';
      r.appendChild(p); setTimeout(() => p.remove(), 1000);
    }

    // ---------- countdown ----------
    let deadline = 0, total = 0, timerOn = false, autoSent = false, timesUp = false, lastSec = null;
    function startTimer(left, tot) {
      deadline = performance.now() + left; total = tot || left;
      const t = $('timer');
      t.hidden = false; t.classList.remove('done');
      if (!timerOn) { timerOn = true; autoSent = false; timesUp = false; requestAnimationFrame(tickTimer); }
    }
    function stopTimer(showZero) {
      timerOn = false;
      const t = $('timer');
      if (!t) return;
      if (showZero) { t.hidden = false; $('tnum').textContent = '0'; $('tfg').style.strokeDashoffset = 100; t.classList.add('done'); }
      else t.hidden = true;
    }
    function tickTimer() {
      if (!timerOn || !$('timer')) return;
      const rem = Math.max(0, deadline - performance.now());
      const sec = Math.ceil(rem / 1000);
      if (sec !== lastSec) { lastSec = sec; const b = $('tnum'); b.textContent = sec; b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); }
      $('tfg').style.strokeDashoffset = (100 * (1 - rem / total)).toFixed(2);
      $('timer').classList.toggle('hurry', rem < 5500 && rem > 0);
      if (rem <= 0) {
        timerOn = false; timesUp = true;
        $('timer').classList.remove('hurry'); $('timer').classList.add('done');
        if (T.canControl && !autoSent) { autoSent = true; T.act('reveal'); }
        else if (!T.canControl) slam("TIME'S UP!");
        return;
      }
      requestAnimationFrame(tickTimer);
    }

    function slam(text) {
      const el = $('slam');
      el.firstChild.textContent = text;
      el.classList.remove('go'); void el.offsetWidth; el.classList.add('go');
    }
    function revealMoment(text) {
      slam(text); flashLights();
      $('deck').classList.remove('shake'); void $('deck').offsetWidth; $('deck').classList.add('shake');
      setTimeout(() => { confetti.burst('cannons'); flashLights(); }, 650);
      timesUp = false;
    }

    // ---------- word bubbles ----------
    let cloudAt = 0, cloudTimer = null;
    function scheduleCloud(s) {
      const wait = 1100 - (Date.now() - cloudAt);
      if (wait <= 0 || fresh) { cloudAt = Date.now(); layoutCloud(s); return; }
      if (!cloudTimer) cloudTimer = setTimeout(() => { cloudTimer = null; cloudAt = Date.now(); if (latest && latest.stage === 'question') layoutCloud(latest); }, wait);
    }
    function layoutCloud(s) {
      const box = $('cloud'), measure = $('measure');
      if (!box) return;
      const entries = Object.entries(s.words).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 30);
      $('cloudEmpty').hidden = entries.length > 0;
      const total = entries.reduce((a, [, c]) => a + c, 0);
      $('wlabel').textContent = total ? `${total} word${total === 1 ? '' : 's'}` : '';
      const W = box.clientWidth, H = box.clientHeight, u = U();
      const hi = entries.length ? entries[0][1] : 1, lo = entries.length ? entries[entries.length - 1][1] : 1;
      const maxF = u * (entries.length > 18 ? 2.3 : entries.length > 9 ? 2.7 : 3.2), minF = u * 1.15, pad = u * .5;
      const placed = [], seen = new Set();
      entries.forEach(([w, n], i) => {
        seen.add(w);
        const t = hi === lo ? (entries.length === 1 ? 1 : .3) : Math.sqrt((n - lo) / (hi - lo));
        const fs = minF + (maxF - minF) * t;
        measure.style.fontSize = fs + 'px'; measure.firstChild.textContent = w;
        const bw = measure.offsetWidth, bh = measure.offsetHeight;
        let pos = null;
        for (let k = 0; k < 2400 && !pos; k++) {
          const a = k * .22, r = u * .3 * a;
          const x = W / 2 + r * Math.cos(a) * 1.35 - bw / 2, y = H / 2 + r * Math.sin(a) * .85 - bh / 2;
          if (x < 0 || y < 0 || x + bw > W || y + bh > H) continue;
          if (placed.some(p => x < p.x + p.w + pad && x + bw + pad > p.x && y < p.y + p.h + pad * .6 && y + bh + pad * .6 > p.y)) continue;
          pos = { x, y, w: bw, h: bh };
        }
        let rec = cloudEls.get(w);
        if (!rec) {
          const el = document.createElement('div');
          el.className = 'w new';
          el.innerHTML = `<i>${esc(w)}</i>`;
          el.style.setProperty('--c', LANES[hash(w) % LANES.length]);
          el.style.setProperty('--d', (hash(w) % 30) / 10 + 's');
          if (T.canControl) { el.title = 'Click to hide this word'; el.onclick = () => T.act('hide', w); }
          box.appendChild(el);
          rec = { el, n };
          cloudEls.set(w, rec);
          if (pos) { el.style.transition = 'none'; el.style.fontSize = fs + 'px'; el.style.transform = `translate(${pos.x}px,${pos.y}px)`; void el.offsetWidth; el.style.transition = ''; }
        } else if (n > rec.n) {
          rec.el.classList.remove('grow', 'new'); void rec.el.offsetWidth; rec.el.classList.add('grow');
        }
        rec.n = n;
        rec.el.classList.toggle('lead', i === 0);
        if (!pos) { rec.el.style.opacity = 0; return; }
        placed.push(pos);
        Object.assign(rec.el.style, { opacity: '', fontSize: fs + 'px', transform: `translate(${pos.x}px,${pos.y}px)` });
      });
      for (const [w, rec] of cloudEls) if (!seen.has(w)) { rec.el.remove(); cloudEls.delete(w); }
    }

    // ---------- SLIDES: the rest of the deck ----------
    // Layouts: title, agenda, section, bullets, stats, shoutouts, quote, qa. Text in [brackets] is a placeholder.
    const ph = t => esc(t).replace(/\[([^\]]*)\]/g, '<span class="ph">[$1]</span>');
    function buildSlide(s) {
      const sl = s.slide || {}, T2 = $('titleblock'), C = $('content');
      const head = () => `${bouncy(sl.title || '', 'mid')}${sl.subtitle ? `<p class="sub">${ph(sl.subtitle)}</p>` : ''}`;
      // the light-hearted ticker runs on opening and section slides; content slides stay quiet
      const jokes = ['title', 'section'].includes(sl.type) ? s.ticker || [] : [];
      $('ticker').innerHTML = jokes.map(j => `<span class="joke">${esc(j)}</span>`).join('');
      $('source').textContent = s.team;
      if (sl.type === 'title') {
        T2.innerHTML = '';
        C.innerHTML = `<div class="s-title">
          ${sl.kicker ? `<div class="s-kicker">${ph(sl.kicker)}</div>` : ''}
          ${bouncy(sl.title || '', 'xl')}
          ${sl.subtitle ? `<p class="s-sub">${ph(sl.subtitle)}</p>` : ''}
          ${sl.meta ? `<div class="s-meta">${ph(sl.meta)}</div>` : ''}
        </div>`;
      } else if (sl.type === 'section') {
        T2.innerHTML = '';
        C.innerHTML = `<div class="s-section">
          <div class="s-num">${esc(sl.number || '')}</div>
          <div class="s-sec-text">${bouncy(sl.title || '', 'mid')}${sl.subtitle ? `<p class="sub">${ph(sl.subtitle)}</p>` : ''}</div>
          <div class="s-beam"></div>
        </div>`;
      } else if (sl.type === 'agenda') {
        T2.innerHTML = head();
        const nItems = (sl.items || []).length;
        C.innerHTML = `<div class="card s-agenda st ${nItems >= 9 ? 'two' : nItems > 7 ? 'dense' : ''}" style="--i:0;--rows:${Math.ceil(nItems / 2)}"><ol>${(sl.items || []).map((it, k) => `
          <li style="--k:${k}"><span class="time">${ph(it.time || '')}</span><span class="what"><b>${ph(it.title || '')}</b>${it.who ? `<small>${ph(it.who)}</small>` : ''}</span>${it.live ? '<span class="live-tag">Interactive</span>' : ''}</li>`).join('')}</ol></div>`;
      } else if (sl.type === 'bullets') {
        T2.innerHTML = head();
        const pts = sl.points || [];
        C.innerHTML = `<div class="s-points" style="--n:${pts.length}">${pts.map((pt, k) => `
          <div class="card s-point" style="--k:${k};--c:${LANES[k % LANES.length]}">
            ${pt.icon ? `<div class="s-ico">${orbIcon(LANES[k % LANES.length], pt.icon)}</div>` : ''}
            <b>${ph(pt.title || '')}</b>${pt.text ? `<p>${ph(pt.text)}</p>` : ''}
          </div>`).join('')}</div>`;
      } else if (sl.type === 'stats') {
        T2.innerHTML = head();
        const st = sl.stats || [];
        C.innerHTML = `<div class="s-stats" style="--n:${st.length}">${st.map((x, k) => `
          <div class="card s-stat" style="--k:${k};--c:${LANES[k % LANES.length]}">
            <div class="s-val" data-val="${esc(x.value || '')}">${ph(x.value || '')}</div>
            <div class="s-lab">${ph(x.label || '')}</div>
            ${x.note ? `<div class="s-note">${ph(x.note)}</div>` : ''}
          </div>`).join('')}</div>`;
        // count up numeric values; placeholders such as "XX" stay as they are
        later(() => C.querySelectorAll('.s-val').forEach((el, k) => {
          const raw = el.dataset.val, m = raw.match(/^([^\d-]*)(-?[\d.,]+)(.*)$/);
          if (!m) return;
          const num = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length;
          if (!isFinite(num)) return;
          el.dataset.v = 0;
          setTimeout(() => FX.tween(el, num, v => m[1] + v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + m[3], 1400), k * 250);
        }), 500);
      } else if (sl.type === 'shoutouts') {
        T2.innerHTML = head();
        const people = sl.people || [], n = people.length, cols = n <= 4 ? n : n <= 6 ? 3 : n <= 8 ? 4 : 5;
        C.innerHTML = `<div class="s-shouts ${n > 4 ? 'many' : ''} ${T.canControl ? 'editable' : ''}" id="shouts" style="--n:${n};--cols:${Math.max(1, cols)}">${people.map((p, k) => `
          <div class="card s-shout" style="--k:${k};--c:${joinerColor(p, k)}${ringOf(p) ? `;--ring:${ringOf(p)}` : ''}" data-k="${k}">
            <div class="s-avatar">${CROWN}${orbText(joinerColor(p, k), initials(p.name))}<img class="s-photo" alt="">${T.canControl
              ? `<button type="button" class="s-pic-add" data-a="add" title="Add a photo from this laptop">${CAMERA_ICO}</button>
                 <div class="s-pic-tools"><button type="button" data-a="add">Replace</button><button type="button" data-a="rm">Remove</button></div>` : ''}</div>
            <b class="s-name" data-f="name">${ph(p.name || '[Name]')}</b>
            <span class="s-team" data-f="title">${ph(('title' in p ? p.title : p.team) || '[Job title]')}</span>
            <span class="s-dept" data-f="team">${ph(('title' in p ? p.team : '') || '[Team]')}</span>
            ${p.reason ? `<p>${ph(p.reason)}</p>` : ''}
          </div>`).join('')}</div>${T.canControl ? '<input type="file" id="shFile" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden>' : ''}`;
        joinerPhotos(s);
        joinerTexts(s);
      } else if (sl.type === 'chart') {
        T2.innerHTML = head();
        const co = sl.callout || {};
        C.innerHTML = `<div class="s-chart">
          <div class="ch-card st" style="--i:0"><div class="ch-box" id="chBox"></div></div>
          <div class="ch-side st" style="--i:1">
            ${co.badge ? `<div class="ch-badge">${TROPHY}<span>${esc(co.badge)}</span></div>` : ''}
            ${co.value ? `<div class="ch-big">${esc(co.value)}</div>` : ''}
            ${co.label ? `<div class="ch-biglab">${esc(co.label)}</div>` : ''}
            ${(co.points || []).map(t => `<p class="ch-pt">${ph(t)}</p>`).join('')}
            ${co.tagline ? `<p class="ch-tag">${ph(co.tagline)}</p>` : ''}
            <div class="ch-legend"><span><i class="sw" style="background:${CHART_COLOR}"></i>Reported</span><span><i class="sw hatch"></i>Outlook</span></div>
          </div>
        </div>`;
        $('source').textContent = sl.source || '';
        requestAnimationFrame(() => drawBarChart(sl));
      } else if (sl.type === 'elimination') {
        buildGame(s);
      } else if (sl.type === 'tug') {
        buildTug(s);
      } else if (sl.type === 'kudos') {
        buildKudos(s);
      } else if (sl.type === 'film') {
        buildFilm(s);
      } else if (sl.type === 'local') {
        buildLocal(s);
      } else if (sl.type === 'presenting' && s.presenting) {
        buildPresenting(s);
      } else if (sl.type === 'awards') {
        buildAwardsSlide(s);
      } else if (sl.type === 'nominees') {
        T2.innerHTML = head();
        const list = s.nominees || [];
        const cats = s.awardCats || [];
        C.innerHTML = `<div class="aw nominees"><div class="aw-cards" style="--n:${list.length}">${list.map((o, k) => nomineeCard(o, k, '', true, true)).join('')}</div>
          ${cats.length ? `<div class="aw-catline st" style="--i:4"><span>After the stories you vote for ${cats.length} awards</span>${cats.map((c, i) => `<div class="aw-cat" style="--ac:${tintOf(c, i)}">${icon(c.icon || 'help:trophy')}<b>${esc(c.award || c.label + ' Award')}</b></div>`).join('')}</div>` : ''}</div>`;
        $('source').textContent = cats.length || (s.nominees && s.question === undefined && !s.slide.question) ? 'Improvement Awards' : 'Improvement Award';
        alignNames();
        nomineeFaces(s);
      } else if (sl.type === 'quote') {
        T2.innerHTML = '';
        C.innerHTML = `<div class="s-quote"><div class="s-qmark">“</div><blockquote>${ph(sl.quote || '')}</blockquote>${sl.by ? `<div class="s-by">${ph(sl.by)}</div>` : ''}</div>`;
      } else if (sl.type === 'qa' && s.qa) {
        // live anonymous Q&A: the questions from the phones, ranked by votes
        T2.innerHTML = '';
        C.innerHTML = `<div class="qa-wall">
          <div class="qa-side">
            <div class="s-qa-orbs">${[0, 1, 2, 3, 4].map(k => `<span style="--k:${k}">${orb(LANES[k % LANES.length])}</span>`).join('')}</div>
            ${bouncy(sl.title || 'Questions?', 'big')}
            ${sl.subtitle ? `<p class="s-sub">${ph(sl.subtitle)}</p>` : ''}
            <div class="card qa-join st" style="--i:2"><div class="qr">${T.qrHtml()}</div><div><b>Scan to ask</b><span>Anonymous. Vote for the questions you want answered.</span></div></div>
          </div>
          <div class="qa-board" id="qaBoard"></div>
        </div>`;
        $('source').textContent = T.canControl ? 'Click a question: answered · click again: hide · U: bring back' : 'Live Q&A';
        qaKeyHost = '';
      } else if (sl.type === 'qa') {
        T2.innerHTML = '';
        C.innerHTML = `<div class="s-qa">
          <div class="s-qa-orbs">${[0, 1, 2, 3, 4].map(k => `<span style="--k:${k}">${orb(LANES[k % LANES.length])}</span>`).join('')}</div>
          ${bouncy(sl.title || 'Questions?', 'xl')}
          ${sl.subtitle ? `<p class="s-sub">${ph(sl.subtitle)}</p>` : ''}
        </div>`;
      } else {
        T2.innerHTML = head();
        C.innerHTML = sl.text ? `<div class="card st" style="--i:0"><p class="s-text">${ph(sl.text)}</p></div>` : '';
      }
    }

    // ---------- RECAP: thank you + what we'll do ----------
    function buildRecap(s) {
      const R = s.recap || {};
      $('titleblock').innerHTML = `${bouncy(R.title || 'Thank you!', 'mid')}<p class="sub">${esc(R.subtitle || '')}</p>`;
      $('content').innerHTML = `<div class="final" id="recapCards" style="--cols:${s.items.length}"></div><div class="final-band st" id="recapBand" style="--i:${s.items.length + 1}"></div>`;
      $('source').textContent = 'You said, we do';
      $('ticker').innerHTML = s.items.map(it => it.pledge ? `<span>${esc(it.pledge)}</span>` : '').join('');
    }
    function paintRecap(s) {
      const idx = s.items.map(it => it.stats.avg).filter(v => v != null);
      const avgAll = idx.length ? +(idx.reduce((a, b) => a + b, 0) / idx.length).toFixed(1) : null;
      const wordsAll = s.items.reduce((a, it) => a + Object.values(it.words).reduce((x, y) => x + y, 0), 0);
      const key = JSON.stringify([s.participants, s.items.map(it => [it.stats, it.takeaway, it.words])]);
      if (key === cardsKey) return;
      cardsKey = key;
      $('recapCards').innerHTML = s.items.map((it, i) => {
        const oi = it.options.findIndex(o => o.id === it.stats.topId), opt = it.options[oi];
        const chips = Object.entries(it.words).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([w], k) => `<span style="--k:${k}">${esc(w)}</span>`).join('');
        return `<div class="card fcard st" style="--i:${i};--c:${LANES[i % LANES.length]}">
          <div class="fhead">Round ${i + 1}</div>
          <div class="fwin">${opt ? `<div class="fblob">${CROWN}${orbIcon(LANES[oi % LANES.length], opt.icon)}</div><div><b>${esc(opt.label)}</b><span>${it.stats.topPct}% of votes</span></div>` : '<div><b>No votes yet</b></div>'}</div>
          <div class="ft">${it.takeaway ? emphasise(it.takeaway) : ''}</div>
          ${chips ? `<div class="fchips">${chips}</div>` : ''}
          ${it.pledge ? `<div class="pledge" style="--k:${i}"><span class="stamp">We'll do</span>${esc(it.pledge)}</div>` : ''}
        </div>`;
      }).join('');
      $('recapBand').innerHTML = `
        <div class="stat"><span class="v" id="sb-p" data-v="0">0</span><span class="k">players</span></div>
        <div class="stat"><span class="v"><span id="sb-a" data-v="0">–</span><small>/5</small></span><span class="k">team outlook</span></div>
        <div class="stat"><span class="v" id="sb-w" data-v="0">0</span><span class="k">words shared</span></div>
        <div class="thanks">Honesty makes us stronger. Thank you.</div>`;
      FX.tween($('sb-p'), s.participants, undefined, 1400);
      if (avgAll != null) FX.tween($('sb-a'), avgAll, v => v.toFixed(1), 1400);
      FX.tween($('sb-w'), wordsAll, undefined, 1400);
    }

    // ---------- ROADMAP: the team walks a winding road, with the workload curve beneath ----------
    const LOAD_WORDS = [[90, 'Peak'], [75, 'Very busy'], [55, 'Busy'], [35, 'Steady'], [0, 'Calm']];
    const loadWord = v => LOAD_WORDS.find(([min]) => v >= min)[1];
    const SAY = { rest: 'Recharge time!', boss: "We've got this!", finish: 'We did it!' };
    // Smooth curve through the workload points that never overshoots them (monotone cubic).
    function smoothCurve(xs, ys) {
      const n = xs.length;
      if (n === 1) return () => ys[0];
      const d = xs.slice(1).map((x, i) => (ys[i + 1] - ys[i]) / (x - xs[i]));
      const m = xs.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
      d.forEach((di, i) => {
        if (!di) { m[i] = m[i + 1] = 0; return; }
        const a = m[i] / di, b = m[i + 1] / di, s = a * a + b * b;
        if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * di; m[i + 1] = t * b * di; }
      });
      return x => {
        let i = 0;
        while (i < n - 2 && x > xs[i + 1]) i++;
        const h = xs[i + 1] - xs[i], t = Math.max(0, Math.min(1, (x - xs[i]) / h)), t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
      };
    }
    function buildRoadmap(s) {
      const R = s.roadmap || {};
      const head = `${bouncy(R.title || 'The road ahead', 'mid')}<p class="sub">${esc(R.subtitle || '')}</p>`;
      const statsHead = !R.style || R.style === 'gantt' || R.style === 'chevron';   // these two styles show the numbers beside the title
      $('titleblock').innerHTML = R.style === 'road' ? head : statsHead ? `
        <div class="pk-head">
          <div>${head}</div>
          <div class="gt-stats st" style="--i:1" id="gtStats"></div>
        </div>` : `
        <div class="pk-head">
          <div>${head}</div>
          <div class="pk-hud st" style="--i:1" id="pkHud">
            <div class="pk-hud-k">${esc(R.workloadLabel || 'Workload')}</div>
            <div class="pk-hud-m"><span class="pk-seg">${'<i></i>'.repeat(5)}</span><b id="pkWord">&nbsp;</b></div>
            <div class="pk-hud-now" id="pkNow">&nbsp;</div>
          </div>
        </div>`;
      $('content').innerHTML = `<div class="card roadmap st" style="--i:0"><div class="road-box" id="road"></div></div>`;
      $('source').textContent = R.source || 'Next few months';
      $('ticker').innerHTML = statsHead ? '' : (R.steps || []).map(st => `<span>${esc(st.label)}: ${esc(st.when || '')}</span>`).join('');
      requestAnimationFrame(() => drawRoadmap(R));
    }
    function drawRoad(R) {
      const box = $('road'), steps = (R && R.steps) || [];
      if (!box || !steps.length) return;
      const W = box.clientWidth, H = box.clientHeight, u = U(), n = steps.length;
      const loaded = steps.map((st, i) => [i, st.load]).filter(([, v]) => typeof v === 'number');
      const hasLoad = loaded.length > 1;
      const loadH = hasLoad ? Math.max(u * 8, H * .26) : 0;
      const roadBottom = H - loadH - (hasLoad ? u * 1.2 : 0);
      const x0 = u * 6, x1 = W - u * 5, gap = n > 1 ? (x1 - x0) / (n - 1) : 0;
      const xs = steps.map((_, i) => n > 1 ? x0 + gap * i : W / 2);
      // Cards alternate above and below, so each one may use about two gaps; the end cards are pushed inside the box.
      const cw = Math.max(u * 9, Math.min(u * 14.5, gap * 2 - u * 1.2, (x0 + gap * 2 - u) / 1.5, (W - x1 + gap * 2 - u) / 1.5));
      const dx = x => Math.max(0, Math.min(W - cw, x - cw / 2)) - (x - cw / 2);
      box.style.setProperty('--cw', cw + 'px');
      const levels = steps.map((_, i) => steps.slice(0, i + 1).filter(x => (x.type || 'level') === 'level').length);
      const glyph = (st, i) => st.type === 'start' ? '<b>GO</b>'
        : st.type === 'rest' ? icon('help:snow')
        : st.type === 'boss' ? '<b>!</b>'
        : st.type === 'finish' ? icon('help:trophy')
        : `<b>${levels[i]}</b>`;
      box.innerHTML = `
        <svg class="road-svg" id="roadSvg" viewBox="0 0 ${W} ${H}" aria-hidden="true"></svg>
        ${hasLoad ? `<div class="load" id="load" style="height:${loadH}px"></div>` : ''}
        ${steps.map((st, i) => `
          <div class="stop ${st.type || 'level'} ${i === 0 ? 'first' : i === n - 1 ? 'last' : ''}" id="stop${i}" style="left:${xs[i]}px">
            <div class="dot">${glyph(st, i)}</div>
            <div class="scard ${i % 2 ? 'below' : 'above'}" style="--c:${LANES[i % LANES.length]};--dx:${dx(xs[i])}px">
              <span class="when">${esc(st.when || '')}</span>
              <b>${esc(st.type === 'boss' ? 'Boss level: ' + st.label : st.label)}</b>
              ${st.note ? `<span class="snote">${esc(st.note)}</span>` : ''}
            </div>
          </div>`).join('')}
        <div class="walker" id="walker"><div class="say" id="say"></div><i></i></div>`;

      // Wind the road as far as the cards allow: high stops carry their card above, low stops below.
      const cards = [...box.querySelectorAll('.scard')];
      const tallest = side => Math.max(0, ...cards.filter(c => c.classList.contains(side)).map(c => c.offsetHeight));
      const reach = u * 2.6 + u * 1.2;   // biggest dot radius + the gap to its card
      let hi = tallest('above') + reach, lo = roadBottom - tallest('below') - reach;
      const mid = (hi + lo) / 2, amp = Math.max(0, Math.min(lo - hi, u * 10));
      hi = mid - amp / 2; lo = mid + amp / 2;
      const pts = xs.map((x, i) => ({ x, y: i % 2 ? lo : hi }));
      pts.forEach((p, i) => ($('stop' + i).style.top = p.y + 'px'));
      const segs = pts.slice(1).map((b, i) => { const a = pts[i], mx = (a.x + b.x) / 2; return `M${a.x} ${a.y} C${mx} ${a.y} ${mx} ${b.y} ${b.x} ${b.y}`; });
      const full = segs.map((d, i) => i ? d.replace(/^M[^C]+/, '') : d).join(' ') || `M${pts[0].x} ${pts[0].y}`;
      $('roadSvg').innerHTML = `
        <path class="road-bed" d="${full}"/>
        <path class="road-dash" d="${full}"/>
        <path class="road-done" id="roadDone" d="${full}"/>
        ${segs.map((d, i) => `<path class="seg-measure" id="seg${i}" d="${d}"/>`).join('')}`;

      const meter = hasLoad ? drawLoad(R, steps, xs, loaded, W, loadH, u) : null;
      walk(steps, pts, meter);
    }
    // The workload strip: a faint forecast line, filled in behind the walker, with a live readout.
    function drawLoad(R, steps, xs, loaded, W, lh, u) {
      const curve = smoothCurve(loaded.map(([i]) => xs[i]), loaded.map(([, v]) => Math.max(0, Math.min(100, v))));
      const xa = xs[loaded[0][0]], xb = xs[loaded[loaded.length - 1][0]];
      const top = u * 2.4, base = lh - u * 2.3;
      const yOf = v => base - (Math.max(0, Math.min(100, v)) / 100) * (base - top);
      const samples = [];
      for (let x = xa; x < xb; x += 4) samples.push([x, yOf(curve(x))]);
      samples.push([xb, yOf(curve(xb))]);
      const line = samples.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
      const groups = [];
      steps.forEach((st, i) => {
        if (!st.group) return;
        const g = groups[groups.length - 1];
        if (g && g.label === st.group && g.last === i - 1) g.last = i; else groups.push({ label: st.group, first: i, last: i });
      });
      const half = (xs[1] - xs[0] || u * 8) * .42;
      const box = $('load');
      box.innerHTML = `
        <svg class="load-svg" viewBox="0 0 ${W} ${lh}" aria-hidden="true">
          <defs>
            <linearGradient id="loadFill" x1="0" y1="${top}" x2="0" y2="${base}" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#ffc400" stop-opacity=".55"/><stop offset=".45" stop-color="#5fb8ff" stop-opacity=".32"/><stop offset="1" stop-color="#3b6fff" stop-opacity=".04"/>
            </linearGradient>
            <linearGradient id="loadStroke" x1="0" y1="${top}" x2="0" y2="${base}" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#ffc400"/><stop offset=".5" stop-color="#8fd3ff"/><stop offset="1" stop-color="#5fb8ff"/>
            </linearGradient>
            <clipPath id="loadClip"><rect id="loadRect" x="0" y="0" width="${xa}" height="${lh}"/></clipPath>
          </defs>
          ${[100, 60, 20].map(v => `<line class="load-grid" x1="${xa}" x2="${xb}" y1="${yOf(v)}" y2="${yOf(v)}"/>`).join('')}
          ${xs.map(x => `<line class="load-guide" x1="${x}" x2="${x}" y1="0" y2="${base}"/>`).join('')}
          <path class="load-ghost" d="${line}"/>
          <g clip-path="url(#loadClip)">
            <path class="load-area" d="${line} L${xb} ${base} L${xa} ${base} Z"/>
            <path class="load-line" d="${line}"/>
          </g>
        </svg>
        <div class="load-k">${esc(R.workloadLabel || 'Workload')}</div>
        ${[[100, 'Peak'], [60, 'Busy'], [20, 'Calm']].map(([v, w]) => `<div class="load-lv" style="top:${yOf(v)}px">${w}</div>`).join('')}
        ${groups.map((g, k) => `<div class="load-band" id="band${k}" style="left:${xs[g.first] - half}px;width:${xs[g.last] - xs[g.first] + half * 2}px"><span>${esc(g.label)}</span></div>`).join('')}
        <div class="load-mark" id="loadMark"><i></i><span id="loadWord"></span></div>`;
      const mark = $('loadMark'), word = $('loadWord'), rect = $('loadRect');
      return {
        at(x) {
          const cx = Math.max(xa, Math.min(xb, x)), v = curve(cx);
          rect.setAttribute('width', Math.max(0, x));
          mark.style.transform = `translate(${cx}px, ${yOf(v)}px)`;
          mark.classList.toggle('hot', v >= 90);
          mark.classList.toggle('flip', cx > W - u * 12);
          const w = loadWord(v);
          if (word.textContent !== w) word.textContent = w;
        },
        reach(i) {
          if (i === 0) mark.classList.add('on');
          groups.forEach((g, k) => { if (g.first === i) $('band' + k).classList.add('on'); });
        },
      };
    }
    function walk(steps, pts, meter) {
      const lens = steps.slice(1).map((_, i) => $('seg' + i).getTotalLength());
      const totalLen = lens.reduce((a, b) => a + b, 0);
      const done = $('roadDone'), walker = $('walker'), say = $('say');
      done.style.strokeDasharray = `${totalLen} ${totalLen}`;
      done.style.strokeDashoffset = totalLen;
      const place = (i, len) => {
        const p = $('seg' + i).getPointAtLength(len);
        walker.style.transform = `translate(${p.x}px, ${p.y}px)`;
        if (meter) meter.at(p.x);
      };
      walker.style.transform = `translate(${pts[0].x}px, ${pts[0].y}px)`;
      if (meter) meter.at(pts[0].x);
      const reach = i => {
        const stop = $('stop' + i);
        if (!stop) return;
        stop.classList.add('reached');
        if (meter) meter.reach(i);
        const st = steps[i], line = st.say || SAY[st.type];
        if (line) { say.textContent = line; say.classList.remove('on'); void say.offsetWidth; say.classList.add('on'); }
        if (st.type === 'boss') { $('deck').classList.remove('shake'); void $('deck').offsetWidth; $('deck').classList.add('shake'); flashLights(); pulse.spike(1); }
        else if (st.type === 'finish') { walker.classList.add('arrived'); confetti.burst('cannons'); flashLights(); pulse.spike(1); }
        else pulse.spike(.7);
      };
      let seg = 0, acc = 0;
      const startWalk = () => {
        walker.classList.add('moving');
        const dur = 1100, t0 = performance.now();
        const step = t => {
          if (!walker.isConnected) return;
          const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          place(seg, lens[seg] * e);
          done.style.strokeDashoffset = totalLen - (acc + lens[seg] * e);
          if (k < 1) return requestAnimationFrame(step);
          acc += lens[seg]; seg++;
          walker.classList.remove('moving');
          reach(seg);
          if (seg < lens.length) later(startWalk, steps[seg].type === 'boss' ? 1800 : steps[seg].say || SAY[steps[seg].type] ? 1400 : 950);
        };
        requestAnimationFrame(step);
      };
      later(() => reach(0), 700);
      if (lens.length) later(startWalk, 1700);
    }

    // ---------- ROADMAP (default style "peak"): the season as a mountain range whose height is the workload ----------
    // The mountains rise, the camera zooms in and follows a light climbing the ridge from milestone to milestone,
    // each milestone plants a flag, and the camera pulls back to show the whole range. H skips to the end.
    let skipRoad = null;
    const loadBars = v => v >= 90 ? 5 : v >= 75 ? 4 : v >= 55 ? 3 : v >= 35 ? 2 : 1;
    function drawPeak(R) {
      const box = $('road'), steps = (R && R.steps) || [];
      skipRoad = null;
      if (!box || !steps.length) return;
      const token = (drawPeak.token = (drawPeak.token || 0) + 1);
      const W = box.clientWidth, H = box.clientHeight, u = U(), n = steps.length;
      const cl = (v, a, b) => Math.max(a, Math.min(b, v));
      const loads = steps.map(st => cl(typeof st.load === 'number' ? st.load : 50, 0, 100));
      const x0 = u * 5, x1 = W - u * 5, gap = n > 1 ? (x1 - x0) / (n - 1) : 0;
      const xs = steps.map((_, i) => n > 1 ? x0 + gap * i : W / 2);
      const lw = Math.max(u * 8, Math.min(u * 12.5, gap * 2 - u * .8));
      const levels = steps.map((_, i) => steps.slice(0, i + 1).filter(x => (x.type || 'level') === 'level').length);
      const glyph = (st, i) => st.type === 'start' ? '<b>GO</b>'
        : st.type === 'rest' ? icon('help:snow')
        : st.type === 'boss' ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21 V3.5 M6 4 H18 L15 8 L18 12 H6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>'
        : st.type === 'finish' ? icon('help:trophy')
        : `<b>${levels[i]}</b>`;
      box.classList.add('pk');
      box.innerHTML = `
        <div class="pk-world" id="pkWorld">
          <svg class="pk-svg" id="pkSvg" viewBox="0 0 ${W} ${H}" aria-hidden="true"></svg>
          ${steps.map((st, i) => `<div class="pk-pin ${st.type || 'level'}" id="pkPin${i}"><div class="dot">${glyph(st, i)}</div></div>`).join('')}
          ${steps.map((st, i) => `
            <div class="pk-lab ${st.type || 'level'}" id="pkLab${i}" style="width:${lw}px;--c:${st.type === 'boss' ? 'var(--gold)' : LANES[i % LANES.length]}">
              <span class="when">${esc(st.when || '')}</span>
              <b>${esc(st.label)}</b>
              ${st.note ? `<span class="snote"><span>${esc(st.note)}</span></span>` : ''}
            </div>`).join('')}
          <div class="pk-climber" id="pkClimber"><div class="say" id="say"></div><i></i></div>
        </div>`;

      // ---- geometry: the labels decide how tall the mountains may be ----
      const labs = steps.map((_, i) => $('pkLab' + i)), lh = labs.map(l => l.offsetHeight), maxH = Math.max(...lh);
      const rulerH = u * 2.4, base = H - rulerH, pole = u * 2.2, lgap = u * .6, mR = u * 1.3;
      const low = base - u * 3.2;
      const noteH = u * 1.6;   // the note that unfolds on the label in focus
      const skyTop = Math.min(low - u * 6, u * .6 + noteH + maxH * 2 + lgap + pole + mR + u * 1.4);
      const yOf = v => low - (v / 100) * (low - skyTop);
      const curve = smoothCurve(xs, loads);
      const valAt = x => n < 2 ? loads[0] : x < x0 ? loads[0] * (.5 + .5 * Math.max(0, x) / x0) : x > x1 ? loads[n - 1] * (.5 + .5 * Math.max(0, W - x) / (W - x1)) : curve(x);
      // rocky detail between milestones (zero at each milestone, so the values stay exact)
      const detail = x => {
        if (!gap) return 0;
        const k = Math.sin(Math.PI * (x - x0) / gap) ** 2, q = x / u;
        return k * u * ((1 - Math.abs(Math.sin(q * .55))) * 1.5 + (1 - Math.abs(Math.sin(q * 1.6 + 1))) * .6 - .75);
      };
      const ridgeY = x => yOf(valAt(x)) - detail(x);
      const sample = (f, a, b, stepPx) => { const p = []; for (let x = a; x < b; x += stepPx) p.push([x, f(x)]); p.push([b, f(b)]); return p; };
      const toPath = p => p.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
      const ridge = toPath(sample(ridgeY, 0, W, 3));
      const area = `${ridge} L${W} ${base} L0 ${base} Z`;
      const backRidge = (lift, ph, amp) => toPath(sample(x => yOf(cl(valAt(cl(x, 0, W)) * .6 + 30 + amp * Math.sin(x / W * 6.3 + ph) + amp * .5 * Math.sin(x / W * 15 + ph * 2), 0, 100)) - lift, -W * .3, W * 1.3, 8)) + ` L${W * 1.3} ${base} L${-W * .3} ${base} Z`;
      const summit = loads.indexOf(Math.max(...loads));

      // month bands on the ground, and highlighted stretches such as the ERP migration
      const runs = key => {
        const out = [];
        steps.forEach((st, i) => {
          const v = st[key]; if (!v) return;
          const g = out[out.length - 1];
          if (g && g.label === v && g.last === i - 1) g.last = i; else out.push({ label: v, first: i, last: i });
        });
        return out.map(g => ({ ...g, a: Math.max(0, xs[g.first] - gap / 2), b: Math.min(W, xs[g.last] + gap / 2) }));
      };
      const months = runs('month'), zones = runs('group');

      // labels float clear of the ridge and the markers beneath them, and stack above a left neighbour they would hit
      const lefts = xs.map(x => cl(x - lw / 2, u * .3, W - lw - u * .3));
      const highest = (a, b) => { let m = Infinity; for (let x = a; x <= b; x += 4) m = Math.min(m, ridgeY(x)); return m; };
      const bottoms = [];
      steps.forEach((_, i) => {
        let b = Math.min(ridgeY(xs[i]) - mR - pole, highest(lefts[i], lefts[i] + lw) - u * 1.1);
        xs.forEach((x, j) => { if (j !== i && x + mR > lefts[i] && x - mR < lefts[i] + lw) b = Math.min(b, ridgeY(x) - mR - u * .6); });
        const j = i - 1;
        if (j >= 0 && lefts[i] < lefts[j] + lw + u * .4) {
          const pb = bottoms[j], pt = pb - lh[j];
          if (b - lh[i] < pb + lgap && b > pt - lgap) b = pt - lgap;
        }
        bottoms.push(Math.max(lh[i] + noteH + u * .4, b));
      });
      labs.forEach((l, i) => { l.style.left = lefts[i] + 'px'; l.style.top = bottoms[i] + 'px'; });
      steps.forEach((_, i) => { const p = $('pkPin' + i).style; p.left = xs[i] + 'px'; p.top = ridgeY(xs[i]) + 'px'; });

      $('pkSvg').innerHTML = `
        <defs>
          <linearGradient id="pkBody" x1="0" y1="${skyTop}" x2="0" y2="${base}" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#2a3fd6"/><stop offset=".55" stop-color="#151085"/><stop offset="1" stop-color="#0b0848"/>
          </linearGradient>
          <linearGradient id="pkSnow" x1="0" y1="${yOf(100) - u}" x2="0" y2="${yOf(68)}" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
          </linearGradient>
          <linearGradient id="pkLit" x1="0" y1="${yOf(100)}" x2="0" y2="${yOf(20)}" gradientUnits="userSpaceOnUse">
            <stop offset="0" stop-color="#ffc400"/><stop offset=".35" stop-color="#ffe08a"/><stop offset=".6" stop-color="#8fd3ff"/><stop offset="1" stop-color="#5fb8ff"/>
          </linearGradient>
          <linearGradient id="pkZone">
            <stop offset="0" stop-color="#ffc400" stop-opacity="0"/><stop offset=".18" stop-color="#ffc400" stop-opacity=".22"/>
            <stop offset=".82" stop-color="#ffc400" stop-opacity=".22"/><stop offset="1" stop-color="#ffc400" stop-opacity="0"/>
          </linearGradient>
          <radialGradient id="pkGlow"><stop offset="0" stop-color="#ffc400" stop-opacity=".45"/><stop offset="1" stop-color="#ffc400" stop-opacity="0"/></radialGradient>
          <clipPath id="pkBodyClip"><path d="${area}"/></clipPath>
          <clipPath id="pkLitClip"><rect id="pkLitRect" x="0" y="0" width="0" height="${H}"/></clipPath>
        </defs>
        <circle class="pk-glow" id="pkGlow" cx="${xs[summit]}" cy="${ridgeY(xs[summit])}" r="${u * 16}" fill="url(#pkGlow)"/>
        <g class="pk-back" id="pkBack">
          <path class="pk-far" d="${backRidge(u * 1, 1.7, 16)}" style="transform-origin:0 ${base}px"/>
          <path class="pk-mid" d="${backRidge(-u * 1.5, 4.1, 12)}" style="transform-origin:0 ${base}px"/>
        </g>
        <g class="pk-terrain" style="transform-origin:0 ${base}px">
          <path class="pk-body" d="${area}"/>
          <path class="pk-snowcap" d="${area}"/>
          <g clip-path="url(#pkBodyClip)">
            ${zones.map((z, k) => `<rect class="pk-zone" id="pkZone${k}" x="${z.a}" y="${skyTop - u}" width="${z.b - z.a}" height="${base - skyTop + u}"/>`).join('')}
          </g>
          ${zones.map((z, k) => `<text class="pk-zone-t" id="pkZoneT${k}" x="${(z.a + z.b) / 2}" y="${base - u * 1}" font-size="${u * .85}">${esc(z.label.toUpperCase())}</text>`).join('')}
          <path class="pk-ridge" d="${ridge}"/>
          <path class="pk-ridge-lit" d="${ridge}" clip-path="url(#pkLitClip)"/>
        </g>
        ${steps.map((_, i) => `<line class="pk-pole" id="pkPole${i}" pathLength="1" x1="${xs[i]}" x2="${xs[i]}" y1="${ridgeY(xs[i]) - mR}" y2="${bottoms[i]}"/>`).join('')}
        <rect class="pk-ground" x="${-W * .3}" y="${base}" width="${W * 1.6}" height="${rulerH + u}"/>
        ${months.map((m, k) => `
          <g class="pk-month" id="pkMonth${k}">
            ${m.first ? `<line x1="${m.a}" x2="${m.a}" y1="${base + u * .4}" y2="${H - u * .4}"/>` : ''}
            <text x="${(m.a + m.b) / 2}" y="${base + rulerH * .62}" font-size="${u * .8}">${esc(m.label.toUpperCase())}</text>
          </g>`).join('')}`;

      // ---- camera ----
      const world = $('pkWorld'), climber = $('pkClimber'), say = $('say'), litRect = $('pkLitRect'), back = $('pkBack');
      const Z = 1.4;
      const cam = { x: W / 2, y: H / 2, z: 1 }, aim = { x: W / 2, y: H / 2, z: 1 };
      const focusY = i => (bottoms[i] - lh[i] - noteH + ridgeY(xs[i]) + mR) / 2;
      const apply = () => {
        const z = cam.z, tx = cl(W / 2 - cam.x * z, W - W * z, 0), ty = cl(H / 2 - cam.y * z, H - H * z, 0);
        world.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${z.toFixed(4)})`;
        back.setAttribute('transform', `translate(${((cam.x - W / 2) * .3 * (z - 1) / (Z - 1)).toFixed(2)} 0)`);
      };
      let lastT = performance.now();
      const frame = t => {
        if (token !== drawPeak.token || !world.isConnected) return;
        const k = 1 - Math.exp(-Math.min(.05, (t - lastT) / 1000) * 3.2);
        lastT = t;
        cam.x += (aim.x - cam.x) * k; cam.y += (aim.y - cam.y) * k; cam.z += (aim.z - cam.z) * k;
        apply();
        requestAnimationFrame(frame);
      };

      // ---- workload meter next to the title ----
      const hudBars = [...document.querySelectorAll('#pkHud .pk-seg i')], hudWord = $('pkWord'), hudNow = $('pkNow');
      let shownBars = -1;
      const meter = v => {
        const b = loadBars(v);
        if (b === shownBars) return;
        shownBars = b;
        hudBars.forEach((el, k) => el.classList.toggle('on', k < b));
        if (hudWord) { hudWord.textContent = loadWord(v); hudWord.classList.toggle('hot', b === 5); }
      };
      const placeClimber = x => {
        climber.style.transform = `translate(${x}px, ${ridgeY(x)}px)`;
        litRect.setAttribute('width', Math.max(0, x));
        meter(valAt(x));
      };

      // ---- the climb ----
      const lightGroup = (list, prefix, i) => list.forEach((g, k) => { if (g.first === i) { $(prefix + k).classList.add('on'); const t = $(prefix + 'T' + k); if (t) t.classList.add('on'); } });
      const reach = i => {
        const st = steps[i];
        $('pkPin' + i).classList.add('reached');
        $('pkPole' + i).classList.add('on');
        labs.forEach((l, k) => l.classList.toggle('focus', k === i));
        labs[i].classList.add('on');
        lightGroup(months, 'pkMonth', i);
        lightGroup(zones, 'pkZone', i);
        if (hudNow) hudNow.innerHTML = `<span>${esc(st.when || '')}</span> ${esc(st.label)}`;
        const line = st.say || SAY[st.type];
        if (line) { say.textContent = line; say.classList.remove('on'); void say.offsetWidth; say.classList.add('on'); }
        if (st.type === 'rest') snow.setIntensity(2.6);
        if (i === summit) $('pkGlow').classList.add('on');
        if (st.type === 'boss') { $('deck').classList.remove('shake'); void $('deck').offsetWidth; $('deck').classList.add('shake'); flashLights(); pulse.spike(1); }
        else if (st.type === 'finish') { climber.classList.add('arrived'); confetti.burst('cannons'); flashLights(); pulse.spike(1); }
        else pulse.spike(.6);
      };
      const dwell = i => steps[i].type === 'boss' ? 2100 : (steps[i].say || SAY[steps[i].type]) ? 1700 : 1150;
      const overview = () => {
        aim.x = W / 2; aim.y = H / 2; aim.z = 1;
        world.classList.remove('touring');
        labs.forEach(l => l.classList.remove('focus'));
        steps.forEach((_, i) => { labs[i].classList.add('on'); $('pkPin' + i).classList.add('reached'); $('pkPole' + i).classList.add('on'); });
        if (hudNow) hudNow.textContent = R.overview || 'The whole road ahead';
      };
      const travel = i => {
        if (token !== drawPeak.token) return;
        const a = xs[i], b = xs[i + 1], fa = focusY(i), fb = focusY(i + 1), t0 = performance.now(), dur = 950;
        if (steps[i].type === 'rest') snow.setIntensity(.8);
        const step = t => {
          if (token !== drawPeak.token || !world.isConnected) return;
          const k = Math.min(1, (t - t0) / dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
          const x = a + (b - a) * e;
          placeClimber(x);
          aim.x = x; aim.y = fa + (fb - fa) * e;
          if (k < 1) return requestAnimationFrame(step);
          reach(i + 1);
          if (i + 2 < n) at(() => travel(i + 1), dwell(i + 1));
          else at(overview, 2300);
        };
        requestAnimationFrame(step);
      };
      const finish = () => {
        drawPeak.token++;
        box.classList.remove('rise');
        world.classList.add('shown');
        placeClimber(xs[n - 1]);
        climber.classList.add('arrived');
        months.forEach((_, k) => $('pkMonth' + k).classList.add('on'));
        zones.forEach((_, k) => { $('pkZone' + k).classList.add('on'); $('pkZoneT' + k).classList.add('on'); });
        $('pkGlow').classList.add('on');
        cam.x = aim.x = W / 2; cam.y = aim.y = H / 2; cam.z = aim.z = 1;
        overview(); apply();
        snow.setIntensity(.8);
      };
      skipRoad = finish;

      const at = (fn, ms) => later(() => token === drawPeak.token && fn(), ms);
      placeClimber(xs[0]);
      apply();
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
      box.classList.add('rise');
      requestAnimationFrame(frame);
      at(() => world.classList.add('shown'), 900);
      at(() => { world.classList.add('touring'); aim.x = xs[0]; aim.y = focusY(0); aim.z = Z; }, 1400);
      at(() => reach(0), 1900);
      if (n > 1) at(() => travel(0), 1900 + dwell(0)); else at(overview, 3000);
    }
    // ---------- ROADMAP (default style "gantt"): a clean timeline of overlapping workstreams, with the workload beneath ----------
    // Thin flat bars on a month axis, three quiet markers (today, the holiday break, the gold cutover), and one workload
    // line underneath. On entry the bars grow in from left to right and the workload line draws along. H skips to the end.
    const fmtDay = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    // An item's dates as text: "17 Dec", "17–18 Dec" or "29 Jan – 1 Feb" (end dates are inclusive)
    const fmtSpan = it => {
      const a = new Date(it.a), b = new Date(it.b - DAY);
      if (it.type === 'milestone' || it.b - it.a <= DAY) return fmtDay(it.a);
      return a.getMonth() === b.getMonth() ? `${a.getDate()}–${fmtDay(b)}` : `${fmtDay(a)} – ${fmtDay(b)}`;
    };
    // What both timeline styles (gantt and chevron) read from the roadmap: its items, days off, and the team workload,
    // where every active workstream adds its weight and the holiday break damps it, plus the peak weeks around the peak.
    function roadModel(R) {
      const cl = (v, a, b) => Math.max(a, Math.min(b, v));
      const t0 = day(R.start), t1 = day(R.end), rows = R.rows || [];
      const items = rows.flatMap((r, ri) => (r.items || []).map(it => {
        const a = day(it.start || it.date), b = (it.end ? day(it.end) : a) + DAY;   // end dates are inclusive
        return { ...it, ri, a, b, mid: (a + b) / 2 };
      }));
      // days off (Christmas, New Year): end dates are inclusive
      const hols = (R.holidays || (R.holiday ? [R.holiday] : [])).map(h => ({ ...h, a: day(h.start), b: day(h.end || h.start) + DAY }));
      const offAt = t => hols.find(h => t >= h.a && t < h.b);
      const rawAt = t => {
        let v = R.baseLoad ?? .6;
        for (const it of items) {
          const w = it.weight ?? (it.type === 'milestone' ? .8 : 1);
          if (it.type === 'milestone') { const d = (t - it.mid) / (DAY * 2.5); v += w * Math.exp(-d * d); }
          else if (t >= it.a && t < it.b) v += it.fade ? w * (1 - .7 * (t - it.a) / (it.b - it.a)) : w;
        }
        const off = offAt(t);
        return off ? v * (off.factor ?? .35) : v;
      };
      const days = [];
      for (let t = t0; t <= t1; t += DAY) days.push(t);
      const raw = days.map(t => rawAt(t + DAY / 2));
      const sm = raw.map((_, k) => { let s = 0, ws = 0; for (let j = -4; j <= 4; j++) { const w = Math.exp(-(j * j) / 6); s += raw[cl(k + j, 0, raw.length - 1)] * w; ws += w; } return s / ws; });
      const top = Math.max(...sm), vals = sm.map(v => v / top * 100);
      // the peak weeks: the stretch around the peak where the workload stays high
      const pk = vals.indexOf(100), thr = R.peakZone ?? 55;
      let z0 = pk, z1 = pk;
      while (z0 > 0 && vals[z0 - 1] >= thr) z0--;
      while (z1 < vals.length - 1 && vals[z1 + 1] >= thr) z1++;
      const keyMs = items.find(it => it.key && it.type === 'milestone');
      const today = R.today ? day(R.today) : new Date(new Date().toDateString()).getTime();
      return { t0, t1, rows, items, hols, days, vals, peakT: days[pk], zone: { a: days[z0], b: days[z1] + DAY }, keyMs, today };
    }
    // the numbers beside the title: how much, how soon, who
    function roadStats(R, M) {
      const el = $('gtStats');
      if (!el) return;
      const weeks = M.keyMs ? Math.round((M.keyMs.a - M.today) / (7 * DAY)) : 0;
      const stats = (R.stats || [{ value: '{items}', label: 'key moments' }, { value: '{weeks}', label: `weeks to ${M.keyMs ? M.keyMs.label.split(' ')[0].toLowerCase() : 'go'}` }, { value: '1', label: 'team' }])
        .map(st => ({ ...st, value: String(st.value).replace('{items}', M.items.length).replace('{weeks}', weeks) }))
        .filter(st => !/^-|^0$/.test(st.value));
      el.innerHTML = stats.map((st, k) => `<div style="--k:${k}"><b data-v="0">${esc(st.value)}</b><span>${esc(st.label)}</span></div>`).join('');
      el.querySelectorAll('b').forEach((b, k) => { const v = Number(b.textContent); if (v > 1) { b.textContent = '0'; later(() => FX.tween(b, v, x => Math.round(x), 1200), 500 + k * 200); } });
    }
    function drawGantt(R) {
      const box = $('road'), rows = (R && R.rows) || [];
      skipRoad = null;
      if (!box || !rows.length || !R.start || !R.end) return;
      const W = box.clientWidth, H = box.clientHeight, u = U();
      const cl = (v, a, b) => Math.max(a, Math.min(b, v));
      const t0 = day(R.start), t1 = day(R.end), span = t1 - t0;
      const cx0 = u * 11, cx1 = W - u * 1;
      const X = t => cx0 + (cl(t, t0, t1) - t0) / span * (cx1 - cx0);
      const sweep = x => (.25 + 1.6 * (x - cx0) / (cx1 - cx0)).toFixed(2) + 's';   // entry delay: left to right
      const headH = u * 4.4, gap = u * 1.6, loadH = Math.max(u * 6.5, H * .22);
      const rowH = cl((H - headH - gap - loadH) / rows.length, u * 3.8, u * 5.4);
      const rowsTop = headH, rowsBot = headH + rowH * rows.length;
      const loadTop = rowsBot + gap, loadBot = H - u * .4;
      const ly0 = loadTop + u * 1.6, ly1 = loadBot;
      const yOf = v => ly1 - v / 100 * (ly1 - ly0);
      const barY = ri => rowsTop + rowH * ri + rowH * .5;   // centre line of a row's bars
      const barH = u * .85;

      // ---- the workload (shared with the chevron style) ----
      const M = roadModel(R), { items, hols, days, vals, zone, peakT } = M;
      const curve = smoothCurve(days.map(X), vals);
      const pts = [];
      for (let x = cx0; x < cx1; x += 3) pts.push([x, yOf(curve(x))]);
      pts.push([cx1, yOf(curve(cx1))]);
      const line = pts.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');

      roadStats(R, M);

      // ---- grid and markers ----
      const months = [];
      for (let m = new Date(t0); m.getTime() < t1; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) months.push(Math.max(t0, new Date(m.getFullYear(), m.getMonth(), 1).getTime()));
      const today = M.today, when = fmtSpan;
      const marks = [];
      if (today >= t0 && today <= t1) marks.push({ cls: 'today', x: X(today), text: 'Today' });
      hols.forEach(h => marks.push({ cls: 'hol', x: (X(h.a) + X(h.b)) / 2, text: h.label || 'Holiday' }));
      marks.sort((p, q) => p.x - q.x);
      items.forEach(it => { if (it.key && it.type === 'milestone') marks.push({ cls: 'key', x: X(it.mid), text: `${it.label} · ${it.when || when(it)}` }); });
      box.classList.add('gt');
      box.classList.remove('gt-done');
      box.innerHTML = `
        <svg class="gt-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">
          <defs>
            <linearGradient id="gtStroke" x1="0" y1="${ly0}" x2="0" y2="${ly1}" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#ffc400"/><stop offset=".5" stop-color="#8fd3ff"/><stop offset="1" stop-color="#5fb8ff"/>
            </linearGradient>
            <linearGradient id="gtFill" x1="0" y1="${ly0}" x2="0" y2="${ly1}" gradientUnits="userSpaceOnUse">
              <stop offset="0" stop-color="#ffc400" stop-opacity=".32"/><stop offset=".45" stop-color="#8fd3ff" stop-opacity=".16"/><stop offset="1" stop-color="#5fb8ff" stop-opacity=".02"/>
            </linearGradient>
          </defs>
          <linearGradient id="gtZone" x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" stop-color="#ffc400" stop-opacity="0"/><stop offset=".08" stop-color="#ffc400" stop-opacity=".13"/>
            <stop offset=".92" stop-color="#ffc400" stop-opacity=".13"/><stop offset="1" stop-color="#ffc400" stop-opacity="0"/>
          </linearGradient>
          <g class="gt-zone">
            <rect x="${X(zone.a) - u * 1.5}" y="${rowsTop - u * .4}" width="${X(zone.b) - X(zone.a) + u * 3}" height="${loadBot - rowsTop + u * .4}" fill="url(#gtZone)"/>
            <line class="gt-zedge" x1="${X(zone.a)}" x2="${X(zone.b)}" y1="${rowsTop - u * .4}" y2="${rowsTop - u * .4}"/>
            <line class="gt-zedge" x1="${X(zone.a)}" x2="${X(zone.b)}" y1="${loadBot}" y2="${loadBot}"/>
          </g>
          ${hols.map(h => `<rect class="gt-hol" x="${X(h.a)}" y="${rowsTop - u * .4}" width="${X(h.b) - X(h.a)}" height="${loadBot - rowsTop + u * .4}"/>`).join('')}
          ${months.map(t => `<line class="gt-mline" x1="${X(t)}" x2="${X(t)}" y1="${headH - u * 2}" y2="${loadBot}"/>`).join('')}
          <line class="gt-sep" x1="0" x2="${W}" y1="${rowsBot + gap / 2}" y2="${rowsBot + gap / 2}"/>
          <path class="gt-area" d="${line} L${cx1} ${ly1} L${cx0} ${ly1} Z"/>
          <path class="gt-line" pathLength="1" d="${line}"/>
          ${marks.map((m, k) => `<path class="gt-mk-line ${m.cls}" id="gtML${k}" style="--d:${sweep(m.x)}" d="M${m.x} ${u * 1.5} V${loadBot}"/>`).join('')}
        </svg>
        ${months.map(t => `<div class="gt-mon" style="left:${X(t)}px;top:${headH - u * 1.9}px">${new Date(t).toLocaleDateString('en-GB', { month: 'short' })}</div>`).join('')}
        ${marks.map((m, k) => `<div class="gt-mk ${m.cls}" id="gtMK${k}" style="left:${m.x}px;--d:${sweep(m.x)}">${esc(m.text)}</div>`).join('')}
        ${rows.map((r, i) => `<div class="gt-rlab" style="top:${barY(i)}px">${esc(r.label || '')}${r.note ? `<small>${esc(r.note)}</small>` : ''}</div>`).join('')}
        ${items.map((it, k) => it.type === 'milestone' ? `
          <div class="gt-ms ${it.key ? 'key' : ''}" style="left:${X(it.mid)}px;top:${barY(it.ri)}px;--d:${sweep(X(it.mid))}"><i></i></div>` : `
          <div class="gt-bar ${it.fade ? 'fade' : ''} ${it.key ? 'key' : ''}" style="left:${X(it.a)}px;width:${Math.max(u * .6, X(it.b) - X(it.a))}px;top:${barY(it.ri) - barH / 2}px;height:${barH}px;--d:${sweep(X(it.a))}"></div>`).join('')}
        ${items.map((it, k) => it.key && it.type === 'milestone' ? '' : `
          <div class="gt-blab ${it.key ? 'key' : ''}" id="gtL${k}" style="left:${it.type === 'milestone' ? X(it.mid) - u * .45 : X(it.a)}px;--d:${sweep(X(it.a))}"><b>${esc(it.label || '')}</b> ${esc(it.when || when(it))}</div>`).join('')}
        <div class="gt-rlab wl" style="top:${(ly0 + ly1) / 2}px">${esc(R.workloadLabel || 'Workload')}</div>
        <div class="gt-peak" style="left:${X(peakT)}px;top:${yOf(100)}px"><span>${esc(R.peakLabel || 'Peak')}</span></div>
        <div class="gt-zlab" id="gtZlab" style="left:${X(zone.a)}px;top:${loadTop + u * .1}px"><b>${esc(R.peakZoneLabel || 'Peak weeks')}</b>${R.placeholder ? '' : ` ${fmtDay(zone.a)} – ${fmtDay(zone.b - DAY)}`}${R.peakZoneNote ? ` · ${esc(R.peakZoneNote)}` : ''}</div>`;

      // item labels: above the bar when the lane is free, otherwise below it; keep them inside the box
      rows.forEach((_, ri) => {
        const lane = { up: -Infinity, down: -Infinity };
        items.map((it, k) => ({ it, k, el: $('gtL' + k) })).filter(o => o.el && o.it.ri === ri)
          .sort((p, q) => p.el.offsetLeft - q.el.offsetLeft)
          .forEach(({ it, el }) => {
            const w = el.offsetWidth;
            let left = Math.min(el.offsetLeft, W - w - u * .2);
            const side = left >= lane.up + u * .8 ? 'up' : left >= lane.down + u * .8 ? 'down' : 'up';
            lane[side] = left + w;
            el.style.left = left + 'px';
            el.classList.add(side);
            el.style.top = (side === 'up' ? barY(ri) - barH / 2 - u * .3 : barY(ri) + barH / 2 + u * .3) + 'px';
          });
      });
      // the marker lines break where they cross a label, so the text stays clean
      const rects = [...box.querySelectorAll('.gt-blab')].map(el => {
        const h = el.offsetHeight, top = parseFloat(el.style.top) - (el.classList.contains('up') ? h : 0);
        return { l: el.offsetLeft, r: el.offsetLeft + el.offsetWidth, t: top - u * .15, b: top + h + u * .15 };
      });
      marks.forEach((m, k) => {
        const cuts = rects.filter(r => m.x > r.l - 2 && m.x < r.r + 2).sort((p, q) => p.t - q.t);
        let y = u * 1.5, d = '';
        cuts.forEach(c => { if (c.t > y) d += `M${m.x} ${y} V${c.t} `; y = Math.max(y, c.b); });
        if (y < loadBot) d += `M${m.x} ${y} V${loadBot}`;
        $('gtML' + k).setAttribute('d', d.trim());
      });
      // the peak-weeks label and the "Peak" label must not overlap: move the first to the end of the zone, else drop the second
      {
        const zl = $('gtZlab'), pk = box.querySelector('.gt-peak span');
        const hit = () => { const a = zl.getBoundingClientRect(), b = pk.getBoundingClientRect(); return a.left < b.right + 8 && b.left < a.right + 8 && a.top < b.bottom && b.top < a.bottom; };
        if (zl && pk && hit()) { zl.style.left = Math.max(cx0, X(zone.b) - zl.offsetWidth) + 'px'; if (hit()) pk.hidden = true; }
      }
      // keep the marker labels apart
      let edge = -Infinity;
      marks.forEach((m, k) => {
        const el = $('gtMK' + k), w = el.offsetWidth;
        const left = cl(m.x - w / 2, Math.max(0, edge + u * .8), W - w);
        el.style.left = left + 'px';
        edge = left + w;
      });
      const done = () => box.classList.add('gt-done');
      skipRoad = done;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    }

    // ---------- ROADMAP style "chevron": the weeks ahead as a row of arrows, with the key dates as cards beneath ----------
    // Each arrow is half a month (a whole month for a long timeline) and turns gold as the workload builds. A white pin marks
    // today, a gold pin the key milestone, a gold bracket the peak weeks. Each card gives the date, what happens and its
    // workstream (in that workstream's colour; a row's "color" overrides it). Same data as the gantt style: only the look differs.
    const WS_COLORS = ['#7cc4ff', '#39c08f', '#ff8fb1', '#9f86ff', '#8fd3ff', '#d9b8ff'];
    function drawChevron(R) {
      const box = $('road');
      skipRoad = null;
      if (!box || !(R.rows || []).length || !R.start || !R.end) return;
      const M = roadModel(R), u = U(), W = box.clientWidth, H = box.clientHeight;
      roadStats(R, M);
      // the periods: half months, or whole months for a timeline longer than four months
      const whole = M.t1 - M.t0 > 120 * DAY, periods = [];
      for (let a = M.t0; a <= M.t1;) {
        const d = new Date(a), y = d.getFullYear(), m = d.getMonth();
        const mid = new Date(y, m, 16).getTime(), next = new Date(y, m + 1, 1).getTime();
        const b = whole || a >= mid ? next : mid;
        periods.push({ a, b: Math.min(b, M.t1 + DAY), cards: [] });
        a = b;
      }
      const at = t => periods.findIndex(p => t >= p.a && t < p.b);
      // every item goes to the period it starts in (one that started before the timeline goes to the first)
      M.items.forEach(it => { const k = at(it.a); if (k >= 0) periods[k].cards.push({ it, t: it.a }); else if (it.a < M.t0 && it.b > M.t0) periods[0].cards.push({ it, t: M.t0 }); });
      M.hols.forEach(h => { const k = at(h.a); if (k >= 0) periods[k].cards.push({ hol: h, t: h.a }); });
      while (periods.length > 1 && !periods[periods.length - 1].cards.length) periods.pop();
      const n = periods.length, colW = W / n, end = periods[n - 1].b;
      periods.forEach((p, k) => {
        p.cards.sort((x, y) => x.t - y.t || (y.it && y.it.key ? 1 : 0) - (x.it && x.it.key ? 1 : 0));
        let s = 0, c = 0;
        M.days.forEach((t, j) => { if (t >= p.a && t < p.b) { s += M.vals[j]; c++; } });
        p.load = c ? s / c : 0;
        const a = new Date(p.a), z = new Date(p.b - DAY), mon = a.toLocaleDateString('en-GB', { month: whole ? 'long' : 'short' });
        p.name = mon;
        p.range = whole ? '' : `${a.getDate()}–${z.getDate()}`;
      });
      // a date's place along the arrows (each arrow covers its own period)
      const xAt = t => { const k = Math.max(0, Math.min(n - 1, at(t) < 0 ? (t < M.t0 ? 0 : n - 1) : at(t))), p = periods[k]; return k * colW + Math.max(0, Math.min(1, (t - p.a) / (p.b - p.a))) * colW; };
      const pinH = u * 2.4, bandH = u * 3.2, brH = u * 2.2, bandTop = pinH, bandBot = pinH + bandH, notch = Math.min(u * 1.2, colW * .12), g = u * .35;
      const arrow = k => {
        const x0 = k * colW + (k ? g / 2 : 0), x1 = (k + 1) * colW - g / 2, ym = (bandTop + bandBot) / 2;
        return [[x0, bandTop], [x1 - notch, bandTop], [x1, ym], [x1 - notch, bandBot], [x0, bandBot], ...(k ? [[x0 + notch, ym]] : [])].map(q => q.map(v => v.toFixed(1)).join(',')).join(' ');
      };
      const pins = [];
      if (M.today >= M.t0 && M.today < end) pins.push({ cls: 'today', x: xAt(M.today), text: 'Today' });
      if (M.keyMs && M.keyMs.a < end) pins.push({ cls: 'key', x: xAt(M.keyMs.a), text: `${M.keyMs.label} · ${M.keyMs.when || fmtSpan(M.keyMs)}` });
      const zx0 = xAt(M.zone.a), zx1 = Math.max(zx0 + u * 2, xAt(M.zone.b));
      const color = it => (M.rows[it.ri] && M.rows[it.ri].color) || WS_COLORS[it.ri % WS_COLORS.length];
      const card = (c, k, j) => {
        const d = `--d:${(.55 + k * .14 + j * .09).toFixed(2)}s`;
        if (c.hol) return `<div class="cv-card cv-hol" style="${d}"><div class="cv-top"><span class="cv-when">${esc(fmtSpan({ ...c.hol, type: 'bar' }))}</span><span class="cv-ws">${icon('help:snow')}</span></div><b>${esc(c.hol.label || 'Holiday')}</b></div>`;
        const it = c.it, ws = (M.rows[it.ri] && M.rows[it.ri].label) || '';
        return `<div class="cv-card ${it.key ? 'cv-key' : ''} ${it.key && it.type === 'milestone' ? 'cv-hero' : ''} ${it.fade ? 'cv-fade' : ''}" style="--c:${color(it)};${d}">
          <div class="cv-top"><span class="cv-when">${esc(it.when || fmtSpan(it))}</span><span class="cv-ws">${esc(ws)}</span></div>
          <b>${esc(it.label || '')}</b></div>`;
      };
      box.classList.add('cv');
      box.classList.remove('cv-done');
      box.style.setProperty('--cs', 1);
      box.innerHTML = `
        <svg class="cv-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">
          <defs><linearGradient id="cvGlow" x1="0" x2="0" y1="${bandTop}" y2="${bandBot}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffc400" stop-opacity="0"/><stop offset="1" stop-color="#ffc400" stop-opacity=".9"/></linearGradient></defs>
          ${periods.map((p, k) => `<polygon class="cv-arrow" style="--k:${k}" points="${arrow(k)}"/><polygon class="cv-heat" style="--k:${k};--h:${(Math.pow(p.load / 100, 2) * .5).toFixed(3)}" points="${arrow(k)}"/>`).join('')}
          ${pins.map(m => `<line class="cv-pin-line ${m.cls}" x1="${m.x}" x2="${m.x}" y1="${pinH - u * .5}" y2="${bandBot}"/>`).join('')}
          <path class="cv-bracket" pathLength="1" d="M${zx0} ${bandBot + u * .55} v${u * .5} H${zx1} v${-u * .5}"/>
        </svg>
        ${periods.map((p, k) => `<div class="cv-head" style="left:${k * colW + (k ? notch : 0)}px;width:${colW - notch * (k ? 2 : 1)}px;top:${bandTop}px;height:${bandH}px;--k:${k}"><b>${esc(p.name)}</b>${p.range ? `<span>${p.range}</span>` : ''}</div>`).join('')}
        ${pins.map((m, k) => `<div class="cv-pin ${m.cls}" id="cvPin${k}" style="left:${m.x}px">${esc(m.text)}</div>`).join('')}
        <div class="gt-zlab" id="cvZlab" style="left:${zx0}px;top:${bandBot + u * 1.15}px"><b>${esc(R.peakZoneLabel || 'Peak weeks')}</b>${R.placeholder ? '' : ` ${fmtDay(M.zone.a)} – ${fmtDay(M.zone.b - DAY)}`}${R.peakZoneNote ? ` · ${esc(R.peakZoneNote)}` : ''}</div>
        <div class="cv-cols" style="top:${bandBot + brH + u * .6}px">
          ${periods.map((p, k) => `<div class="cv-col" style="width:${colW}px">${p.cards.map((c, j) => card(c, k, j)).join('')}</div>`).join('')}
        </div>`;
      // keep the pin labels apart and inside the box; the key pin's label sits to the left of its pin near the right edge
      let edge = -Infinity;
      pins.map((m, k) => ({ m, el: $('cvPin' + k) })).sort((p, q) => p.m.x - q.m.x).forEach(({ m, el }) => {
        const w = el.offsetWidth, left = Math.max(edge + u * .8, Math.min(m.x - u * .5, W - w));
        el.style.left = left + 'px';
        edge = left + w;
      });
      { const zl = $('cvZlab'); zl.style.left = Math.max(0, Math.min(zx0, W - zl.offsetWidth)) + 'px'; }
      // the cards fill the room: as large as fits (up to 15% larger), smaller when one column is too full
      // (again once the fonts have loaded: the first screen of a fresh page can be measured with a fallback font)
      const cols = box.querySelector('.cv-cols'), over = () => [...cols.children].some(c => c.scrollHeight > c.clientHeight + 1);
      // (no transitions while measuring: with reduced motion every property gets a tiny one, and a read would see the old size)
      const fit = () => {
        let cs = 1.15;
        box.classList.add('cv-fit');
        box.style.setProperty('--cs', cs);
        while (cs > .6 && over()) { cs -= .05; box.style.setProperty('--cs', cs.toFixed(2)); }
        box.classList.remove('cv-fit');
      };
      fit();
      const refit = () => { if (cols.isConnected) fit(); else document.fonts.removeEventListener('loadingdone', refit); };
      if (document.fonts) { document.fonts.addEventListener('loadingdone', refit); document.fonts.ready.then(() => requestAnimationFrame(refit)); }
      const done = () => box.classList.add('cv-done');
      skipRoad = done;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    }

    const drawRoadmap = R => ({ road: drawRoad, peak: drawPeak, chevron: drawChevron }[(R && R.style)] || drawGantt)(R || {});

    // ---------- FINALE: yes we can! Then happy holidays ----------
    // Act 1: the rally lines one by one, then YES WE CAN! with fireworks and confetti.
    // Act 2 (a few seconds later): the lines make way, baubles drop from the string lights, a Christmas tree grows up,
    // the snow thickens and a golden "Happy holidays" lands letter by letter, with the thank-you line beneath.
    // finale.holidays: '' skips act 2.
    const BAUBLES = [   // x (% of the screen), string length and size (in u), colours, sway time
      { x: 4, len: 8, size: 4.2, c: ['#ffe58a', '#c98f00'], sw: 3.1 },
      { x: 10.5, len: 16, size: 5.6, c: ['#9fdcff', '#2c6fe0'], sw: 3.8, band: 1 },
      { x: 17, len: 5, size: 3.4, c: ['#ffffff', '#9fb2e8'], sw: 2.7 },
      { x: 83, len: 6.5, size: 3.6, c: ['#c9bcff', '#6a52e0'], sw: 2.9 },
      { x: 89.5, len: 14.5, size: 5.4, c: ['#ffe58a', '#c98f00'], sw: 3.6, band: 1 },
      { x: 96, len: 9, size: 4, c: ['#9fdcff', '#2c6fe0'], sw: 3.3 },
    ];
    const SPARKS = [[-5, 12, 1.1], [7, -34, .8], [24, 96, .7], [45, -40, 1], [63, 98, .8], [86, -30, .9], [103, 22, 1.2], [96, 88, .7], [-2, 82, .75], [33, -22, .6]];
    const STAR = '<path d="M12 0C12.9 7.6 16.4 11.1 24 12 16.4 12.9 12.9 16.4 12 24 11.1 16.4 7.6 12.9 0 12 7.6 11.1 11.1 7.6 12 0Z"/>';
    function bauble(b, k) {
      const id = 'bbg' + k;
      return `<div class="bb" style="left:${b.x}%;--len:${b.len};--size:${b.size};--d:${(k % 3) * 160 + (k > 2 ? 90 : 0)}ms;--sw:${b.sw}s">
        <div class="bb-swing"><i class="bb-str"></i>
          <svg class="bb-ball" viewBox="0 0 100 122"><defs><radialGradient id="${id}" cx="36%" cy="58%" r="72%"><stop offset="0" stop-color="${b.c[0]}"/><stop offset="1" stop-color="${b.c[1]}"/></radialGradient></defs>
            <circle cx="50" cy="7" r="5.5" fill="none" stroke="#d8dcf2" stroke-width="3"/>
            <rect x="38" y="11" width="24" height="13" rx="3" fill="#d8dcf2"/><rect x="38" y="19" width="24" height="3" fill="#9aa1c8"/>
            <circle cx="50" cy="72" r="48" fill="url(#${id})"/>
            ${b.band ? '<path d="M3.5 66 Q50 86 96.5 66 M5 82 Q50 102 95 82" fill="none" stroke="#fff" stroke-opacity=".38" stroke-width="4.5"/>' : ''}
            <ellipse cx="33" cy="52" rx="10" ry="17" transform="rotate(28 33 52)" fill="#fff" opacity=".5"/>
          </svg></div></div>`;
    }
    // A Christmas tree for act 2: it grows up from the snow, its lights switch on one by one and twinkle, and the
    // star lands on top. Drawn here (no image files); finale.tree: false leaves it out.
    const TREE_LIGHTS = ['#ffd34d', '#ffffff', '#8fd3ff', '#c9a8ff'];
    const qpt = (p, t) => [(1 - t) ** 2 * p[0] + 2 * (1 - t) * t * p[2] + t * t * p[4], (1 - t) ** 2 * p[1] + 2 * (1 - t) * t * p[3] + t * t * p[5]];
    function xmasTree(t, k) {
      const g = 'xtg' + k, sg = 'xts' + k, hg = 'xth' + k;
      const tiers = ['M100 92 L178 214 Q100 234 22 214 Z', 'M100 56 L152 146 Q100 162 48 146 Z', 'M100 26 L130 92 Q100 103 70 92 Z'];
      const snow = ['M28 216 Q100 236 172 216', 'M53 148 Q100 164 147 148', 'M74 94 Q100 104 126 94'];
      const garlands = [[46, 184, 100, 206, 156, 172, 7], [64, 126, 102, 142, 138, 114, 5], [80, 72, 102, 82, 120, 62, 3]];
      let n = 0;
      const lights = garlands.map(([x0, y0, x1, y1, x2, y2, m]) => Array.from({ length: m }, (_, i) => {
        const [x, y] = qpt([x0, y0, x1, y1, x2, y2], (i + .5) / m), c = TREE_LIGHTS[n % TREE_LIGHTS.length];
        return `<g class="xt-l" style="--k:${n++}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="9" fill="${c}" opacity=".3"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.2" fill="${c}"/></g>`;
      }).join('')).join('');
      const balls = [[58, 198, '#4f9dff'], [143, 199, '#a58bff'], [80, 132, '#ffc400'], [121, 104, '#5fb8ff'], [96, 60, '#ffffff'], [118, 176, '#ffc400']]
        .map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="5.6" fill="${c}"/><circle cx="${x - 1.8}" cy="${y - 2}" r="1.7" fill="#fff" opacity=".7"/>`).join('');
      return `<div class="xtree" style="left:${t.x}%;--w:${t.w};--d:${t.d}ms"><svg viewBox="0 0 200 260" aria-hidden="true">
        <defs><linearGradient id="${g}" x1="0" x2="1"><stop offset="0" stop-color="#2fbf7f"/><stop offset=".55" stop-color="#16884f"/><stop offset="1" stop-color="#0b5a3a"/></linearGradient>
          <linearGradient id="${sg}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset="1" stop-color="#ffb800"/></linearGradient>
          <radialGradient id="${hg}"><stop offset="0" stop-color="#ffd34d" stop-opacity=".9"/><stop offset="1" stop-color="#ffd34d" stop-opacity="0"/></radialGradient></defs>
        <path d="M14 256 Q100 234 186 256 Z" fill="#eef4ff" opacity=".92"/>
        <rect x="89" y="218" width="22" height="30" rx="3" fill="#7a5233"/><rect x="100" y="218" width="11" height="30" rx="2" fill="#5c3c24"/>
        ${tiers.map(d => `<path d="${d}" fill="url(#${g})" stroke="url(#${g})" stroke-width="7" stroke-linejoin="round"/>`).join('')}
        ${snow.map(d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".9"/>`).join('')}
        ${garlands.map(([x0, y0, x1, y1, x2, y2]) => `<path d="M${x0} ${y0} Q${x1} ${y1} ${x2} ${y2}" fill="none" stroke="#ffd34d" stroke-width="2.2" opacity=".85"/>`).join('')}
        ${balls}${lights}
        <circle class="xt-halo" cx="100" cy="21" r="26" fill="url(#${hg})"/>
        <path class="xt-star" d="M100.0 5.0 L104.2 16.2 L116.2 16.7 L106.8 24.2 L110.0 35.8 L100.0 29.2 L90.0 35.8 L93.2 24.2 L83.8 16.7 L95.8 16.2 Z" fill="url(#${sg})" stroke="#fff6cc" stroke-width="1.2" stroke-linejoin="round"/>
      </svg></div>`;
    }
    const TREES = [{ x: 88, w: 17, d: 350 }];
    function buildFinale(s) {
      const F = s.finale || {};
      const hol = F.holidays === undefined ? 'Happy holidays' : F.holidays;
      let li = 0;
      const letters = String(hol || '').split(' ').map(w => `<span class="fh-w">${[...w].map(ch => `<span class="fh-l" style="--i:${li++}">${esc(ch)}</span>`).join('')}</span>`).join('<span class="fh-sp"> </span>');
      $('titleblock').innerHTML = '';
      $('content').innerHTML = `
        <div class="finale" id="finale">
          <div class="lines">${(F.lines || []).map((l, i) => `<div class="fline" style="--k:${i};--c:${LANES[(i * 2 + 1) % LANES.length]}">${esc(l)}</div>`).join('')}</div>
          <div class="yes" id="yes">${bouncy(F.title || 'YES WE CAN!', 'huge')}</div>
          ${hol ? `<div class="fhol" id="fhol">
            <div class="fh-word">${letters}${SPARKS.map(([x, y, sc], k) => `<svg class="fh-spark" viewBox="0 0 24 24" style="left:${x}%;top:${y}%;--s:${sc};--k:${k}">${STAR}</svg>`).join('')}</div>
            ${F.thanks ? `<p class="fh-sub">${esc(F.thanks)}</p>` : ''}
          </div>` : F.thanks ? `<div class="fthanks">${esc(F.thanks)}</div>` : ''}
          <div class="parade" id="parade"></div>
        </div>`;
      $('source').textContent = 'Tap cheer on your phone!';
      $('ticker').innerHTML = [...(F.lines || []), ...(hol ? [hol] : [])].map(l => `<span>${esc(l)}</span>`).join('');
      const nLines = (F.lines || []).length, yesAt = 700 + nLines * 900;
      (F.lines || []).forEach((_, i) => later(() => { flashLights(); pulse.spike(1); }, 600 + i * 900));
      later(() => {
        $('yes').classList.add('go');
        fireworks.start(); confetti.burst('cannons'); flashLights();
        $('deck').classList.remove('shake'); void $('deck').offsetWidth; $('deck').classList.add('shake');
      }, yesAt);
      later(() => { confetti.burst('top'); flashLights(); }, yesAt + 2200);
      if (!hol) { [4, 8, 12].forEach(k => later(() => { confetti.burst(k % 8 ? 'top' : 'cannons'); flashLights(); }, yesAt + k * 1000)); return; }
      const holAt = yesAt + 3800;
      later(() => {
        fireworks.stop();
        snow.setIntensity(3.2);
        $('baubles').innerHTML = BAUBLES.map(bauble).join('') + (F.tree === false ? '' : TREES.map(xmasTree).join(''));
        $('deck').classList.add('xmas'); $('finale').classList.add('xmas');
        flashLights();
      }, holAt);
      const landed = holAt + 400 + li * 70 + 500;
      later(() => { confetti.burst('cannons'); flashLights(); pulse.spike(1); }, landed);
      // keep it alive while people cheer: a gentle burst and a flash of the lights now and then
      [9, 17, 25].forEach(k => later(() => { confetti.burst('top'); flashLights(); }, landed + k * 1000));
    }
    function paintFinale(s) {
      const box = $('parade');
      if (!box || box.dataset.done) return;
      box.dataset.done = '1';
      const players = (s.players || []).slice(-40);
      const crew = players.length >= 12 ? players : Array.from({ length: 28 }, (_, i) => ({ a: i, n: i * 3, c: i % 6 }));
      box.innerHTML = crew.map((p, i) => `<i style="--i:${i};--c:${LANES[p.c % LANES.length]}"></i>`).join('');
    }

    // ---------- reactions ----------
    function onReact(r) { if (!r) return; FX.floatReaction(r); pulse.spike(.45); if (latest && latest.stage === 'finale') flashLights(); }

    // ---------- controls ----------
    let resetArmed = 0, clearArmed = 0, clockArmed = 0;
    const help = root.PulseHelp ? PulseHelp.mount({ T, getState: () => latest }) : null;
    function control(a) {
      if (a === 'help') { if (help) help.toggle(); return; }
      if (a === 'full') { if (help) help.fullscreen(); return; }
      if (a === 'snow') { const on = snow.toggle(); $('ctlSnow').textContent = on ? 'Snow on' : 'Snow off'; return; }
      if (a === 'sim') { const on = T.simulate(!T.simulating()); $('ctlSim').textContent = on ? '■ Stop simulation' : '▶ Simulate the room'; return; }
      if (!T.canControl) { $('status').textContent = T.controlHint || 'Only the presenter can control this screen'; return; }
      if (a === 'reveal' && latest && latest.tug) { if (!['countdown', 'go'].includes(latest.tug.phase)) T.act('tug', 'start'); return; }
      if (a === 'reveal' && latest && latest.slide && latest.slide.type === 'film') { T.act('film', 'toggle'); return; }
      if (a === 'reveal' && latest && latest.game) { const nx = PulseCore.gameNext(latest); if (nx && nx.wait) FX.toast($('toast'), 'Waiting for at least 2 players', 2400); else if (nx) T.act('game', nx.word); return; }
      if (a === 'lottery') { const nx = PulseCore.gameLottery(latest); if (nx) T.act('game', nx.word); return; }
      if (a === 'reveal') { if (!latest || latest.stage !== 'question' || latest.question.type === 'rate') return; a = latest.revealed ? 'conceal' : 'reveal'; }
      if (a === 'reset') {
        if (Date.now() - resetArmed > 3000) { resetArmed = Date.now(); $('ctlReset').textContent = 'Click again to reset'; setTimeout(() => ($('ctlReset').textContent = 'Reset'), 3000); return; }
        resetArmed = 0; $('ctlReset').textContent = 'Reset';
      }
      if (a === 'clear') {
        if (Date.now() - clearArmed > 3000) { clearArmed = Date.now(); FX.toast($('toast'), 'Press C again to clear this question', 2800); return; }
        clearArmed = 0;
      }
      if (a === 'clock') {
        const c = latest && latest.clock;
        if (!c) { FX.toast($('toast'), 'No timekeeper: give the agenda items their minutes', 2800); return; }
        if (latest.chapter < 0) { FX.toast($('toast'), 'The clock follows the main show', 2400); return; }
        if (!c.on) { T.act('clock', 'start'); FX.toast($('toast'), 'Clock started', 1800); return; }
        if (Date.now() - clockArmed > 3000) { clockArmed = Date.now(); FX.toast($('toast'), 'Press T again to restart the clock from this part', 2800); return; }
        clockArmed = 0; T.act('clock', 'restart'); FX.toast($('toast'), 'Clock restarted: on time from here', 2200);
        return;
      }
      T.act(a);
    }
    $('controls').addEventListener('click', e => { const b = e.target.closest('button'); if (b) control(b.dataset.a); });
    if (T.simulate) $('ctlSim').hidden = false;
    let idleT;
    addEventListener('mousemove', () => {
      document.body.classList.add('show-controls');
      clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.remove('show-controls'), 2600);
    });
    addEventListener('keydown', e => {
      if (e.target.isContentEditable || (e.target.closest && e.target.closest('input,textarea'))) return;
      const k = e.key.toLowerCase();
      if (k === '?' || (k === '/' && e.shiftKey)) { e.preventDefault(); return control('help'); }
      if (help && help.isOpen()) { if (k === 'escape') help.close(); return; }
      if (k === 'f' && !e.ctrlKey && !e.metaKey) return control('full');
      if (['arrowright', ' ', 'pagedown'].includes(k)) { e.preventDefault(); control('next'); }
      else if (['arrowleft', 'pageup'].includes(k)) control('prev');
      else if (k === 'h') { if (latest && latest.stage === 'roadmap') { if (skipRoad) skipRoad(); } else control('reveal'); }
      else if (k === 's') control('snow');
      else if (k === 'u') { control('unhide'); if (latest && latest.qa) T.act('qa', 'reset:'); if (latest && latest.kudos) T.act('kudos', 'reset:'); }
      else if (k === 'c') control('clear');
      else if (k === 't') control('clock');
      else if (k === 'l' && latest && latest.game) control('lottery');
    });
    addEventListener('resize', () => {
      if (!latest) return;
      if (latest.stage === 'question') layoutCloud(latest);
      if (latest.stage === 'roadmap') { timers.forEach(clearTimeout); timers = []; drawRoadmap(latest.roadmap); }
      if (latest.stage === 'slide' && latest.slide && latest.slide.type === 'chart') drawBarChart(latest.slide, false);
    });
    document.fonts && document.fonts.ready.then(() => latest && latest.stage === 'question' && layoutCloud(latest));

    T.onStatus = msg => ($('status').textContent = msg || '');
    T.subscribe(render, onReact);
    if (T.canControl && help) setTimeout(() => FX.toast($('toast'), 'Press ? for the presenter guide · F for full screen', 4200), 1800);
  }

  root.mountHost = mountHost;
})(typeof self !== 'undefined' ? self : this);
