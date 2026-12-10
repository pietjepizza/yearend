// Participant (phone) view. mountJoin(rootElement, transport).
(function (root) {
  const LANES = ['#5fb8ff', '#3b6fff', '#8fd3ff', '#8f7bff', '#2fc6e0', '#a9b8ff'];
  const moodOf = (o, i) => (typeof o.score === 'number' ? Math.max(3, o.score) : [5, 4, 5, 4, 5, 4][i % 6]);

  const SHELL = `
  <div class="app">
    <div class="app-backdrop" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="app-bar"><canvas class="bar-snow" id="barSnow" aria-hidden="true"></canvas><span class="me" id="me"></span><span class="step" id="step"></span></div>
    <div class="tbar" id="tbar" hidden><i id="tfill"></i></div>
    <main class="app-main">
      <section id="lobby" class="done" hidden>
        <div class="hero" id="heroLobby"></div>
        <h2>You're in!</h2>
        <p>Your secret player name is <b id="myName"></b>. Look for it on the big screen!</p>
        <div class="react">
          <div class="react-h">Warm up the room</div>
          <div class="react-s">Tap a reaction as often as you like</div>
          <div class="react-row"></div>
        </div>
      </section>

      <section id="pick" hidden>
        <div class="q-head st" style="--i:0"><span class="q-k" id="qk"></span><span class="anon" title="Nobody sees who answered what"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>Anonymous</span></div>
        <h1 class="q-t st" style="--i:1" id="qt"></h1>
        <p class="q-sent st" style="--i:1" id="qsent" hidden></p>
        <p class="q-ctx st" style="--i:1" id="qctx" hidden></p>
        <div class="opts" id="opts" role="radiogroup"></div>
        <div class="rate" id="rateBox" hidden></div>
        <div class="field st" id="wordField">
          <label for="word" id="wordLabel">One word (optional)</label>
          <input id="word" maxlength="24" autocomplete="off" autocapitalize="off" enterkeyhint="done" placeholder="It floats onto the big screen">
        </div>
        <p class="err" id="err" hidden></p>
        <!-- right under the answers; on a short screen it sticks to the bottom, so it is always in view -->
        <div class="cta-wrap" id="ctaWrap" hidden><button class="cta" id="send" disabled>Lock it in!</button></div>
      </section>

      <section id="done" class="done" hidden>
        <div class="hero" id="heroDone"></div>
        <h2>Locked in!</h2>
        <p id="doneText">Watch your answer race across the big screen. The next question pops up here by itself.</p>
        <div class="chosen" id="chosen"></div>
        <button class="link" id="change">Change my answer</button>
        <div class="react">
          <div class="react-h" id="cheerH">Cheer the race on</div>
          <div class="react-s">Tap as often as you like</div>
          <div class="react-row"></div>
        </div>
        <div class="waiting-note"><i></i>Waiting for the next question</div>
      </section>

      <section id="wrap" class="done" hidden>
        <div class="hero" id="heroWrap"></div>
        <h2 id="wrapTitle">Look up!</h2>
        <p id="wrapText">The results and the road ahead are on the big screen now. Thanks for playing!</p>
        <div class="react">
          <div class="react-h">Give the team some love</div>
          <div class="react-s">Tap as often as you like</div>
          <div class="react-row"></div>
        </div>
      </section>

      <section id="ask" hidden>
        <div class="anon st" style="--i:0"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>Anonymous: nobody sees who asked what</div>
        <div><span class="q-k st" style="--i:0">Q&amp;A</span></div>
        <h1 class="q-t st" style="--i:1">Ask anything</h1>
        <p class="q-ctx st" style="--i:1">Your question appears on the big screen without your name. Vote for the questions you want answered.</p>
        <div class="ask-box st" style="--i:2">
          <label for="askText" class="sr">Your question</label>
          <textarea id="askText" maxlength="140" rows="3" placeholder="Type your question…"></textarea>
          <div class="ask-row"><span id="askLeft">140 characters</span><button class="ask-send" id="askSend" disabled>Send question</button></div>
        </div>
        <p class="err" id="askErr" hidden></p>
        <div class="qa-h st" style="--i:3"><span>Questions so far</span><span id="qaCount"></span></div>
        <div class="qa-list" id="qaList"></div>
      </section>

      <section id="tug" class="tg" hidden>
        <span class="tg-team" id="tgTeam"></span>
        <h2 class="tg-phase" id="tgPhase">Get ready…</h2>
        <p class="tg-sub" id="tgSub"></p>
        <button class="tg-btn" id="tgBtn" disabled aria-label="Pull: tap as fast as you can">TAP!</button>
        <p class="tg-count"><b id="tgN">0</b>pulls from you</p>
      </section>

      <section id="game" class="gm done" hidden>
        <div class="gm-k"><span id="gmK">Last one standing</span><span class="gm-st" id="gmSt"></span></div>
        <div class="gm-v" id="gmV"></div>
        <div class="react gm-react" id="gmReact" hidden>
          <div class="react-h">Cheer the others on</div>
          <div class="react-s">Tap as often as you like</div>
          <div class="react-row"></div>
        </div>
      </section>

      <section id="kudos" hidden>
        <div class="anon st" style="--i:0"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>Sent anonymously</div>
        <div><span class="q-k st" style="--i:0">Kudos wall</span></div>
        <h1 class="q-t st" style="--i:1">Send a kudos</h1>
        <p class="q-ctx st" style="--i:1">Thank a colleague or a whole team. Your card appears on the big screen.</p>
        <div class="kd-form st" style="--i:2">
          <div class="kd-kinds" id="kdKinds" role="radiogroup" aria-label="Kind of kudos"></div>
          <label for="kdTo">For</label>
          <input id="kdTo" maxlength="40" placeholder="A name or a team" autocomplete="off">
          <label for="kdText">Your message</label>
          <textarea id="kdText" maxlength="140" rows="3" placeholder="What do you want to thank them for?"></textarea>
          <button class="kd-sendbtn" id="kdSend" disabled>Send kudos</button>
          <p class="err" id="kdErr" hidden></p>
        </div>
        <div class="kd-mine" id="kdMine"></div>
      </section>

      <section id="cheer" class="done" hidden>
        <h2 class="yes-p">YES WE CAN!</h2>
        <p class="cheer-hol" id="cheerHol">Happy holidays</p>
        <p>Make some noise for the team!</p>
        <button class="cheer-btn" id="cheerBtn"><span>🙌</span>CHEER!</button>
        <p class="cheer-n"><b id="cheerN">0</b> cheers from you</p>
        <div class="react">
          <div class="react-row"></div>
        </div>
      </section>
    </main>
  </div>
  <canvas id="confetti" aria-hidden="true"></canvas>`;

  function mountJoin(rootEl, T) {
    rootEl.innerHTML = SHELL;
    const $ = id => document.getElementById(id);
    new FX.Snow($('barSnow'), { rgb: '255,255,255', intensity: 3 });
    const confetti = new FX.Confetti($('confetti'));
    const me = T.me || { a: 0, n: 0, c: 1 };
    const myColor = LANES[me.c % LANES.length];
    const myName = PulseCore.playerName(me);
    const myInitials = myName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();
    $('me').innerHTML = `${orbText(myColor, myInitials)}<span></span>`;
    $('me').lastChild.textContent = myName;
    $('myName').textContent = myName;
    for (const id of ['heroLobby', 'heroDone', 'heroWrap']) $(id).innerHTML = orbText(myColor, myInitials);

    let s = null, current = null, choice = null, editing = false, reactionsBuilt = false, shown = null, cheers = 0;

    function show(which) {
      for (const k of ['lobby', 'pick', 'done', 'wrap', 'cheer', 'ask', 'tug', 'kudos', 'game']) $(k).hidden = k !== which;
      $('ctaWrap').hidden = which !== 'pick';
      if (which !== shown) {
        shown = which;
        const sec = $(which);
        sec.classList.remove('in'); void sec.offsetWidth; sec.classList.add('in');
        scrollTo(0, 0);
        if (which === 'cheer') { confetti.burst('cannons'); setTimeout(() => confetti.burst('top'), 1200); }
      }
    }

    function buildReactions(list) {
      if (reactionsBuilt || !list) return;
      reactionsBuilt = true;
      for (const row of document.querySelectorAll('.react-row')) {
        list.forEach((r, i) => {
          const b = document.createElement('button');
          b.textContent = r; b.setAttribute('aria-label', 'React ' + r); b.style.setProperty('--k', i);
          b.onclick = () => react(r, b);
          row.appendChild(b);
        });
      }
    }
    let lastReact = 0;
    function react(r, btn) {
      const now = Date.now();
      if (now - lastReact < 260) return false;
      lastReact = now;
      btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit');
      const rect = btn.getBoundingClientRect(), f = document.createElement('div');
      f.className = 'mini-float'; f.textContent = r;
      f.style.left = rect.left + rect.width / 2 - 15 + 'px'; f.style.top = rect.top - 10 + 'px';
      document.body.appendChild(f); setTimeout(() => f.remove(), 900);
      if (navigator.vibrate) navigator.vibrate(8);
      T.react(r);
      return true;
    }
    $('cheerBtn').onclick = () => {
      const list = (s && s.reactions) || ['👏'];
      if (!react(list[cheers % list.length], $('cheerBtn'))) return;
      cheers++; $('cheerN').textContent = cheers;
      if (cheers % 5 === 0) { const b = $('cheerBtn').getBoundingClientRect(); confetti.burst('point', { x: b.left + b.width / 2, y: b.top }); }
    };

    // countdown bar
    let deadline = 0, total = 0, tOn = false;
    function timer(left, tot) {
      if (left > 0) {
        deadline = performance.now() + left; total = tot || left; $('tbar').hidden = false;
        if (!tOn) { tOn = true; requestAnimationFrame(tick); }
      } else { tOn = false; $('tbar').hidden = true; }
    }
    function tick() {
      if (!tOn) return;
      const rem = Math.max(0, deadline - performance.now());
      $('tfill').style.transform = `scaleX(${(rem / total).toFixed(4)})`;
      $('tbar').classList.toggle('hurry', rem < 5500);
      if (rem <= 0) { tOn = false; $('tbar').hidden = true; return; }
      requestAnimationFrame(tick);
    }

    function render() {
      buildReactions(s.reactions);
      const steps = s.total;
      if (!s.game) { timer(s.stage === 'question' && !s.revealed ? s.timeLeft : 0, s.timerTotal); if (gm.key) { gm.key = ''; gmStopTick(); document.body.classList.remove('gm-winner'); } }
      if (s.stage === 'lobby') { $('step').textContent = 'Lobby'; return show('lobby'); }
      if (s.stage === 'finale') {
        const hol = s.finale && s.finale.holidays !== undefined ? s.finale.holidays : 'Happy holidays';
        $('cheerHol').textContent = hol || ''; $('cheerHol').hidden = !hol;
        $('step').textContent = 'Finale'; return show('cheer');
      }
      if (s.stage === 'slide' && s.slide && s.slide.type === 'qa') { $('step').textContent = 'Q&A'; renderAsk(); return show('ask'); }
      if (s.stage === 'slide' && s.slide && s.slide.type === 'tug' && T.tugTap) { $('step').textContent = 'Tug of war'; renderTug(); return show('tug'); }
      if (s.stage === 'slide' && s.game && T.gameAnswer) { $('step').textContent = 'Bonus game'; renderGame(); return show('game'); }
      if (s.stage === 'slide' && s.slide && s.slide.type === 'kudos' && T.sendKudos) { $('step').textContent = 'Kudos'; renderKudos(); return show('kudos'); }
      if (s.stage !== 'question') {
        const sl = s.stage === 'slide' ? s.slide || {} : null;
        $('step').textContent = sl ? `${s.stepNo || s.index + 1} / ${s.stepTotal || s.stepCount}` : 'Done!';
        $('wrapTitle').textContent = sl && sl.type === 'presenting' ? 'Listen in' : sl && sl.type === 'film' ? 'Watch the big screen' : 'Look up!';
        $('wrapText').textContent = sl && sl.type === 'presenting' ? 'After this talk you rate the improvement right here, on five criteria. Anonymous, of course.'
          : sl && sl.type === 'awards' ? 'The Improvement Awards are on the big screen. Give the presenters a big applause!'
          : sl && sl.type === 'film' ? 'A short film is playing on the big screen. Enjoy!'
          : sl ? `On screen now: ${String(sl.title || s.nav || '').replace(/[\[\]]/g, '')}. The next poll pops up here by itself.` : 'The results and the road ahead are on the big screen now. Thanks for playing!';
        if (shown === 'wrap' && sl && $('wrap').dataset.k !== String(s.index)) { shown = null; }
        $('wrap').dataset.k = s.index;
        return show('wrap');
      }

      const q = s.question, award = q.type === 'award', cat = PulseCore.isCatAward(q);
      if (cat && s.revealed) return renderCatResult(q);
      if (award && s.revealed) {
        // the winner is out: show it on the phone too
        const best = Math.max(0, ...Object.values(s.counts || {}));
        const names = best ? q.options.filter(o => (s.counts[o.id] || 0) === best).map(o => String(o.label).replace(/[\[\]]/g, '')) : [];
        $('step').textContent = 'Award';
        $('wrapTitle').textContent = !names.length ? 'Look up!' : names.length > 1 ? "It's a tie!" : 'We have a winner!';
        $('wrapText').textContent = names.length ? `The Improvement Award goes to ${names.join(' and ')}. Give them a cheer!` : 'The winner is on the big screen now. Give them a cheer!';
        if ($('wrap').dataset.k !== 'aw' + s.index) { $('wrap').dataset.k = 'aw' + s.index; shown = null; }
        return show('wrap');
      }
      const checkin = s.group === 'checkin';
      const ai = s.group === 'ai', imp = q.type === 'rate';
      const one = s.qtotal < 2;   // a group with a single question: no "1 of 1"
      $('step').textContent = award ? 'Award' : imp ? `Vote ${s.qn} of ${s.qtotal}` : checkin ? (one ? 'Check-in' : `Check-in ${s.qn} of ${s.qtotal}`) : ai ? (one ? 'AI warm-up' : `AI ${s.qn} of ${s.qtotal}`) : one ? 'Poll' : `Q${s.qn} of ${s.qtotal}`;
      $('qk').textContent = cat ? 'Improvement Awards' : award ? 'Improvement Award' : imp ? `Improvement ${s.qn} of ${s.qtotal}` : checkin ? 'February check-in' : ai ? (one ? 'AI warm-up' : `AI warm-up ${s.qn} of ${s.qtotal}`) : one ? 'Question' : `Question ${s.qn}`;
      // Improvement Awards: rate the improvement 1-5 on every criterion
      if (q.type === 'rate' && !PulseCore.isPick(q)) return renderRate(q);   // one-tap mode uses the normal poll screen
      if (cat) return renderCats(q);
      $('pick').classList.remove('rating', 'cats'); $('rateBox').hidden = true; $('send').textContent = 'Lock it in!';
      $('cheerH').textContent = 'Cheer the race on';
      $('doneText').textContent = q.type === 'rate' ? 'Thanks for voting! Watch the results build up on the big screen.' : q.type === 'nextword' ? "Watch the room's words appear on the big screen. The next question pops up here by itself." : 'Watch your answer race across the big screen. The next question pops up here by itself.';
      // "guess the next word": no options to pick, the word itself is the answer
      const nw = q.type === 'nextword';
      $('pick').classList.toggle('nw', nw);
      $('opts').hidden = nw;
      $('wordField').hidden = !nw && !!q.noWord;
      $('qt').textContent = q.title;
      const ctx = q.type === 'rate' ? (q.prompt || 'What stands out most?') : q.context;
      $('qctx').hidden = !ctx; $('qctx').textContent = ctx || '';
      $('qsent').hidden = !nw;
      if (nw) { const [a, b = ''] = String(q.sentence || '').split(/_{2,}/); $('qsent').innerHTML = ''; $('qsent').append(a); const bl = document.createElement('span'); bl.className = 'blank'; bl.textContent = $('word').value.trim() || '…'; $('qsent').append(bl, b); }
      $('wordLabel').textContent = q.wordPrompt || (nw ? 'Your next word' : 'One word (optional)');
      $('word').placeholder = nw ? 'One word' : 'It floats onto the big screen';
      if (nw) choice = (q.options[0] || {}).id || 'w';
      $('wordField').style.setProperty('--i', q.options.length + 2);
      if ($('opts').dataset.q !== String(s.index)) {
        $('opts').dataset.q = s.index;
        $('opts').innerHTML = '';
        q.options.forEach((o, i) => {
          const b = document.createElement('button');
          b.className = 'opt st'; b.style.setProperty('--i', i + 2); b.style.setProperty('--c', LANES[i % LANES.length]); b.dataset.id = o.id;
          b.setAttribute('role', 'radio');
          b.innerHTML = `${o.icon ? orbIcon(LANES[i % LANES.length], o.icon) : orbText(LANES[i % LANES.length], String(i + 1))}<span class="l"></span><span class="radio"></span>`;
          b.querySelector('.l').textContent = String(o.label).replace(/[\[\]]/g, '');
          if (String(o.label).length > 60) b.classList.add('long');
          if (o.team || o.idea || o.hint) { const sm = document.createElement('small'); sm.textContent = String(o.team || o.idea || o.hint).replace(/[\[\]]/g, ''); b.querySelector('.l').appendChild(sm); }
          b.onclick = () => {
            choice = o.id; markChoice();
            $('send').disabled = false; $('err').hidden = true;
            if (navigator.vibrate) navigator.vibrate(10);
            showSend();
          };
          $('opts').appendChild(b);
        });
      }
      markChoice();
      $('send').disabled = nw ? !$('word').value.trim() : !choice;

      if (s.mine && !editing) {
        const i = q.options.findIndex(x => x.id === s.mine.option), o = q.options[i];
        $('chosen').innerHTML = o ? `${o.icon ? orbIcon(LANES[i % LANES.length], o.icon) : orbText(LANES[i % LANES.length], String(i + 1))}<span></span>` : '';
        if (o) $('chosen').lastChild.textContent = nw ? `“${s.mine.word}”` : String(o.label).replace(/[\[\]]/g, '') + (s.mine.word ? ` · “${s.mine.word}”` : '');
        show('done');
      } else show('pick');
    }
    // ---------- Improvement Awards: rate on five criteria ----------
    let ratings = {}, rateKey = '';
    const criteriaOf = q => q.criteria || (T.config && T.config.criteria) || PulseCore.DEFAULT_CRITERIA;
    function renderRate(q) {
      const crit = criteriaOf(q);
      $('step').textContent = `Rate ${s.qn} of ${s.qtotal}`;
      $('qk').textContent = `Improvement ${s.qn} of ${s.qtotal}`;
      $('qt').textContent = String(q.title || '').replace(/[\[\]]/g, '');
      const who = [q.presenter, q.team].filter(Boolean).join(' · ').replace(/[\[\]]/g, '');
      $('qctx').hidden = !who; $('qctx').textContent = who;
      $('qsent').hidden = true; $('opts').hidden = true; $('wordField').hidden = true;
      $('pick').classList.remove('cats'); $('pick').classList.add('rating'); $('rateBox').hidden = false;
      if (rateKey !== String(s.index)) {
        rateKey = String(s.index); catKey = '';
        ratings = s.mine && s.mine.ratings ? { ...s.mine.ratings } : {};
        $('rateBox').innerHTML = `<div class="rt-scale"><span>1 = a little</span><span>5 = a lot</span></div>` + crit.map((c, i) => `
          <div class="rt-row st" style="--i:${i + 2};--c:${LANES[i % LANES.length]}" data-c="${c.id}">
            <div class="rt-l">${icon(c.icon || 'help:target')}<span></span></div>
            <div class="rt-btns" role="radiogroup">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-v="${v}" role="radio" aria-label="${v}">${v}</button>`).join('')}</div>
          </div>`).join('');
        crit.forEach((c, i) => { $('rateBox').querySelectorAll('.rt-l span')[i].textContent = c.label; });
        $('rateBox').querySelectorAll('.rt-row').forEach(row => row.addEventListener('click', e => {
          const b = e.target.closest('button[data-v]');
          if (!b) return;
          ratings[row.dataset.c] = Number(b.dataset.v);
          paintRate(crit);
          if (navigator.vibrate) navigator.vibrate(8);
        }));
      }
      paintRate(crit);
      $('doneText').textContent = 'Thanks for rating! Watch the results build up on the big screen.';
      $('cheerH').textContent = 'Cheer the race on';
      if (s.mine && s.mine.ratings && !editing) {
        $('chosen').innerHTML = `<div class="rt-mine">${crit.map(c => `<span><b>${s.mine.ratings[c.id] || '–'}</b></span>`).join('')}</div>`;
        $('chosen').querySelectorAll('.rt-mine span').forEach((el, i) => el.append(crit[i].label));
        show('done');
      } else show('pick');
    }
    function paintRate(crit) {
      $('rateBox').querySelectorAll('.rt-row').forEach(row => {
        const v = ratings[row.dataset.c] || 0;
        row.classList.toggle('set', v > 0);
        row.querySelectorAll('button').forEach(b => { const n = Number(b.dataset.v); b.classList.toggle('on', n <= v); b.classList.toggle('pick', n === v); b.setAttribute('aria-checked', n === v); });
      });
      const left = crit.filter(c => !ratings[c.id]).length;
      $('send').disabled = left > 0;
      $('send').textContent = left ? `Rate all ${crit.length} (${left} to go)` : 'Lock in my ratings';
    }

    // ---------- Improvement Awards with categories: one award at a time, an improvement per award ----------
    // Tabs on top show the awards and what was picked; the panel below shows one award with a big button per
    // improvement. A tap picks it and moves on to the next open award, so the whole ballot fits on one screen.
    let picks = {}, catKey = '', catTimer = 0, catStep = 0, catNext = 0;
    const revealAt = {}, sawOpen = {};
    const plainLabel = o => String((o && o.label) || '').replace(/[\[\]]/g, '');
    const shortAward = c => String(c.award || c.label || '').replace(/[\[\]]/g, '').replace(/\s*award$/i, '');
    function renderCats(q) {
      $('step').textContent = 'Award';
      $('qt').textContent = q.title;
      $('qctx').hidden = !q.context; $('qctx').textContent = q.context || '';
      $('qsent').hidden = true; $('opts').hidden = true; $('wordField').hidden = true;
      $('pick').classList.remove('rating'); $('pick').classList.add('cats'); $('rateBox').hidden = false;
      const key = 'aw' + s.index;
      sawOpen[key] = true; delete revealAt[key];   // seen open: at the reveal this phone waits for the drumroll
      if (catKey !== String(s.index)) {
        catKey = String(s.index); rateKey = ''; clearTimeout(catNext);
        picks = s.mine && s.mine.picks ? { ...s.mine.picks } : {};
        catStep = Math.max(0, q.categories.findIndex(c => !picks[c.id]));
        $('rateBox').innerHTML = `
          <div class="ct-steps st" style="--i:2;--n:${q.categories.length}" role="tablist">${q.categories.map(() => `
            <button type="button" class="ct-step" role="tab"><span class="ct-si"></span><span class="ct-sl"></span><b class="ct-got"></b></button>`).join('')}</div>
          <div class="ct-panel st" style="--i:3">
            <div class="ct-l"><span class="ct-ico"></span><div><b></b><small></small></div></div>
            <div class="ct-opts" role="radiogroup">${q.options.map((o, k) => `
              <button type="button" role="radio" style="--c:${LANES[k % LANES.length]}">${orbText(LANES[k % LANES.length], String(k + 1))}<span><b></b><small></small></span></button>`).join('')}</div>
          </div>`;
        $('rateBox').querySelectorAll('.ct-step').forEach((b, i) => {
          const c = q.categories[i];
          b.querySelector('.ct-si').innerHTML = icon(c.icon || 'help:trophy');
          b.querySelector('.ct-sl').textContent = shortAward(c);
          b.onclick = () => { clearTimeout(catNext); if (catStep !== i) { catStep = i; paintCats(q, true); } };
        });
        $('rateBox').querySelectorAll('.ct-opts button').forEach((b, k) => {
          const o = q.options[k];
          b.dataset.o = o.id;
          b.querySelector('b').textContent = plainLabel(o);
          b.querySelector('small').textContent = String(o.team || '').replace(/[\[\]]/g, '');
          b.onclick = () => chooseCat(q, o.id);
        });
      }
      paintCats(q);
      $('cheerH').textContent = q.liveLeads ? 'Cheer the race on' : 'Cheer the stories on';
      $('doneText').textContent = q.liveLeads ? 'Thanks for voting! Watch the big screen to see who leads which award.' : 'Thanks for voting! The awards are revealed on the big screen after the vote.';
      if (s.mine && s.mine.picks && !editing) {
        $('chosen').innerHTML = `<div class="ct-mine">${q.categories.map(() => '<span><small></small><b></b></span>').join('')}</div>`;
        $('chosen').querySelectorAll('.ct-mine span').forEach((el, i) => {
          const c = q.categories[i], k = q.options.findIndex(o => o.id === s.mine.picks[c.id]);
          el.querySelector('small').textContent = c.label;
          el.querySelector('b').textContent = k < 0 ? '–' : `${k + 1}. ${plainLabel(q.options[k])}`;
        });
        show('done');
      } else show('pick');
    }
    // the button sits below the answers: once there is something to send, make sure it is in view
    const showSend = () => { const r = $('send').getBoundingClientRect(); if (r.bottom > innerHeight - 8) $('send').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
    function chooseCat(q, id) {
      picks[q.categories[catStep].id] = id;
      $('err').hidden = true;
      if (navigator.vibrate) navigator.vibrate(8);
      paintCats(q);
      clearTimeout(catNext);
      // on to the next award that still needs a pick; when all are done, bring the button into view
      const n = q.categories.length;
      for (let d = 1; d < n; d++) {
        const j = (catStep + d) % n;
        if (!picks[q.categories[j].id]) { catNext = setTimeout(() => { catStep = j; paintCats(q, true); }, 380); return; }
      }
      catNext = setTimeout(showSend, 250);
    }
    function paintCats(q, moved) {
      const box = $('rateBox'), c = q.categories[catStep] || q.categories[0];
      box.querySelectorAll('.ct-step').forEach((b, i) => {
        const v = picks[q.categories[i].id], k = q.options.findIndex(o => o.id === v);
        b.classList.toggle('on', i === catStep);
        b.classList.toggle('set', k >= 0);
        b.setAttribute('aria-selected', i === catStep);
        b.querySelector('.ct-got').textContent = k < 0 ? '' : String(k + 1);
      });
      const panel = box.querySelector('.ct-panel');
      if (panel.dataset.c !== c.id) {
        panel.dataset.c = c.id;
        panel.querySelector('.ct-ico').innerHTML = icon(c.icon || 'help:trophy');
        panel.querySelector('.ct-l b').textContent = c.label;
        panel.querySelector('.ct-l small').textContent = c.hint || c.award || '';
        if (moved) { panel.classList.remove('swap'); void panel.offsetWidth; panel.classList.add('swap'); }
      }
      box.querySelectorAll('.ct-opts button').forEach(b => { const on = b.dataset.o === picks[c.id]; b.classList.toggle('pick', on); b.setAttribute('aria-checked', on); });
      const left = q.categories.filter(x => !picks[x.id]).length;
      $('send').disabled = left > 0;
      $('send').textContent = left ? `${left} award${left > 1 ? 's' : ''} to go` : 'Lock in my votes';
    }
    // The reveal: a phone that had the vote open waits while the big screen rolls the drums for each award, so it
    // does not spoil the surprise; a phone that joins later sees the winners at once.
    function renderCatResult(q) {
      const key = 'aw' + s.index;
      if (!(key in revealAt)) revealAt[key] = sawOpen[key] ? Date.now() : 0;
      const wait = revealAt[key] + q.categories.length * PulseCore.AWARD_STEP_MS + 1500 - Date.now();
      const W = (s.cats && s.stats.n) ? s.cats.winners : [];
      $('step').textContent = 'Award';
      clearTimeout(catTimer);
      let k;
      if (wait > 0 && W.length) {
        k = 'awc-wait' + s.index;
        $('wrapTitle').textContent = 'Look up!';
        $('wrapText').textContent = 'The Improvement Awards are being revealed on the big screen…';
        catTimer = setTimeout(() => render(), wait);
      } else if (W.length) {
        k = 'awc' + s.index;
        $('wrapTitle').textContent = 'The awards are in!';
        $('wrapText').innerHTML = '';
        W.forEach(w => {
          const line = document.createElement('span'); line.className = 'ct-won';
          const o = q.options.find(x => x.id === w.option);
          line.append(Object.assign(document.createElement('b'), { textContent: w.award }), ' · ', plainLabel(o));
          $('wrapText').append(line);
        });
        $('wrapText').append('Give them all a big cheer!');
      } else {
        k = 'awc-none' + s.index;
        $('wrapTitle').textContent = 'Look up!';
        $('wrapText').textContent = 'The awards are on the big screen now. Give the presenters a big cheer!';
      }
      if ($('wrap').dataset.k !== k) { $('wrap').dataset.k = k; shown = null; }
      return show('wrap');
    }

    // ---------- tug of war ----------
    const TUG_COLORS = ['#5fb8ff', '#a08cff'];
    let tugJoined = null, myTaps = 0, tapRound = null;
    function renderTug() {
      const t = s.tug || { phase: 'ready' }, teams = (s.slide && s.slide.teams) || ['Debit', 'Credit'];
      const team = s.myTeam === 1 ? 1 : 0, id = t.id || '';
      $('tug').style.setProperty('--c', TUG_COLORS[team]);
      $('tug').dataset.phase = t.phase || 'ready';
      $('tgTeam').textContent = `Team ${teams[team]}`;
      if (tugJoined !== id) { tugJoined = id; T.tugJoin(id); }
      if (tapRound !== id) { tapRound = id; myTaps = s.mineTug && s.mineTug.id === id ? s.mineTug.taps || 0 : 0; }
      $('tgN').textContent = myTaps;
      const go = t.phase === 'go';
      $('tgBtn').disabled = !go;
      if (t.phase === 'countdown') { $('tgPhase').textContent = 'Get ready…'; $('tgSub').textContent = 'Thumbs on the button!'; }
      else if (go) { $('tgPhase').textContent = 'PULL!'; $('tgSub').textContent = 'Tap as fast as you can'; }
      else if (t.phase === 'done' && Array.isArray(t.final)) {
        const [a, b] = t.final, w = a === b ? -1 : a > b ? 0 : 1;
        $('tgPhase').textContent = w < 0 ? "It's a draw!" : w === team ? 'Your team won!' : `Team ${teams[w]} won`;
        $('tgSub').textContent = `${a} – ${b}. Thanks for pulling!`;
        if (w === team && $('tug').dataset.won !== id) { $('tug').dataset.won = id; confetti.burst('cannons'); }
      } else { $('tgPhase').textContent = 'You are on the rope'; $('tgSub').textContent = 'Wait for the start on the big screen'; }
    }
    $('tgBtn').addEventListener('pointerdown', e => {
      e.preventDefault();
      if (!s || !s.tug || s.tug.phase !== 'go') return;
      myTaps = T.tugTap(s.tug.id);
      $('tgN').textContent = myTaps;
      const b = $('tgBtn'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
      if (navigator.vibrate) navigator.vibrate(6);
    });

    // ---------- Last one standing (the elimination game) ----------
    // The phone joins the lobby by itself, then plays each round with its own clock: a 3-2-1, the answer window
    // (tapping and the stopwatch are measured here, on the phone), then the result for this phone. Out: keep cheering.
    const GK = { quiz: 'Quiz', flip: 'Coin flip', tap: 'Tap sprint', clock: 'Stop the clock' };
    const LET = 'ABCDEF';
    const CROWN_ICO = typeof gameIcon === 'function' ? gameIcon('crown') : '';
    let gm = { key: '', joined: '', sent: {} }, gmTick = 0;
    const gmSec = ms => (Math.round(ms / 10) / 100).toFixed(2);
    const gmEsc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])).replace(/[\[\]]/g, '');
    const nth = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
    function gmStopTick() { clearInterval(gmTick); gmTick = 0; }
    // my answer to the round on screen: sent from here, or kept by the transport (after a reload)
    function gmMine(g) {
      const k = g.id + ':' + g.r;
      if (gm.sent[k] != null) return gm.sent[k];
      const m = s.mineGame;
      return m && m.id === g.id && m.r === g.r && m.v != null ? m.v : null;
    }
    function gmSend(g, v, soon) {
      if (!soon) gm.sent[g.id + ':' + g.r] = v;
      return T.gameAnswer(g.id, g.r, v, soon);
    }
    function renderGame() {
      const g = s.game || { phase: 'ready' }, me = s.myKey;
      if (g.phase === 'lobby' && gm.joined !== g.id) {
        gm.joined = g.id;
        T.gameAnswer(g.id, -1, null).then(r => { if (r !== 'ok') gm.joined = ''; });
      }
      const alive = (g.alive || []).includes(me), outR = (g.out || {})[me] || 0, inGame = alive || outR > 0;
      let view;
      if (g.phase === 'ready' || g.phase === 'lobby') view = g.phase;
      else if (!inGame) view = 'watch';
      else if (g.phase === 'play') view = alive ? 'play' : 'out';
      else if (g.phase === 'result') view = alive ? 'safe' : outR === g.r + 1 ? 'outnow' : 'out';
      else if (g.phase === 'final') view = alive ? 'draw' : 'out';
      else view = g.winner === me ? 'won' : 'over';
      $('gmSt').textContent = g.phase === 'lobby' ? 'Lobby open' : g.aliveN ? `${g.aliveN} standing` : '';
      const key = `${g.id || ''}|${g.phase}|${g.r}|${view}`;
      if (key === gm.key) return;
      gm.key = key;
      gmStopTick(); timer(0); gm.tapEnd = 0;
      $('gmReact').hidden = !['lobby', 'watch', 'out', 'outnow', 'over'].includes(view);
      $('game').dataset.view = view;
      document.body.classList.toggle('gm-winner', view === 'won');
      const V = $('gmV'), hero = `<div class="hero">${orbText(myColor, myInitials)}</div>`;
      const rounds = (s.slide && s.slide.rounds) || [];
      // the place of a phone that went out in round r: shared with everyone who went out in that round
      const placeOf = r => { const h = (g.hist || []).find(x => x.r === r - 1); return nth(h ? h.after + 1 : g.roster); };
      if (view === 'ready') V.innerHTML = `${hero}<h2>Last one standing</h2><p>The game starts in a moment. Keep this screen open: you play right here, as <b>${gmEsc(myName)}</b>.</p>`;
      else if (view === 'lobby') V.innerHTML = `${hero}<h2>You're in!</h2><p>Your secret name is <b>${gmEsc(myName)}</b>. Look for it on the big screen. Nobody else knows it's you.</p>
        <ul class="gm-rules"><li>${rounds.length} rounds. Wrong, too slow or no answer: you're out.</li><li>The last one standing wins. Still a crowd at the end? A lottery decides.</li></ul>`;
      else if (view === 'watch') V.innerHTML = `${hero}<h2>This game is already running</h2><p>You joined after it started. Watch the big screen and cheer! The next game is yours.</p>`;
      else if (view === 'out') V.innerHTML = `${hero}<h2>You're out</h2><p>You went out in round ${outR} and finished ${placeOf(outR)} of ${g.roster}.${g.phase === 'final' ? ' The lottery decides the winner now.' : ''}</p><p>Keep cheering on the others!</p>`;
      else if (view === 'draw') V.innerHTML = `${hero}<h2>Lottery final!</h2><p>You are still standing. Your name is in the draw with ${g.aliveN - 1} other${g.aliveN === 2 ? '' : 's'}. Fingers crossed…</p><p class="gm-watch-big">Watch the big screen!</p>`;
      else if (view === 'won') {
        V.innerHTML = `<div class="gm-won"><div class="gm-crown">${CROWN_ICO}</div><h2>YOU WON!</h2><p>You are the last one standing, <b>${gmEsc(myName)}</b>!</p><p>Stand up and show this screen to the presenter.</p><div class="gm-code"><span>Check code</span><b>${gmEsc(s.myCode)}</b></div></div>`;
        confetti.burst('cannons'); setTimeout(() => confetti.burst('top'), 1200); setTimeout(() => confetti.burst('cannons'), 2600);
        if (navigator.vibrate) navigator.vibrate([120, 60, 120, 60, 300]);
      }
      else if (view === 'over') V.innerHTML = `${hero}<h2>We have a winner!</h2><p><b>${gmEsc(PulseCore.playerName(g.wp))}</b> is the last one standing. Is that you? No? Then give them a cheer!</p>${outR ? `<p>You finished ${placeOf(outR)} of ${g.roster}. Thanks for playing!</p>` : inGame ? `<p>You made it to the final ${g.aliveN}. So close!</p>` : ''}`;
      else if (view === 'safe' || view === 'outnow') {
        const res = g.res || {}, r = g.round || {}, mine = gmMine(g);
        let detail = '';
        if (res.saved) detail = 'Phew! That would have knocked everyone out, so nobody goes out this round.';
        else if (res.kind === 'quiz') detail = mine === res.ans ? 'Correct!' : `${mine == null ? 'No answer in time. ' : ''}The answer was ${LET[res.ans] || ''}: ${gmEsc((r.options || [])[res.ans])}.`;
        else if (res.kind === 'flip') { const sides = r.sides || ['Debit', 'Credit']; detail = `The coin says ${gmEsc(sides[res.ans])}!${mine == null ? ' You did not pick a side.' : ` You picked ${gmEsc(sides[mine])}.`}`; }
        else if (res.kind === 'tap') detail = mine == null ? 'No taps from you this round.' : `You tapped ${mine} times.${res.best != null ? ` The fastest: ${res.best}.` : ''}`;
        else if (res.kind === 'clock') detail = mine == null ? 'You did not stop the clock.' : `You stopped at ${gmSec(mine)} s.${res.best != null ? ` Closest: ${gmSec(res.best)} s.` : ''}`;
        V.innerHTML = view === 'safe'
          ? `${hero}<h2 class="gm-good">Still in!</h2><p>${detail}</p><p>${g.aliveN === 1 ? 'You might be the last one standing… watch the big screen!' : `${g.aliveN} players left. Get ready for the next round.`}</p>`
          : `${hero}<h2 class="gm-bad">Out!</h2><p>${detail}</p><p>You finished ${nth(res.after + 1)} of ${g.roster}. Well played!</p>`;
        if (view === 'safe' && navigator.vibrate) navigator.vibrate(30);
      }
      else if (view === 'play') gmPlay(g);
    }
    function gmPlay(g) {
      const V = $('gmV'), r = g.round || {}, rounds = (s.slide && s.slide.rounds) || [];
      const t0 = Date.now(), intro = g.introMs || 3500, secs = g.secs || 10;
      const head = `<div class="gm-rk">${typeof gameIcon === 'function' ? gameIcon(g.kind) : ''}<span>Round ${g.r + 1} of ${rounds.length} · ${GK[g.kind] || ''}</span></div>`;
      V.innerHTML = `${head}<div class="gm-intro" id="gmIntro"><b id="gmCd"></b><span>Get ready…</span></div><div class="gm-in" id="gmIn" hidden></div>`;
      let opened = false, cd = '';
      const already = gmMine(g);
      const tick = () => {
        const el = Date.now() - t0;
        if (!$('gmIntro')) return gmStopTick();
        if (el < intro && already == null) {
          const show = String(Math.max(1, Math.ceil((intro - el) / 1000)));
          if (show !== cd) { cd = show; const b = $('gmCd'); b.textContent = show; b.classList.remove('beat'); void b.offsetWidth; b.classList.add('beat'); }
          return;
        }
        if (!opened) { opened = true; $('gmIntro').hidden = true; $('gmIn').hidden = false; gmInput(g, t0 + (already == null ? intro : 0)); if (g.kind !== 'tap') timer(Math.max(0, 1000 * secs - Math.max(0, el - intro)), 1000 * secs); }
        if (g.kind === 'tap' && gm.tapEnd && Date.now() >= gm.tapEnd && !gm.tapDone) gmTapEnd(g);
      };
      tick(); gmTick = setInterval(tick, 100);
    }
    function gmLocked(g, html) {
      timer(0);
      $('gmIn').innerHTML = `<div class="gm-lock"><b>Locked in!</b>${html ? `<p>${html}</p>` : ''}<p class="gm-wait"><i></i>Waiting for the others…</p></div>`;
    }
    function gmInput(g, openAt) {
      const In = $('gmIn'), r = g.round || {}, mine = gmMine(g);
      if (g.kind === 'quiz' || g.kind === 'flip') {
        const opts = g.kind === 'quiz' ? r.options || [] : r.sides || ['Debit', 'Credit'];
        const q = g.kind === 'quiz' ? r.q : r.q || `${opts[0]} or ${opts[1]}?`;
        In.innerHTML = `<p class="gm-q">${gmEsc(q)}</p><div class="gm-opts ${g.kind === 'flip' ? 'sides' : ''}">${opts.map((o, i) => `<button class="gm-o" data-v="${i}">${g.kind === 'quiz' ? `<i>${LET[i]}</i>` : ''}<span>${gmEsc(o)}</span></button>`).join('')}</div><p class="gm-hint">${g.kind === 'quiz' ? 'Your first tap counts.' : 'Your first tap counts. Then the coin decides!'}</p>`;
        const lock = v => {
          In.querySelectorAll('.gm-o').forEach(b => { b.disabled = true; b.classList.toggle('sel', Number(b.dataset.v) === v); });
          In.insertAdjacentHTML('beforeend', '<p class="gm-wait"><i></i>Locked in! Waiting for the others…</p>');
          const h = In.querySelector('.gm-hint'); if (h) h.remove();
          timer(0);
        };
        if (mine != null) return lock(mine);
        In.onclick = async e => {
          const b = e.target.closest('.gm-o');
          if (!b || b.disabled) return;
          const v = Number(b.dataset.v);
          lock(v);
          if (navigator.vibrate) navigator.vibrate(12);
          const rect = b.getBoundingClientRect(); confetti.burst('point', { x: rect.left + rect.width / 2, y: rect.top });
          if (await gmSend(g, v) !== 'ok') { gm.sent[g.id + ':' + g.r] = null; In.insertAdjacentHTML('beforeend', '<p class="err">Could not send. Check your connection and tap again.</p>'); In.querySelectorAll('.gm-o').forEach(x => { x.disabled = false; }); }
        };
        return;
      }
      if (g.kind === 'tap') {
        if (mine != null) return gmLocked(g, `You tapped <b>${mine}</b> times.`);
        gm.taps = 0; gm.tapDone = false; gm.tapEnd = openAt + 1000 * (g.secs || 5);
        In.innerHTML = `<p class="gm-q">Tap as fast as you can!</p><button class="tg-btn gm-tap" id="gmTap" aria-label="Tap as fast as you can">TAP!</button><p class="tg-count"><b id="gmTaps">0</b>taps · <span id="gmTl">${g.secs || 5}</span> s</p>`;
        const btn = $('gmTap');
        btn.addEventListener('pointerdown', e => {
          e.preventDefault();
          if (gm.tapDone || Date.now() > gm.tapEnd) return;
          gm.taps = Math.min(200, gm.taps + 1);
          $('gmTaps').textContent = gm.taps;
          btn.classList.remove('hit'); void btn.offsetWidth; btn.classList.add('hit');
          if (navigator.vibrate) navigator.vibrate(5);
          gmSend(g, gm.taps, true);
        });
        const left = setInterval(() => { const l = $('gmTl'); if (!l || gm.tapDone) return clearInterval(left); l.textContent = Math.max(0, Math.ceil((gm.tapEnd - Date.now()) / 1000)); }, 200);
        return;
      }
      // stop the clock: start it, it hides after a second, stop it as close to the target as you can
      if (mine != null) return gmLocked(g, `You stopped at <b>${gmSec(mine)} s</b>.`);
      const target = g.target || 3000;
      In.innerHTML = `<p class="gm-q">Stop the clock at exactly <b>${gmSec(target)}</b> seconds</p><div class="gm-clock" id="gmClock">0.00</div><button class="gm-big" id="gmCk">START</button><p class="gm-hint">The clock hides after one second. Count in your head!</p>`;
      let start = 0, raf = 0;
      const run = () => {
        const el = performance.now() - start, c = $('gmClock');
        if (!c || !start) return;
        c.textContent = el < 1000 ? gmSec(el) : '?.??';
        c.classList.toggle('hid', el >= 1000);
        raf = requestAnimationFrame(run);
      };
      $('gmCk').onclick = async () => {
        if (!start) { start = performance.now(); $('gmCk').textContent = 'STOP'; $('gmCk').classList.add('gm-stop'); raf = requestAnimationFrame(run); return; }
        const ms = Math.round(performance.now() - start);
        start = 0; cancelAnimationFrame(raf);
        if (navigator.vibrate) navigator.vibrate(20);
        gmLocked(g, `You stopped at <b>${gmSec(ms)} s</b>.`);
        if (await gmSend(g, ms) !== 'ok') { gm.sent[g.id + ':' + g.r] = null; $('gmIn').insertAdjacentHTML('beforeend', '<p class="err">Could not send. Check your connection.</p>'); }
      };
    }
    function gmTapEnd(g) {
      gm.tapDone = true;
      gmSend(g, gm.taps).then(r => { if (r !== 'ok') setTimeout(() => gmSend(g, gm.taps), 400); });
      gmLocked(g, `Time's up! You tapped <b>${gm.taps}</b> times.`);
    }

    // ---------- kudos ----------
    const KUDOS_KINDS = [['thanks', 'Thank you', 'help:heart', '#5fb8ff'], ['hero', 'Hero of the year', 'help:trophy', '#ffc400'], ['team', 'Team player', 'help:team', '#a08cff'], ['calm', 'Calm in the storm', 'help:snow', '#8fd3ff'], ['boost', 'Energy boost', 'help:boost', '#2fc6e0']];
    let kdKind = 'thanks', kdKey = '';
    $('kdKinds').innerHTML = KUDOS_KINDS.map(([id, label, ic, c]) => `<button class="kd-k ${id === kdKind ? 'sel' : ''}" data-k="${id}" role="radio" aria-checked="${id === kdKind}" style="--c:${c}">${icon(ic)}<span>${label}</span></button>`).join('');
    $('kdKinds').onclick = e => {
      const b = e.target.closest('.kd-k'); if (!b) return;
      kdKind = b.dataset.k;
      $('kdKinds').querySelectorAll('.kd-k').forEach(x => { x.classList.toggle('sel', x === b); x.setAttribute('aria-checked', x === b); });
    };
    const kdReady = () => { $('kdSend').disabled = $('kdTo').value.trim().length < 1 || $('kdText').value.trim().length < 3; $('kdErr').hidden = true; };
    $('kdTo').oninput = kdReady; $('kdText').oninput = kdReady;
    $('kdSend').onclick = async () => {
      $('kdSend').disabled = true;
      const res = await T.sendKudos($('kdTo').value, $('kdText').value, kdKind);
      if (res === 'ok') {
        const r = $('kdSend').getBoundingClientRect();
        confetti.burst('point', { x: r.left + r.width / 2, y: r.top });
        $('kdTo').value = ''; $('kdText').value = '';
      } else {
        $('kdErr').textContent = res === 'limit' ? 'You have sent five kudos. Thank you for the love!' : res === 'short' ? 'Add who it is for and a short message.' : 'Your kudos could not be sent. Check your connection and try again.';
        $('kdErr').hidden = false;
      }
      kdReady();
      await load();
    };
    function renderKudos() {
      const list = (s.mineKudos || []).slice().reverse();
      const key = list.map(k => k.id).join(',');
      if (key === kdKey) return;
      kdKey = key;
      $('kdMine').innerHTML = list.length ? '<div class="qa-h"><span>Sent by you</span><span></span></div>' : '';
      list.forEach(k => {
        const m = KUDOS_KINDS.find(x => x[0] === k.kind) || KUDOS_KINDS[0];
        const card = document.createElement('div');
        card.className = 'kd-card'; card.style.setProperty('--c', m[3]);
        card.innerHTML = `<div class="kd-top"><span class="kd-ico">${icon(m[2])}</span><span class="kd-kind"></span></div><div class="kd-to">For <b></b></div><p class="kd-text"></p>`;
        card.querySelector('.kd-kind').textContent = m[1];
        card.querySelector('.kd-to b').textContent = k.to;
        card.querySelector('.kd-text').textContent = k.text;
        $('kdMine').appendChild(card);
      });
    }

    // ---------- anonymous Q&A ----------
    let qaKey = '';
    function renderAsk() {
      const list = s.qa || [], mineA = s.mineAsk || { q: [], up: [] };
      const myQ = new Set((mineA.q || []).map(x => x.id)), myUp = new Set(mineA.up || []);
      $('qaCount').textContent = list.length ? String(list.length) : '';
      const key = JSON.stringify([list, [...myQ], [...myUp]]);
      if (key === qaKey) return;
      qaKey = key;
      $('qaList').innerHTML = list.length ? '' : '<p class="qa-empty">No questions yet. Be the first!</p>';
      list.forEach(x => {
        const row = document.createElement('div');
        row.className = 'qa-item' + (myQ.has(x.id) ? ' mine' : '') + (x.done ? ' qa-done' : '');
        const p = document.createElement('p'); p.textContent = x.text; row.appendChild(p);
        if (x.done) { const t = document.createElement('span'); t.className = 'qa-tag'; t.textContent = 'Answered'; row.appendChild(t); }
        if (myQ.has(x.id)) { const t = document.createElement('span'); t.className = 'qa-tag'; t.textContent = `Your question · ${x.votes} vote${x.votes === 1 ? '' : 's'}`; row.appendChild(t); }
        else {
          const b = document.createElement('button');
          const on = myUp.has(x.id);
          b.className = 'qa-up' + (on ? ' on' : ''); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', (on ? 'Remove your vote for: ' : 'Vote for: ') + x.text);
          b.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3 L13.5 10 H2.5 Z" fill="currentColor"/></svg><b></b>';
          b.querySelector('b').textContent = x.votes;
          b.onclick = async () => {
            b.classList.toggle('on'); b.disabled = true;
            if (navigator.vibrate) navigator.vibrate(8);
            await T.upvote(x.id, !on);
            await load();
          };
          row.appendChild(b);
        }
        $('qaList').appendChild(row);
      });
    }
    $('askText').oninput = () => {
      const n = $('askText').value.trim().length;
      $('askLeft').textContent = `${140 - $('askText').value.length} characters`;
      $('askSend').disabled = n < 3;
      $('askErr').hidden = true;
    };
    $('askSend').onclick = async () => {
      $('askSend').disabled = true;
      const res = await T.ask($('askText').value);
      if (res === 'ok') {
        const rect = $('askSend').getBoundingClientRect();
        confetti.burst('point', { x: rect.left + rect.width / 2, y: rect.top });
        $('askText').value = ''; $('askLeft').textContent = '140 characters';
      } else {
        $('askErr').textContent = res === 'limit' ? 'You can ask up to three questions. Vote for others instead!' : res === 'short' ? 'Type a little more.' : 'Your question could not be sent. Check your connection and try again.';
        $('askErr').hidden = false; $('askSend').disabled = false;
      }
      await load();
    };

    function markChoice() {
      document.querySelectorAll('.opt').forEach(x => {
        const on = x.dataset.id === choice;
        x.classList.toggle('sel', on);
        x.setAttribute('aria-checked', on);
      });
    }

    async function load() {
      s = await T.getState();
      if (current !== s.index) {
        choice = s.mine ? s.mine.option : null; editing = false;
        $('word').value = s.mine ? s.mine.word : '';
        current = s.index; scrollTo(0, 0);
      }
      render();
    }

    $('word').addEventListener('input', () => {
      if (!s || !s.question || s.question.type !== 'nextword') return;
      $('send').disabled = !$('word').value.trim();
      const bl = $('qsent').querySelector('.blank'); if (bl) bl.textContent = $('word').value.trim() || '…';
    });
    $('send').onclick = async () => {
      const catVote = s && s.question && PulseCore.isCatAward(s.question);
      if (catVote || (s && s.question && s.question.type === 'rate' && !PulseCore.isPick(s.question))) {
        $('send').disabled = true;
        const rect = $('send').getBoundingClientRect();
        const res = await T.rate(current, catVote ? picks : ratings);
        editing = false;
        if (res === 'moved') { $('err').textContent = catVote ? 'The screen just moved on.' : 'The screen just moved on. Please rate the one on screen now.'; $('err').hidden = false; }
        else if (res !== 'ok') { $('err').textContent = `Your ${catVote ? 'votes' : 'ratings'} could not be saved. Check your connection and try again.`; $('err').hidden = false; $('send').disabled = false; return; }
        else confetti.burst('point', { x: rect.left + rect.width / 2, y: rect.top });
        $('send').textContent = 'Lock it in!';
        return load();
      }
      if (!choice) return;
      if (s && s.question && s.question.type === 'nextword' && !$('word').value.trim()) return;
      $('send').disabled = true;
      const rect = $('send').getBoundingClientRect();
      const res = await T.vote(current, choice, $('word').value);
      editing = false;
      if (res === 'moved') { $('err').textContent = 'The question just changed. Please answer the new one.'; $('err').hidden = false; }
      else if (res !== 'ok') { $('err').textContent = 'Your answer could not be saved. Check your connection and try again.'; $('err').hidden = false; $('send').disabled = false; return; }
      else confetti.burst('point', { x: rect.left + rect.width / 2, y: rect.top });
      await load();
    };
    $('change').onclick = () => { editing = true; render(); };

    T.subscribe(() => load(), null);
  }

  root.mountJoin = mountJoin;
})(typeof self !== 'undefined' ? self : this);
