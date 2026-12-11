// Presenter view: a second window for the presenter's laptop. It shows the speaker notes, what is on the
// big screen now and what comes next, live counts and a clock, and it drives the show: the projector follows.
// mountNotes(rootElement, transport). Opened from the presenter guide ("Open presenter view").
(function (root) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plain = s => String(s ?? '').replace(/[\[\]]/g, '');
  const KIND = { lobby: 'Join screen', recap: 'Recap', roadmap: 'Timeline', finale: 'Finale' };

  function titleOf(s) {
    if (s.stage === 'question') return s.question.title;
    if (s.stage === 'slide' && s.presenting) return 'Now presenting: ' + s.presenting.title;
    if (s.stage === 'slide') return (s.slide && (s.slide.title || s.slide.type)) || s.nav;
    if (s.stage === 'lobby') return (s.lobby && s.lobby.title) || 'Join';
    if (s.stage === 'roadmap') return (s.roadmap && s.roadmap.title) || 'The road ahead';
    if (s.stage === 'recap') return (s.recap && s.recap.title) || 'Recap';
    if (s.stage === 'finale') return (s.finale && s.finale.title) || 'Finale';
    return s.nav;
  }
  function kindOf(s) {
    if (s.stage === 'question' && s.question.type === 'rate') return `Improvement rating ${s.qn} of ${s.qtotal}`;
    if (s.stage === 'slide' && s.slide && s.slide.type === 'awards') return 'Improvement Awards';
    if (s.stage === 'slide' && s.slide && s.slide.type === 'film') return 'Film';
    if (s.stage === 'slide' && s.slide && s.slide.type === 'local') return 'Slide from this laptop';
    if (s.stage === 'slide' && s.slide && s.slide.type === 'presenting') return 'Improvement Awards · presentation';
    if (s.stage === 'question') return s.question.type === 'award' ? 'Award vote' : (s.group === 'checkin' ? 'Check-in poll' : s.group === 'ai' ? 'AI warm-up' : 'Poll') + (s.qtotal > 1 ? ` ${s.qn} of ${s.qtotal}` : '');
    if (s.stage === 'slide' && s.game) return 'Bonus game · Last one standing';
    if (s.stage === 'slide') return s.slide && s.slide.type === 'qa' ? 'Live Q&A' : s.slide && s.slide.type === 'tug' ? 'Tug of war' : s.slide && s.slide.type === 'kudos' ? 'Kudos wall' : 'Slide';
    return KIND[s.stage] || s.stage;
  }

  function mountNotes(rootEl, T) {
    document.title = 'Presenter view';
    document.body.classList.add('notes-mode');
    rootEl.innerHTML = `
      <div class="nv">
        <div class="nv-head">
          <header class="nv-top">
            <b>Presenter view</b>
            <span id="nvPos"></span>
            <span class="nv-sp"></span>
            <span id="nvStatus" class="nv-status"></span>
            <span class="nv-clock nv-tk" id="nvTk" title="Time since you opened this view (click to restart)"><small id="nvTkK">Running</small><b id="nvRun">0:00</b></span>
            <span class="nv-clock nv-sch" id="nvSch" hidden title="The meeting against the agenda"><small id="nvSchK"></small><b id="nvSchV"></b></span>
            <span class="nv-clock nv-wall"><small>Time</small><b id="nvNow"></b></span>
            <button id="nvGuide" class="nv-ghost">Guide</button>
          </header>
          <!-- the controls stay at the top while you scroll, so the phone or laptop works as a clicker -->
          <div class="nv-ctl">
            <button id="nvPrev" aria-label="Previous screen">← Back</button>
            <button id="nvReveal" class="nv-reveal" hidden></button>
            <button id="nvLot" class="nv-reveal nv-lot" hidden>Lottery final now<span class="nv-kbd"> (L)</span></button>
            <button id="nvNextBtn" class="nv-go" aria-label="Next screen"><span>Next →</span><small id="nvNext"></small></button>
          </div>
        </div>
        <div class="nv-main">
          <section class="nv-now">
            <div class="nv-k">On the big screen now · <span id="nvKind"></span></div>
            <h1 id="nvTitle"></h1>
            <div class="nv-live" id="nvLive"></div>
            <div class="nv-k nv-k2">Your notes</div>
            <div class="nv-notes" id="nvNotes"></div>
          </section>
          <aside class="nv-side">
            <div class="nv-k">Jump to</div>
            <ol class="nv-list" id="nvList"></ol>
          </aside>
        </div>
      </div>`;
    const $ = id => document.getElementById(id);
    let latest = null, start = Date.now(), listKey = '', clk = null, clockArmed = 0;
    const help = root.PulseHelp ? PulseHelp.mount({ T, getState: () => latest }) : null;
    $('nvGuide').onclick = () => help && help.toggle();
    // The timekeeper: the part on the clock and its time left, and the meeting against the agenda. Without a plan
    // (no minutes in the agenda) it is the old stopwatch since this view opened.
    $('nvTk').onclick = () => { if (latest && latest.clock) clockKey(); else { start = Date.now(); tick(); } };
    function clockKey() {
      const c = latest && latest.clock;
      if (!c) return;
      if (latest.chapter < 0) { $('nvStatus').textContent = 'The clock follows the main show'; return; }
      if (!c.on) { act('clock', 'start'); return; }
      if (Date.now() - clockArmed > 3000) { clockArmed = Date.now(); $('nvStatus').textContent = 'Press again to restart the clock from this part (on time from here)'; setTimeout(() => { if (Date.now() - clockArmed >= 2900) $('nvStatus').textContent = ''; }, 3000); return; }
      clockArmed = 0; act('clock', 'restart'); $('nvStatus').textContent = 'Clock restarted';
    }

    function act(a, arg) {
      if (!T.canControl) { $('nvStatus').textContent = T.controlHint || 'Enter the presenter key to control the show'; return; }
      if (a === 'reveal' && latest && latest.tug) { if (!['countdown', 'go'].includes(latest.tug.phase)) T.act('tug', 'start'); return; }
      if (a === 'reveal' && latest && latest.slide && latest.slide.type === 'film') { T.act('film', 'toggle'); return; }
      if (a === 'reveal' && latest && latest.game) { const nx = PulseCore.gameNext(latest); if (nx && nx.wait) $('nvStatus').textContent = 'Waiting for at least 2 players'; else if (nx) T.act('game', nx.word); return; }
      if (a === 'lottery') { const nx = PulseCore.gameLottery(latest); if (nx) T.act('game', nx.word); return; }
      if (a === 'reveal') a = latest && latest.revealed ? 'conceal' : 'reveal';
      T.act(a, arg);
    }
    $('nvPrev').onclick = () => act('prev');
    $('nvNextBtn').onclick = () => act('next');
    $('nvReveal').onclick = () => act('reveal');
    $('nvLot').onclick = () => act('lottery');
    $('nvList').onclick = e => { const li = e.target.closest('li[data-i]'); if (li) act('goto', Number(li.dataset.i)); };

    const two = n => String(n).padStart(2, '0');
    const mmss = ms => { const t = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(t / 60)}:${two(t % 60)}`; };
    function tickClock() {
      const tk = $('nvTk'), sch = $('nvSch'), cv = latest && latest.clock;
      if (!cv) {
        // no plan: a stopwatch since this view opened
        tk.className = 'nv-clock nv-tk'; tk.title = 'Time since you opened this view (click to restart)'; tk.hidden = false; sch.hidden = true;
        $('nvTkK').textContent = 'Running'; $('nvRun').textContent = mmss(Date.now() - start);
        return;
      }
      // after the meeting (bonus game, backup slides) the clock shows the time left of the planned hour
      const checkin = latest.part === 'checkin', bonus = !!latest.part && !checkin;
      tk.hidden = checkin;
      if (!cv.on) {
        tk.className = 'nv-clock nv-tk idle'; tk.title = 'The clock starts by itself when you leave the first screen. Click (or T) to start it now.';
        $('nvTkK').textContent = 'Clock'; $('nvRun').textContent = 'Start (T)'; sch.hidden = true;
        return;
      }
      const info = PulseCore.clockInfo(cv, Date.now() - (clk ? clk.skew : 0));
      const left = bonus ? info.hourLeft : info.left, over = left < 0, warn = !over && left < 120000;
      tk.className = 'nv-clock nv-tk' + (over ? ' over' : warn ? ' warn' : '');
      tk.title = `${bonus ? 'Time left of the planned meeting' : `Time left for ${info.name} (${cv.mins[info.k]} min planned)`}. Press twice (or T twice) to restart the clock from the part on screen.`;
      $('nvTkK').textContent = bonus ? 'Planned time' : info.name;
      $('nvRun').textContent = over ? `+${mmss(-left)} over` : `${mmss(left)} left`;
      sch.hidden = checkin;
      const dm = Math.floor(Math.abs(info.delay) / 60000);
      $('nvSchK').innerHTML = `Meeting ${mmss(info.elapsed)}<span class="nv-of"> of ${cv.total} min</span>`;
      $('nvSchV').textContent = bonus ? (info.hourLeft < 0 ? `${Math.floor(-info.hourLeft / 60000)} min over` : latest.part === 'bonus' ? 'Bonus time' : 'Extra time') : dm < 1 ? 'On time' : `${dm} min ${info.delay > 0 ? 'behind' : 'ahead'}`;
      sch.className = 'nv-clock nv-sch' + (!bonus && dm >= 1 ? (info.delay > 0 ? ' behind' : ' ahead') : '');
    }
    function tick() {
      tickClock();
      const d = new Date();
      $('nvNow').textContent = `${two(d.getHours())}:${two(d.getMinutes())}`;
      if (latest && latest.stage === 'question' && !latest.revealed && latest.timerTotal) liveInfo(latest);
    }
    setInterval(tick, 1000); tick();

    let timerBase = 0, timerAt = 0;
    // the elimination game: where it stands, the answer of the round on screen (only here), and the winner's check code
    const GK = { quiz: 'Quiz', flip: 'Coin flip', tap: 'Tap sprint', clock: 'Stop the clock' };
    function gameInfo(s, parts) {
      const g = s.game, step = T.config ? PulseCore.steps(T.config)[s.index] : null;
      const round = step && step.slide && g.r >= 0 ? PulseCore.gameRounds(step.slide)[g.r] : null;
      const phase = { ready: 'Not open yet', lobby: 'Lobby open', play: 'Round running', result: 'Round result', final: 'Lottery spinning', done: 'Winner shown' }[g.phase] || g.phase;
      parts.push(`<span><b>${esc(phase)}</b></span>`);
      if (g.phase === 'ready') parts.push(`<span><b>${s.connected || 0}</b> phones connected</span>`);
      if (g.phase === 'lobby') parts.push(`<span><b>${g.joined || 0}</b> players joined</span>`);
      if (g.r >= 0 && g.phase !== 'lobby') parts.push(`<span>Round <b>${g.r + 1}</b> of ${g.roundsTotal}: ${esc(GK[g.kind] || '')}</span>`, `<span><b>${g.aliveN}</b> of ${g.roster} still standing</span>`);
      if (g.phase === 'play') parts.push(`<span><b>${g.answered || 0}</b> answered</span>`);
      if (round && round.kind === 'quiz' && g.phase !== 'lobby') parts.push(`<span>Answer: <b>${'ABCDEF'[round.answer] || '?'}: ${esc(plain((round.options || [])[round.answer] || ''))}</b></span>`);
      if (round && round.source && g.phase !== 'lobby') parts.push(`<span class="nv-q">Source: ${esc(round.source)}</span>`);
      if (g.phase === 'result' && g.res) parts.push(`<span>This round: <b>${g.res.out}</b> out${g.res.saved ? ' (everyone saved)' : ''}</span>`);
      if (g.phase === 'result' && g.aliveN > 1) parts.push(g.r + 1 < g.roundsTotal ? '<span>Short on time? <b>L</b> goes straight to the lottery</span>' : '<span>Last round done: <b>H</b> starts the lottery</span>');
      if (g.wp && (g.phase === 'final' || g.phase === 'done')) parts.push(`<span>Winner: <b>${esc(PulseCore.playerName(g.wp))}</b></span>`, `<span class="nv-code">Check code on the winner's phone: <b>${esc(g.code || '…')}</b></span>`);
    }
    function liveInfo(s) {
      const parts = [];
      if (s.stage === 'question' && s.rate) {
        const word = s.rate.pick ? 'vote' : 'rating';
        parts.push(`<span><b>${s.rate.n}</b> ${word}${s.rate.n === 1 ? '' : 's'}</span>`, '<span>Results are live on the big screen</span>');
      } else if (s.stage === 'question') {
        const n = s.stats.n;
        parts.push(`<span><b>${n}</b> vote${n === 1 ? '' : 's'}</span>`);
        if (!s.revealed && s.timerTotal) { const left = Math.max(0, Math.ceil((timerBase - (Date.now() - timerAt)) / 1000)); parts.push(`<span><b>${left}</b> s left</span>`); }
        parts.push(`<span>${s.revealed ? 'Results shown' : 'Results hidden'}</span>`);
        const q = s.question || {};
        if (q.type === 'nextword') {
          const top = Object.entries(s.words || {}).sort((a, b) => b[1] - a[1])[0], m = (q.model || [])[0];
          if (top) parts.push(`<span>Room: <b>${esc(top[0])}</b></span>`);
          if (m) parts.push(`<span>Model: <b>${esc(m.word)}</b></span>`);
        } else if (q.type === 'spot') {
          const made = (q.options || []).find(o => o.correct);
          if (s.revealed && s.stats.n && made) parts.push(`<span>Spotted it: <b>${Math.round(100 * (s.counts[made.id] || 0) / s.stats.n)}%</b></span>`);
        } else if (s.cats) {
          // the category awards: who leads which award (as on the big screen), and who won it once revealed
          if (s.stats.n) s.cats.winners.forEach(w => parts.push(`<span>${esc(w.award)}${s.revealed ? '' : ' (leading)'}: <b>${esc(plain((q.options.find(o => o.id === w.option) || {}).label || ''))}</b>${w.tie ? ' · tie, chance decided' : ''}</span>`));
        } else if (s.revealed && s.stats.n) parts.push(`<span>Top: <b>${esc(plain(s.stats.top))}</b> (${s.stats.topPct}%)</span>`);
      } else if (s.stage === 'lobby') parts.push(`<span><b>${s.connected || 0}</b> phones connected</span>`);
      else if (s.game) gameInfo(s, parts);
      else if (s.tug) parts.push(`<span>Phase: <b>${esc(s.tug.phase || 'ready')}</b></span>`, `<span>Players <b>${s.tug.players[0]}</b> vs <b>${s.tug.players[1]}</b></span>`, `<span>Pulls <b>${s.tug.taps[0]}</b> vs <b>${s.tug.taps[1]}</b></span>`);
      else if (s.kudos) parts.push(`<span><b>${s.kudos.length}</b> kudos</span>`, ...s.kudos.slice(0, 3).map(k => `<span class="nv-q">For ${esc(k.to)} · ${esc(k.text)}</span>`));
      else if (s.qa) parts.push(`<span><b>${s.qa.length}</b> question${s.qa.length === 1 ? '' : 's'}</span>`, ...s.qa.slice(0, 3).map(x => `<span class="nv-q">▲ ${x.votes} · ${esc(x.text)}</span>`));
      else if (s.slide && s.slide.type === 'local') {
        parts.push('<span id="nvLocal">Checking this device…</span>');
        const id = s.slide.local || 'slide';
        if (root.PulseLocal) PulseLocal.get(id).then(v => { const el = $('nvLocal'); if (el) el.innerHTML = v ? `Loaded on this device: <b>${esc(v.name)}</b>` : 'Not loaded on this device. Load it on the presenter screen of the laptop: choose the file or drag it in.'; });
      }
      else if (s.slide && s.slide.type === 'shoutouts' && (s.slide.people || []).length) {
        const people = s.slide.people, base = s.slide.local || 'welcome-' + s.index;
        parts.push('<span id="nvPhotos">Checking this device…</span>');
        const key = (p, k, kind) => `${base}:${kind}:${p.photo || k}`;
        if (root.PulseLocal) Promise.all(people.flatMap((p, k) => [PulseLocal.get(key(p, k, 'photo')), PulseLocal.get(key(p, k, 'text'))])).then(vals => {
          const el = $('nvPhotos'); if (!el) return;
          const photos = vals.filter((v, i) => i % 2 === 0 && v).length, names = vals.filter((v, i) => i % 2 === 1 && v && v.value && v.value.name).length;
          el.innerHTML = `On this device: <b>${names} of ${people.length}</b> names, <b>${photos} of ${people.length}</b> photos` + (names < people.length || photos < people.length ? '. On the presenter screen: click a name, title or team to type it; hover a card for a photo or drag photos onto the cards. It all stays on this laptop.' : '');
        });
      }
      else if (s.slide && s.slide.type === 'nominees' && (s.nominees || []).some(o => PulseCore.presentersOf(o).length)) {
        const keys = s.nominees.flatMap(o => PulseCore.presentersOf(o).map(p => PulseCore.faceKey(o, p)));
        parts.push('<span id="nvFaces">Checking this device…</span>');
        if (root.PulseLocal) Promise.all(keys.map(k => PulseLocal.get(k))).then(vals => {
          const el = $('nvFaces'); if (!el) return;
          const n = vals.filter(Boolean).length;
          el.innerHTML = `Presenters' photos on this device: <b>${n} of ${keys.length}</b>` + (n < keys.length ? '. On the presenter screen: hover a card and click the camera on a circle, or drag a photo onto it. It stays on this laptop.' : '');
        });
      }
      else if (s.slide && s.slide.type === 'film') parts.push('<span>Plays with sound as soon as this screen opens</span>', '<span>Skip or replay: <b>H</b> or the button above</span>');
      else if (s.awards) s.awards.list.forEach(x => parts.push(`<span><b>${esc(plain(x.title))}</b>: ${x.awards.map(w => esc(w.award)).join(', ') || 'no ratings yet'}</span>`));
      else if (s.participants != null) parts.push(`<span><b>${s.participants}</b> people have voted so far</span>`);
      $('nvLive').innerHTML = parts.join('');
    }

    function render(s) {
      latest = s;
      clk = s.clock ? { skew: Date.now() - (s.clock.now || Date.now()) } : null;
      tickClock();
      if (s.stage === 'question') { timerBase = s.timeLeft || 0; timerAt = Date.now(); }
      $('nvPos').textContent = `Screen ${s.stepNo || s.index + 1} of ${s.stepTotal || s.stepCount}${s.extra ? ' · ' + (s.partLabel || 'February check-in') : ''}`;
      $('nvKind').textContent = kindOf(s);
      $('nvTitle').textContent = plain(titleOf(s));
      $('nvNotes').innerHTML = s.notes ? esc(s.notes).replace(/\[([^\]]*)\]/g, '<span class="ph">[$1]</span>').replace(/\n/g, '<br>') : '<span class="nv-empty">No notes for this screen. Add them as "notes" in the running order.</span>';
      $('nvNext').textContent = s.next ? 'then: ' + s.next : 'End of this part of the show';
      const isFilm = !!(s.slide && s.slide.type === 'film');
      $('nvReveal').hidden = (s.stage !== 'question' && !s.tug && !isFilm && !s.game) || !!(s.question && s.question.type === 'rate');
      $('nvLot').hidden = !PulseCore.gameLottery(s) || !(s.game.r + 1 < s.game.roundsTotal);
      $('nvReveal').innerHTML = (isFilm ? 'Skip or replay the film' : s.game ? esc((PulseCore.gameNext(s) || {}).label || '') : s.tug ? (s.tug.phase === 'done' ? 'Rematch' : 'Start the tug of war') : s.revealed ? 'Hide results' : s.cats ? 'Reveal the awards' : s.question && s.question.type === 'award' ? 'Reveal the winner' : 'Reveal results') + '<span class="nv-kbd"> (H)</span>';
      liveInfo(s);
      // the running order, built once from the content
      const steps = T.config ? PulseCore.steps(T.config) : null;
      if (steps) {
        const key = steps.length + ':' + s.index;
        if (key !== listKey) {
          listKey = key;
          // every part after the meeting (bonus game, check-in) counts from 1 again, like the screen number
          $('nvList').innerHTML = steps.map((st, i) => `${st.part && (i === 0 || steps[i - 1].part !== st.part) ? `<li class="nv-part" aria-hidden="true">${esc(PulseCore.partLabel(T.config, st.part))}</li>` : ''}<li data-i="${i}" class="${i === s.index ? 'on' : ''} ${st.extra ? 'extra' : ''}" tabindex="0">${PulseCore.partPos(T.config, i).no}. ${esc(PulseCore.navLabel(T.config, st))}</li>`).join('');
          // scroll only the list itself, never the page, so the controls and notes stay where they are
          const L = $('nvList'), on = L.querySelector('.on');
          if (on && L.scrollHeight > L.clientHeight + 2) L.scrollTop = Math.max(0, on.offsetTop - L.clientHeight / 2);
        }
      }
    }
    if (!T.config && T.loadConfig) T.loadConfig().then(() => latest && render(latest));

    addEventListener('keydown', e => {
      if (e.target.closest && e.target.closest('input,textarea')) return;
      const k = e.key.toLowerCase();
      if (k === '?' || (k === '/' && e.shiftKey)) { e.preventDefault(); return help && help.toggle(); }
      if (help && help.isOpen()) { if (k === 'escape') help.close(); return; }
      if (['arrowright', ' ', 'pagedown'].includes(k)) { e.preventDefault(); act('next'); }
      else if (['arrowleft', 'pageup'].includes(k)) act('prev');
      else if (k === 'h' && latest && (latest.stage === 'question' || latest.tug || latest.game || (latest.slide && latest.slide.type === 'film'))) act('reveal');
      else if (k === 'l' && latest && latest.game) act('lottery');
      else if (k === 't') clockKey();
      else if (k === 'enter' && e.target.closest && e.target.closest('li[data-i]')) act('goto', Number(e.target.closest('li[data-i]').dataset.i));
    });
    // a slide loaded from this laptop (in the presenter screen) shows up here straight away
    if (root.PulseLocal) PulseLocal.onChange(() => { if (latest && latest.slide && ['local', 'shoutouts'].includes(latest.slide.type)) liveInfo(latest); });
    T.onStatus = msg => ($('nvStatus').textContent = msg || '');
    T.subscribe(render, null);
  }

  root.mountNotes = mountNotes;
})(typeof self !== 'undefined' ? self : this);
