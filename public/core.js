// Shared survey logic, used by the Node server and by the browser-only demo.
// state = { current, revealedQ: { [questionIndex]: true }, timerEnd, hidden: [word],
//           responses: { [questionIndex]: { [anonToken]: { option, word, ts } } } }
// current: a position in the running order (see steps()).
(function (root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.PulseCore = core;
})(typeof self !== 'undefined' ? self : this, function () {
  // Anonymous player names: phones send three small numbers; the name is built from these lists,
  // so nobody can put arbitrary text on the big screen.
  const ADJ = ['Captain', 'Turbo', 'Agent', 'Sir', 'Lady', 'Mighty', 'Jolly', 'Cosmic', 'Speedy', 'Professor', 'Doctor', 'Super', 'Lucky', 'Sparkly', 'Mega', 'Chief'];
  const NOUN = ['Accrual', 'Ledger', 'Spreadsheet', 'Invoice', 'Pivot Table', 'Balance Sheet', 'Audit Trail', 'Forecast', 'Debit', 'Credit', 'VLOOKUP', 'Cash Flow', 'Budget', 'Journal Entry', 'Macro', 'Year-End'];
  const COLORS = 6;
  const int = (v, max) => { const n = Number(v); return Number.isInteger(n) && n >= 0 && n < max ? n : 0; };
  const makePlayer = () => ({ a: (Math.random() * ADJ.length) | 0, n: (Math.random() * NOUN.length) | 0, c: (Math.random() * COLORS) | 0 });
  const cleanPlayer = p => ({ a: int(p && p.a, ADJ.length), n: int(p && p.n, NOUN.length), c: int(p && p.c, COLORS) });
  const playerName = p => `${ADJ[int(p && p.a, ADJ.length)]} ${NOUN[int(p && p.n, NOUN.length)]}`;

  const norm = w => String(w || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const clean = (s, n) => String(s || '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);

  function fill(text, stats) {
    return text.replace(/\{(\w+)\}/g, (_, k) => (stats[k] ?? ''));
  }

  // Headlines are chosen by outcome, so every result is framed constructively.
  function pickTakeaway(q, stats) {
    if (!stats.n) return null;
    const list = q.takeaways || [{ text: q.takeaway || 'Most chosen: “{top}” ({topPct}%)' }];
    const hit = list.find(t =>
      (t.minTopBox == null || (stats.topBox ?? -1) >= t.minTopBox) &&
      (t.minAvg == null || (stats.avg ?? -1) >= t.minAvg)) || list[list.length - 1];
    return fill(hit.text, stats);
  }

  function analyse(q, byToken, hidden) {
    const hide = new Set((hidden || []).map(norm));
    const answers = Object.values(byToken || {});
    q = q.options ? q : { ...q, options: [] };   // a rating question has criteria instead of options
    const counts = Object.fromEntries(q.options.map(o => [o.id, 0]));
    const words = {};
    let scoreSum = 0, scored = 0, topBoxN = 0;
    for (const a of answers) {
      const opt = q.options.find(o => o.id === a.option);
      if (!opt) continue;
      counts[opt.id]++;
      if (typeof opt.score === 'number') { scoreSum += opt.score; scored++; if (opt.score >= 4) topBoxN++; }
      const w = norm(a.word);
      if (w && !hide.has(w)) words[w] = (words[w] || 0) + 1;
    }
    const n = Object.values(counts).reduce((x, y) => x + y, 0);
    const top = q.options.reduce((best, o) => (counts[o.id] > counts[best.id] ? o : best), q.options[0]);
    const stats = {
      n,
      avg: scored ? +(scoreSum / scored).toFixed(1) : null,
      topBox: scored ? Math.round((100 * topBoxN) / scored) : null,
      top: n ? top.label : null,
      topId: n ? top.id : null,
      topPct: n ? Math.round((100 * counts[top.id]) / n) : 0,
    };
    return { counts, words, stats, takeaway: pickTakeaway(q, stats) };
  }

  function recentWords(byToken, hidden, max = 14) {
    const hide = new Set((hidden || []).map(norm));
    return Object.values(byToken || {})
      .filter(a => a.word && !hide.has(norm(a.word)))
      .sort((a, b) => b.ts - a.ts).slice(0, max).map(a => a.word);
  }

  // The running order. config.show lists every screen of the meeting (slides, polls, recap, roadmap,
  // finale). Without it: lobby, then each question, then the outro screens.
  // state.current is a position in this list; answers, reveals and clears are keyed by question index (qi).
  const SPECIAL = ['lobby', 'recap', 'roadmap', 'finale'];
  // Parts of the show: the meeting itself (part ''), and parts after it that "next" never runs into, each numbered
  // from 1: "extra": true is the February check-in, "part": "bonus" a backup game, "part": "backup" spare slides
  // (an alternative timeline, for example). A step leaves the meeting's count
  // by getting a part; remove the part (and move the step) to make it a normal screen of the meeting.
  const partOf = st => st && st.part ? String(st.part).slice(0, 24) : st && st.extra ? 'checkin' : '';
  const PART_LABELS = { checkin: 'February check-in', bonus: 'Bonus game', backup: 'Backup slides' };
  const partLabel = (config, part) => (config && config.parts && config.parts[part]) || PART_LABELS[part] || part;
  const cache = new WeakMap();
  function steps(config) {
    if (cache.has(config)) return cache.get(config);
    const Q = config.questions;
    const byId = {};
    Q.forEach((q, i) => { byId[q.id || String(i)] = i; });
    const list = Array.isArray(config.show)
      ? config.show.map(st => ({
        ...(st.type === 'question' ? { kind: 'question', qi: st.question in byId ? byId[st.question] : Number(st.question) }
          : SPECIAL.includes(st.type) ? { kind: st.type, ...(st.type === 'roadmap' && st.style ? { style: String(st.style) } : {}) }
          : { kind: 'slide', slide: st }),
        nav: st.nav, notes: st.notes || '', part: partOf(st), extra: !!partOf(st),
      }))
      : [{ kind: 'lobby' }, ...Q.map((q, i) => ({ kind: 'question', qi: i })), ...(config.outro || ['recap', 'roadmap', 'finale']).map(k => ({ kind: k }))];
    const out = list.filter(st => st.kind !== 'question' || Q[st.qi]);
    // Chapters for the bar at the top: the opening is "Welcome", every section starts a chapter (its short
    // nav label without the number), the recap starts "Wrap-up". Any step can start one with "chapter".
    // The extra check-in steps are not part of the chapter bar.
    const names = [];
    out.forEach((st, i) => {
      if (st.extra) { st.chapter = -1; return; }
      const own = st.kind === 'slide' ? st.slide.chapter : (config.show || [])[i] && config.show[i].chapter;
      // "chapter": false keeps a step in the current chapter (a recap inside a closing section, for example)
      const name = own === false ? '' : own || (i === 0 ? 'Welcome'
        : st.kind === 'slide' && st.slide.type === 'section' ? String(st.nav || st.slide.title || '').replace(/^\s*\d+\s*/, '') || st.slide.title
        : st.kind === 'recap' && !names.includes('Wrap-up') ? 'Wrap-up' : '');
      if (name) names.push(name);
      st.chapter = Math.max(0, names.length - 1);
    });
    out.chapters = names;
    cache.set(config, out);
    return out;
  }
  const lastIndex = config => steps(config).length - 1;
  // Next and previous stay inside their part of the show: the main meeting, the bonus game or the check-in steps
  // (which the presenter opens with "goto"), so "next" after the finale never runs into them.
  function nextIndex(config, i) {
    const S = steps(config), cur = clampIndex(config, i);
    return cur + 1 < S.length && S[cur + 1].part === S[cur].part ? cur + 1 : cur;
  }
  function prevIndex(config, i) {
    const S = steps(config), cur = clampIndex(config, i);
    return cur > 0 && S[cur - 1].part === S[cur].part ? cur - 1 : cur;
  }
  const firstPart = (config, part) => steps(config).findIndex(st => st.part === part);
  // the February check-in (or, without one, the first step after the meeting)
  const firstExtra = config => { const i = firstPart(config, 'checkin'); return i >= 0 ? i : steps(config).findIndex(st => st.extra); };
  // the screen number within its part (the meeting counts to its own last screen, every other part from 1)
  function partPos(config, i) {
    const S = steps(config), part = S[i].part;
    let no = 0, total = 0;
    S.forEach((st, j) => { if (st.part === part) { total++; if (j <= i) no++; } });
    return { no, total };
  }
  // Questions are numbered within their group: the meeting polls, the award, the check-in, the AI warm-up.
  const groupOf = q => (q.type === 'award' ? 'award' : q.group || 'main');
  function numbering(config, qi) {
    const Q = config.questions, g = groupOf(Q[qi]);
    const same = Q.map((q, i) => [q, i]).filter(([q]) => groupOf(q) === g).map(([, i]) => i);
    return { group: g, qn: same.indexOf(qi) + 1, qtotal: same.length };
  }

  // The Improvement Award vote with categories: one ballot, and per category every phone picks an improvement.
  // responses[qi][token] = { picks: { [category]: optionId }, ts }. The categories go to different improvements
  // (each improvement gets at least one), in the way that matches the most votes in total.
  const isCatAward = q => !!(q && q.type === 'award' && Array.isArray(q.categories) && q.categories.length);
  // a ballot counts when it picks a known improvement for every category
  // The people behind an improvement, from its "team" text: "Ann & Bo" gives two, "[Presenter] · [Team]"
  // gives the presenter part only. Used for the presenters' photo circles (kept on the presenter's laptop).
  function presentersOf(o) {
    const who = String((o && o.team) || '').split(/\s+·\s+/)[0];
    return who.split(/\s*(?:&|\+|,|\/|\band\b)\s*/i).map(x => x.replace(/[\[\]]/g, '').trim()).filter(Boolean).slice(0, 4);
  }
  // where a presenter's photo is kept on the presenter's laptop (PulseLocal)
  const faceKey = (o, name) => `aw-photo:${o.id}:${String(name).toLowerCase()}`;
  function cleanPicks(q, p) {
    if (!isCatAward(q) || !p || typeof p !== 'object') return null;
    const out = {};
    for (const c of q.categories) if (q.options.some(o => o.id === p[c.id])) out[c.id] = p[c.id];
    return Object.keys(out).length === q.categories.length ? out : null;
  }
  // How long the big screen takes per category in the reveal; the phones wait for it before they show the winners.
  const AWARD_STEP_MS = 2000;
  function analyseCats(q, byToken) {
    const C = q.categories, O = q.options;
    const counts = Object.fromEntries(C.map(c => [c.id, Object.fromEntries(O.map(o => [o.id, 0]))]));
    let n = 0;
    for (const a of Object.values(byToken || {})) {
      const p = a && cleanPicks(q, a.picks);
      if (!p) continue;
      n++;
      for (const c of C) counts[c.id][p[c.id]]++;
    }
    // With at least as many categories as improvements, every improvement wins at least one; with fewer, no
    // improvement wins twice. Of those, the assignment with the most votes in total wins. When several are equal,
    // chance decides: a pick seeded by the votes themselves, so the big screen, the phones and the presenter view
    // all land on the same one, and it only changes when the votes change.
    const everyone = C.length >= O.length;
    let bests = [], bestScore = -1;
    const pick = [], used = new Map();
    (function walk(i, score) {
      if (C.length - i < (everyone ? O.filter(o => !used.get(o.id)).length : 0)) return;
      if (i === C.length) {
        if (score > bestScore) { bestScore = score; bests = []; }
        if (score === bestScore) bests.push(pick.slice());
        return;
      }
      for (const o of O) {
        if (!everyone && used.get(o.id)) continue;
        pick.push(o.id); used.set(o.id, (used.get(o.id) || 0) + 1);
        walk(i + 1, score + counts[C[i].id][o.id]);
        pick.pop(); used.set(o.id, used.get(o.id) - 1);
      }
    })(0, 0);
    let h = 2166136261;
    for (const ch of (q.id || '') + JSON.stringify(counts)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    const best = bests[(h >>> 0) % bests.length];
    // tie: this award could have gone another way with the same votes, so chance decided it
    const winners = C.map((c, i) => ({ category: c.id, label: c.label, award: c.award || `${c.label} Award`, icon: c.icon, prize: c.prize || q.prize || '', option: best[i], votes: counts[c.id][best[i]], tie: bests.some(b => b[i] !== best[i]) }));
    return { n, counts, winners };
  }

  // Anonymous Q&A: each phone keeps its own questions and upvotes in responses.ask[token] = { q: [{ id, text, ts }], up: [id] }.
  function qaList(byToken, qa) {
    const done = new Set((qa && qa.done) || []), hide = new Set((qa && qa.hidden) || []);
    const list = new Map();
    for (const a of Object.values(byToken || {})) for (const x of (a && a.q) || []) {
      if (x && x.id && x.text && !hide.has(x.id) && !list.has(x.id)) list.set(x.id, { id: String(x.id).slice(0, 24), text: clean(x.text, 140), ts: Number(x.ts) || 0, votes: 0, done: done.has(x.id) });
    }
    for (const a of Object.values(byToken || {})) for (const id of new Set((a && a.up) || [])) if (list.has(id)) list.get(id).votes++;
    return [...list.values()].sort((p, q) => (p.done - q.done) || (q.votes - p.votes) || (p.ts - q.ts));
  }

  // Tug of war: every phone is on team 0 or 1, decided by its anonymous token (about half and half).
  // responses.tug[token] = { id: round id, team, taps }. state.tug = { id, phase: countdown|go|done, at, goAt, final }.
  const teamOf = t => { let h = 7; for (const ch of String(t || '')) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h) % 2; };
  function tugState(byToken, tug) {
    const t = tug || { phase: 'ready' };
    const players = [0, 0], taps = [0, 0];
    for (const a of Object.values(byToken || {})) {
      if (!a) continue;
      const team = a.team === 1 ? 1 : 0;
      players[team]++;
      if (t.id && a.id === t.id) taps[team] += Math.max(0, Math.min(400, Number(a.taps) || 0));
    }
    return { ...t, players, taps: Array.isArray(t.final) ? t.final : taps };
  }

  // ---------- Last one standing: an elimination game on the phones ----------
  // slide = { type: 'elimination', title, subtitle, rounds: [round] }, one round after another:
  //   quiz:  { q, options: [text], answer: index, seconds: 15, source }   a wrong or no answer: out
  //   flip:  { q, sides: ['Debit', 'Credit'], seconds: 10 }               pick a side, then the coin decides
  //   tap:   { seconds: 5, cut: 1/3 }                                     the slowest third: out
  //   clock: { target: 3, seconds: 15, cut: .5 }                          stop a hidden stopwatch at 3 s: the furthest half out
  // Nobody goes out when a round would knock everyone out. One left: the winner. After the last round (or earlier, when
  // the presenter decides): a lottery among the survivors.
  // state.game = { id, phase: lobby|play|result|final|done, r, at, alive: [key], out: { key: round }, hist, res, winner, lotto }
  // responses.game[token] = { id, r, v, p, ts }: a phone's answer v to round r (r = -1: joined in the lobby), with its
  // secret player name p. Keys are the first 8 characters of the anonymous token. The winner's phone shows a check code
  // made from its full token: only that phone and the presenter can work it out, so nobody can claim the win falsely.
  const GAME_KINDS = { quiz: { seconds: 15 }, flip: { seconds: 10 }, tap: { seconds: 5, cut: 1 / 3 }, clock: { seconds: 15, cut: .5, target: 3 } };
  const GAME_INTRO = 3500;   // the round card and 3-2-1 before a round opens (ms)
  const gkey = t => String(t || '').slice(0, 8);
  const gameRounds = slide => ((slide && slide.rounds) || []).filter(r => r && GAME_KINDS[r.kind] && (r.kind !== 'quiz' || (Array.isArray(r.options) && r.options.length > 1)));
  const roundSecs = r => (Number(r && r.seconds) > 0 ? Number(r.seconds) : GAME_KINDS[(r && r.kind) || 'quiz'].seconds);
  const roundMs = r => GAME_INTRO + 1000 * roundSecs(r);
  const clockTarget = r => 1000 * (Number(r && r.target) > 0 ? Number(r.target) : GAME_KINDS.clock.target);
  // what everyone may see of a round: no correct answer
  const pubRound = r => { const { answer, ...x } = r; return x; };
  function gameCode(token, id) {
    let h = 5381;
    for (const ch of String(token) + '|' + String(id)) h = (Math.imul(h, 33) ^ ch.charCodeAt(0)) >>> 0;
    return String(1000 + (h % 9000));
  }
  function shuffle(list, rand) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = (rand() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function gameAnswers(g, byToken) {
    const ans = {};
    for (const [tok, a] of Object.entries(byToken || {})) {
      if (a && a.id === g.id && a.r === g.r && a.v != null && Number.isFinite(Number(a.v))) ans[gkey(tok)] = Number(a.v);
    }
    return ans;
  }
  // Who goes out in the round that just closed. Pure, so the server, the online version and the tests share it.
  function gameResolve(slide, g, byToken, rand = Math.random) {
    const r = gameRounds(slide)[g.r], alive = g.alive || [], ans = gameAnswers(g, byToken), n = alive.length;
    const has = k => k in ans;
    const res = { kind: r.kind, r: g.r, before: n, answered: alive.filter(has).length };
    let out = [];
    if (r.kind === 'quiz' || r.kind === 'flip') {
      const right = r.kind === 'quiz' ? Number(r.answer) || 0 : (rand() < .5 ? 0 : 1);
      res.ans = right;
      res.counts = Array.from({ length: r.kind === 'quiz' ? r.options.length : 2 }, (_, i) => alive.filter(k => ans[k] === i).length);
      out = alive.filter(k => ans[k] !== right);
    } else {
      // tap: more taps is better; clock: closer to the target is better. Phones that did not play go out first,
      // then the worst of the rest until the share is out. A tie with the last one through stays in.
      const target = clockTarget(r);
      const score = k => (r.kind === 'tap' ? ans[k] : -Math.abs(ans[k] - target));
      const cut = Math.min(.9, Math.max(0, Number(r.cut) >= 0 ? Number(r.cut) : GAME_KINDS[r.kind].cut));
      const played = alive.filter(has).sort((a, b) => score(b) - score(a));
      out = alive.filter(k => !has(k));
      const need = Math.floor(n * cut) - out.length;
      if (need > 0 && played.length) {
        const bar = score(played[Math.max(1, played.length - need) - 1]);
        out = out.concat(played.filter(k => score(k) < bar));
      }
      const gone = new Set(out), kept = played.filter(k => !gone.has(k));
      if (played.length) res.best = r.kind === 'tap' ? ans[played[0]] : ans[played[0]];
      if (kept.length) res.bar = r.kind === 'tap' ? ans[kept[kept.length - 1]] : Math.abs(ans[kept[kept.length - 1]] - target);
      if (r.kind === 'clock') res.target = target;
    }
    if (out.length >= n) { out = []; res.saved = true; }
    res.out = out.length; res.after = n - out.length;
    return { out, res };
  }
  // The presenter's actions: "open" (a new game: the lobby), "round:<id>:<r>" (the next round), "end:<id>:<r>" (close
  // the round, from the big screen's timer), "final:<id>" (the lottery), "win:<id>" (show the winner), "reset".
  // Returns the new state.game, null to remove it, or undefined when nothing changes (a double press, an old timer).
  function gameAct(config, state, word, now = Date.now(), rand = Math.random) {
    const st = stepAt(config, state.current), slide = st && st.kind === 'slide' ? st.slide : null;
    if (!slide || slide.type !== 'elimination') return undefined;
    const rounds = gameRounds(slide), g = state.game, by = (state.responses || {}).game || {};
    const [what, id, arg] = String(word || '').split(':');
    if (what === 'reset') return null;
    if (what === 'open') return g && g.phase === 'lobby' ? undefined : { id: 'g' + now.toString(36), phase: 'lobby', r: -1, at: now };
    if (!g || id !== g.id) return undefined;
    // The winner's secret name goes into the game itself: online, a phone only sees its own answers.
    const crown = k => {
      const t = Object.keys(by).find(x => gkey(x) === k && by[x] && by[x].id === g.id);
      return { winner: k, wp: cleanPlayer(t ? by[t].p : null) };
    };
    if (what === 'round' && (g.phase === 'lobby' || g.phase === 'result') && Number(arg) === g.r && g.r + 1 < rounds.length) {
      const alive = g.phase === 'lobby' ? [...new Set(Object.entries(by).filter(([, a]) => a && a.id === g.id).map(([t]) => gkey(t)))].sort() : g.alive;
      if (alive.length < 2) return undefined;
      return { ...g, phase: 'play', r: g.r + 1, at: now, alive, out: g.out || {}, hist: g.hist || [], roster: g.roster || alive.length, res: null };
    }
    if (what === 'end' && g.phase === 'play' && Number(arg) === g.r) {
      const { out, res } = gameResolve(slide, g, by, rand);
      const gone = new Set(out), outMap = { ...(g.out || {}) };
      out.forEach(k => { outMap[k] = g.r + 1; });
      const alive = g.alive.filter(k => !gone.has(k));
      return { ...g, phase: 'result', at: now, alive, out: outMap, res, hist: [...(g.hist || []), { r: g.r, kind: res.kind, before: res.before, after: res.after }], ...(alive.length === 1 ? crown(alive[0]) : {}) };
    }
    if (what === 'final' && g.phase === 'result' && g.alive.length > 1) {
      const winner = g.alive[(rand() * g.alive.length) | 0];
      // the names on the lottery reel: up to 16, the winner always among them
      const lotto = shuffle([winner, ...shuffle(g.alive.filter(k => k !== winner), rand).slice(0, 15)], rand);
      return { ...g, phase: 'final', at: now, ...crown(winner), lotto };
    }
    if (what === 'win' && (g.phase === 'final' || (g.phase === 'result' && g.alive.length === 1))) return { ...g, phase: 'done', at: now, ...(g.winner && g.wp ? {} : crown(g.winner || g.alive[0])) };
    return undefined;
  }
  // The presenter's H key on the game: what it does next, and the label for the buttons.
  function gameNext(s) {
    const g = s && s.game;
    if (!g) return null;
    if (!g.id || g.phase === 'done') return { word: 'open', label: g.id ? 'Play again' : 'Open the game lobby' };
    if (g.phase === 'lobby') return { word: `round:${g.id}:-1`, label: 'Start round 1', wait: (g.joined || 0) < 2 };
    if (g.phase === 'play') return { word: `end:${g.id}:${g.r}`, label: 'Close this round now' };
    if (g.phase === 'final' || g.aliveN === 1) return { word: `win:${g.id}`, label: 'Show the winner' };
    if (g.r + 1 < g.roundsTotal) return { word: `round:${g.id}:${g.r}`, label: `Start round ${g.r + 2}` };
    return { word: `final:${g.id}`, label: 'Lottery final' };
  }
  // L: straight to the lottery among everyone still in (between rounds)
  const gameLottery = s => { const g = s && s.game; return g && g.phase === 'result' && g.aliveN > 1 ? { word: `final:${g.id}`, label: 'Lottery final now' } : null; };
  function gameWinnerCode(state) {
    const g = state && state.game;
    if (!g || !g.winner) return '';
    const tok = Object.keys((state.responses || {}).game || {}).find(t => gkey(t) === g.winner);
    return tok ? gameCode(tok, g.id) : '';
  }
  function gameView(slide, g, byToken) {
    const rounds = gameRounds(slide), by = byToken || {};
    const v = { roundsTotal: rounds.length, phase: 'ready' };
    if (!g || !g.id) return v;
    const names = {};
    for (const [t, a] of Object.entries(by)) if (a && a.id === g.id) names[gkey(t)] = cleanPlayer(a.p);
    Object.assign(v, { id: g.id, phase: g.phase, r: g.r, at: g.at });
    if (g.phase === 'lobby') {
      const keys = Object.keys(names).sort();
      return { ...v, joined: keys.length, list: keys.slice(0, 150).map(k => ({ k, p: names[k] })) };
    }
    const r = rounds[g.r], alive = g.alive || [], out = g.out || {};
    Object.assign(v, {
      round: r ? pubRound(r) : null, kind: r ? r.kind : '', secs: r ? roundSecs(r) : 0, introMs: GAME_INTRO, roundMs: r ? roundMs(r) : 0,
      target: r && r.kind === 'clock' ? clockTarget(r) : undefined,
      alive, aliveN: alive.length, roster: g.roster || alive.length, out, hist: g.hist || [],
      list: [...alive, ...Object.keys(out)].sort().slice(0, 150).map(k => ({ k, p: names[k] || cleanPlayer(null), out: out[k] || 0 })),
    });
    if (g.phase === 'play') {
      const ans = gameAnswers(g, by);
      v.answered = alive.filter(k => k in ans).length;
      if (r && r.kind === 'tap') v.taps = alive.reduce((t, k) => t + (ans[k] || 0), 0);
    } else v.res = g.res || null;
    if (g.winner && (g.phase === 'final' || g.phase === 'done')) { v.winner = g.winner; v.wp = names[g.winner] || cleanPlayer(g.wp); v.lotto = (g.lotto || []).map(k => ({ k, p: names[k] || cleanPlayer(null) })); }
    return v;
  }

  // Kudos wall: responses.kudos[token] = { list: [{ id, to, text, kind, ts }] }; the presenter can hide cards.
  function kudosList(byToken, hidden) {
    const hide = new Set(hidden || []), out = [];
    for (const a of Object.values(byToken || {})) for (const k of (a && a.list) || []) {
      if (k && k.id && k.text && !hide.has(k.id)) out.push({ id: String(k.id).slice(0, 24), to: clean(k.to, 40), text: clean(k.text, 140), kind: clean(k.kind, 12), ts: Number(k.ts) || 0 });
    }
    return out.sort((p, q) => q.ts - p.ts);
  }

  // Improvement Awards: after each improvement presentation, phones rate it 1-5 on a few criteria.
  // responses[qi][token] = { ratings: { [criterion]: 1-5 }, ts }. There is no total and no ranking: the results
  // show each improvement's strengths side by side, and each improvement gets two category awards.
  const DEFAULT_CRITERIA = [
    { id: 'impact', label: 'Business Impact', icon: 'help:target', award: 'Business Impact Award' },
    { id: 'efficiency', label: 'Efficiency', icon: 'help:boost', award: 'Efficiency Award' },
    { id: 'innovation', label: 'Innovation', icon: 'help:spark', award: 'Innovation Award' },
    { id: 'collaboration', label: 'Collaboration', icon: 'help:team', award: 'Collaboration Award' },
    { id: 'inspiration', label: 'Inspiration', icon: 'help:heart', award: 'Inspiration Award' },
  ];
  // One-tap mode (simplest for the room): the question has "options", one per quality, and every phone taps the one
  // that stands out most. Otherwise phones rate every criterion from 1 to 5.
  const isPick = q => !!(q && q.type === 'rate' && Array.isArray(q.options) && q.options.length);
  const criteriaOf = (config, q) => isPick(q) ? q.options : (q && q.criteria) || (config && config.criteria) || DEFAULT_CRITERIA;
  // only whole scores from 1 to 5 for the known criteria; a rating counts when every criterion has one
  function cleanRatings(criteria, r) {
    const out = {};
    for (const c of criteria) { const v = Number(r && r[c.id]); if (Number.isInteger(v) && v >= 1 && v <= 5) out[c.id] = v; }
    return Object.keys(out).length === criteria.length ? out : null;
  }
  function analyseRate(config, q, byToken) {
    const criteria = criteriaOf(config, q), sum = {}, cnt = {};
    let n = 0;
    if (isPick(q)) {
      // one tap per phone: the share of the votes for each quality
      for (const a of Object.values(byToken || {})) if (a && criteria.some(c => c.id === a.option)) { n++; cnt[a.option] = (cnt[a.option] || 0) + 1; }
      const share = Object.fromEntries(criteria.map(c => [c.id, n ? +((cnt[c.id] || 0) / n).toFixed(4) : null]));
      return { n, pick: true, share, counts: Object.fromEntries(criteria.map(c => [c.id, cnt[c.id] || 0])), avg: {} };
    }
    for (const a of Object.values(byToken || {})) {
      const r = a && cleanRatings(criteria, a.ratings);
      if (!r) continue;
      n++;
      for (const c of criteria) { sum[c.id] = (sum[c.id] || 0) + r[c.id]; cnt[c.id] = (cnt[c.id] || 0) + 1; }
    }
    const avg = Object.fromEntries(criteria.map(c => [c.id, cnt[c.id] ? +(sum[c.id] / cnt[c.id]).toFixed(2) : null]));
    return { n, avg };
  }
  // every rating question in the order of the show, with its results so far
  function rateList(config, state) {
    const Q = config.questions, order = steps(config).filter(st => st.kind === 'question' && Q[st.qi].type === 'rate').map(st => st.qi);
    Q.forEach((q, i) => { if (q.type === 'rate' && !order.includes(i)) order.push(i); });
    return order.map((qi, k) => {
      const q = Q[qi];
      return { qi, id: q.id, k, title: q.title, presenter: q.presenter || '', team: q.team || '', idea: q.idea || '', ...analyseRate(config, q, (state.responses || {})[qi]) };
    });
  }
  // Two category awards per improvement: its criteria furthest above its own average. Where possible every award
  // goes to one improvement only (with two improvements and five criteria, all four awards differ).
  function rateAwards(config, state) {
    const list = rateList(config, state), criteria = criteriaOf(config, list[0] && config.questions[list[0].qi]);
    const rated = list.filter(x => x.n > 0);
    if (list[0] && isPick(config.questions[list[0].qi])) {
      // One award each, all different where possible: the assignment of qualities to improvements with the
      // highest total share of votes (so every improvement gets the award of its strongest point, unless two share
      // the same strongest point; then the one where it stood out more keeps it).
      const award = (x, c) => ({ id: c.id, label: c.label, award: c.award || `${c.label} Award`, icon: c.icon, share: x.share[c.id] || 0 });
      let best = null;
      const walk = (i, used, pick, total) => {
        if (i === rated.length) { if (!best || total > best.total + 1e-9) best = { total, pick: [...pick] }; return; }
        for (const c of criteria) {
          if (used.has(c.id) && rated.length <= criteria.length) continue;
          used.add(c.id); pick.push(c); walk(i + 1, used, pick, total + (rated[i].share[c.id] || 0)); pick.pop(); used.delete(c.id);
        }
      };
      if (rated.length && rated.length <= 6) walk(0, new Set(), [], 0);
      const got = new Map((best ? best.pick : []).map((c, i) => [rated[i].qi, [award(rated[i], c)]]));
      return { criteria, pick: true, list: list.map(x => ({ ...x, awards: got.get(x.qi) || [] })) };
    }
    const cap = rated.length ? Math.ceil((2 * rated.length) / criteria.length) : 1;
    const cand = [];
    for (const x of rated) {
      const vals = criteria.map(c => x.avg[c.id]).filter(v => v != null);
      x.mean = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
      for (const c of criteria) if (x.avg[c.id] != null) cand.push({ x, c, rel: x.avg[c.id] - x.mean, score: x.avg[c.id] });
    }
    cand.sort((a, b) => (b.rel - a.rel) || (b.score - a.score) || (a.x.k - b.x.k));
    const got = new Map(), used = {};
    for (const { x, c, rel, score } of cand) {
      const mine = got.get(x.qi) || [];
      if (mine.length >= 2 || (used[c.id] || 0) >= cap) continue;
      mine.push({ id: c.id, label: c.label, award: c.award || `${c.label} Award`, icon: c.icon, score: +score.toFixed(1), rel: +rel.toFixed(2) });
      got.set(x.qi, mine); used[c.id] = (used[c.id] || 0) + 1;
    }
    return { criteria, list: list.map(x => ({ ...x, awards: got.get(x.qi) || [] })) };
  }

  // Everything worth keeping after the event, for the downloadable summary.
  function summary(config, state) {
    const Q = config.questions;
    return {
      team: config.team, event: config.event, at: Date.now(),
      participants: new Set(Object.entries(state.responses || {}).filter(([k]) => k !== 'ask').flatMap(([, r]) => Object.keys(r || {}))).size,
      questions: Q.map((q, i) => ({ id: q.id, title: q.title, type: q.type || 'poll', group: groupOf(q), pledge: q.pledge, sentence: q.sentence, options: q.options || [], presenter: q.presenter, team: q.team, ...analyse(q, (state.responses || {})[i], state.hidden), ...(q.type === 'rate' ? { rate: analyseRate(config, q, (state.responses || {})[i]) } : {}), ...(isCatAward(q) ? catSummary(q, (state.responses || {})[i]) : {}) })),
      improvements: Q.some(q => q.type === 'rate') ? rateAwards(config, state) : null,
      qa: qaList((state.responses || {}).ask, state.qa),
      kudos: kudosList((state.responses || {}).kudos, state.kudosHidden),
      game: state.game && state.game.hist ? { rounds: state.game.hist, players: state.game.roster, winner: state.game.phase === 'done' ? playerName(((((state.responses || {}).game) || {})[Object.keys((state.responses || {}).game || {}).find(t => gkey(t) === state.game.winner)] || {}).p) : null } : null,
      timing: clockTiming(config, state),
      tug: state.tug && state.tug.final ? { teams: ((config.show || []).find(st => st.type === 'tug') || {}).teams || ['Debit', 'Credit'], final: state.tug.final } : null,
    };
  }
  // the category vote in the summary: its ballots count as its responses
  const catSummary = (q, byToken) => { const cats = analyseCats(q, byToken); return { categories: q.categories, cats, stats: { n: cats.n, top: null } }; };
  const clampIndex = (config, i) => Math.max(0, Math.min(lastIndex(config), Number(i) || 0));
  const stepAt = (config, i) => steps(config)[clampIndex(config, i)];
  const qiAt = (config, i) => { const st = stepAt(config, i); return st && st.kind === 'question' ? st.qi : -1; };
  const navLabel = (config, st) => st.nav || (st.kind === 'question' ? 'Q' + (st.qi + 1)
    : st.kind === 'slide' ? (st.slide.title || st.slide.type) : { lobby: 'Lobby', recap: 'Recap', roadmap: 'Road ahead', finale: 'Finale' }[st.kind]);

  // Timer: entering an unrevealed question starts a countdown (state.timerEnd); revealedQ marks revealed questions.
  const timerMs = (config, q) => 1000 * (q && q.timer != null ? q.timer : (config.timer || 0));
  function enter(config, state, index, now = Date.now()) {
    const from = state.current;
    state.current = clampIndex(config, index);
    const qi = qiAt(config, state.current), q = config.questions[qi];
    const revealed = !!(state.revealedQ || {})[qi];
    state.timerEnd = q && !revealed && timerMs(config, q) ? now + timerMs(config, q) : 0;
    clockMove(config, state, from, now);
  }

  // ---------- Timekeeper ----------
  // The plan: minutes per chapter of the main show, taken from the agenda (one item per chapter, in order, with
  // "10 min" in its time or "minutes": 10), or "schedule": [10, 5, ...] in the content. "timekeeper": false hides it.
  // state.clock = { t0, at: { [chapter]: ms } }: t0 is when the show started, at[k] when chapter k was first reached.
  // The clock starts when the show leaves its first screen (or with T). The part on the clock is the furthest chapter
  // reached, so going back to show something again changes nothing, and a peek ahead of under a minute is forgotten.
  const PEEK_MS = 60000, planCache = new WeakMap();
  function plan(config) {
    if (planCache.has(config)) return planCache.get(config);
    const names = steps(config).chapters || [];
    let mins = Array.isArray(config.schedule) ? config.schedule.map(Number) : null;
    if (!mins) {
      const ag = (config.show || []).find(st => st && st.type === 'agenda' && Array.isArray(st.items));
      const m = it => Number(it && it.minutes) || Number((String((it && it.time) || '').match(/(\d+(?:[.,]\d+)?)\s*min/i) || [])[1]?.replace(',', '.'));
      if (ag && ag.items.length === names.length) mins = ag.items.map(m);
    }
    let out = null;
    if (config.timekeeper !== false && names.length && mins && mins.length === names.length && mins.every(x => x > 0)) {
      let acc = 0;
      const starts = mins.map(x => { const st = acc; acc += x; return st; });
      out = { names, mins, starts, total: acc };
    }
    planCache.set(config, out);
    return out;
  }
  // a fresh clock that says "on time" for chapter k right now
  const clockAt = (p, k, now) => ({ t0: now - p.starts[k] * 60000, at: { [k]: now } });
  function clockMove(config, state, from, now) {
    const p = plan(config), ch = stepAt(config, state.current).chapter ?? -1;
    if (!p || ch < 0) return;
    if (!state.clock) {
      if (from === 0 && state.current !== 0) state.clock = clockAt(p, ch, now);
      return;
    }
    const at = { ...state.clock.at };
    for (const k of Object.keys(at)) if (Number(k) > ch && now - at[k] < PEEK_MS) delete at[k];
    const top = Math.max(-1, ...Object.keys(at).map(Number));
    if (ch > top) at[ch] = now;
    state.clock = { ...state.clock, at };
  }
  // The presenter's T: "start" (only when not running), "restart" (on time from the part on screen), "reset".
  // Returns the new clock, null to remove it, or undefined when nothing changes.
  function clockAct(config, state, word, now = Date.now()) {
    const p = plan(config), ch = stepAt(config, state.current).chapter ?? -1;
    if (!p) return undefined;
    if (word === 'reset') return null;
    if (ch < 0) return undefined;
    if (word === 'start') return state.clock ? undefined : clockAt(p, ch, now);
    if (word === 'restart') return clockAt(p, ch, now);
    return undefined;
  }
  // What the screens need; they tick it themselves with clockInfo. "now" lets them correct for a clock that is off.
  function clockView(config, state, now) {
    const p = plan(config);
    if (!p) return undefined;
    const c = state.clock, base = { names: p.names, mins: p.mins, starts: p.starts, total: p.total, now };
    if (!c || !c.at) return { ...base, on: false };
    const k = Math.max(...Object.keys(c.at).map(Number));
    return { ...base, on: true, t0: c.t0, at: c.at, k, start: c.at[k] };
  }
  // t: the current time on the state's clock. left < 0 means over; delay > 0 means behind the plan.
  function clockInfo(cv, t) {
    if (!cv || !cv.on) return null;
    const k = cv.k, budget = cv.mins[k] * 60000, used = Math.max(0, t - cv.start), total = cv.total * 60000;
    const delay = cv.start - (cv.t0 + cv.starts[k] * 60000) + Math.max(0, used - budget);
    const elapsed = Math.max(0, t - cv.t0);
    return { k, name: cv.names[k], budget, used, left: budget - used, delay, elapsed, total, hourLeft: total - elapsed };
  }
  // how long each part really took, for the results download
  function clockTiming(config, state, now = Date.now()) {
    const p = plan(config), c = state.clock;
    if (!p || !c || !c.at) return null;
    const ks = Object.keys(c.at).map(Number).sort((a, b) => a - b);
    return { total: p.total, started: c.t0, parts: p.names.map((name, k) => {
      const i = ks.indexOf(k), end = i < 0 ? null : i + 1 < ks.length ? c.at[ks[i + 1]] : now;
      return { name, planned: p.mins[k], actual: i < 0 ? null : Math.round((end - c.at[k]) / 6000) / 10 };
    }) };
  }

  function publicState(config, state, extra = {}) {
    const Q = config.questions, S = steps(config);
    const now = extra.now || Date.now();
    const index = clampIndex(config, state.current);
    const step = S[index], qi = step.kind === 'question' ? step.qi : -1, q = Q[qi];
    const revealed = !q || !!(state.revealedQ || {})[qi];
    const nextI = nextIndex(config, index), nextStep = nextI !== index ? S[nextI] : null;
    const num = q ? numbering(config, qi) : { group: '', qn: 0, qtotal: 0 };
    const { no: stepNo, total: stepTotal } = partPos(config, index);
    const base = {
      team: config.team, event: config.event, holidayDate: config.holidayDate, countdown: config.countdown,
      reactions: config.reactions, ticker: config.ticker || [],
      index, qi, total: Q.filter(x => groupOf(x) === 'main').length, stepCount: S.length, stepNo, stepTotal, nav: navLabel(config, step),
      qn: num.qn, qtotal: num.qtotal, group: num.group, extra: step.extra, part: step.part, partLabel: step.part ? partLabel(config, step.part) : '',
      notes: step.notes || '', next: nextStep ? navLabel(config, nextStep) : '',
      chapters: S.chapters || [], chapter: step.chapter ?? -1,
      revealed, clock: clockView(config, state, now),
      timeLeft: q && !revealed && state.timerEnd ? Math.max(0, state.timerEnd - now) : 0,
      timerTotal: timerMs(config, q),
      ...extra,
    };
    delete base.now;
    const participants = new Set(Object.values(state.responses || {}).flatMap(r => Object.keys(r || {}))).size;
    if (step.kind === 'lobby') return { ...base, stage: 'lobby', lobby: config.lobby, participants };
    if (step.kind === 'slide') {
      // a "nominees" slide shows the candidates of the award vote it names
      const aw = step.slide.type === 'nominees' ? Q.find(x => x.id === step.slide.question) || Q.find(x => x.type === 'award') : null;
      const type = step.slide.type;
      // the improvements to meet, the one presenting now, and the category awards
      const rates = ['nominees', 'presenting', 'awards'].includes(type) && Q.some(x => x.type === 'rate') ? rateAwards(config, state) : null;
      const nomineesRate = rates && type === 'nominees' && !aw ? rates.list.map(x => ({ id: x.id, label: x.title, team: [x.presenter, x.team].filter(Boolean).join(' · '), idea: x.idea })) : undefined;
      const presenting = rates && type === 'presenting' ? (rates.list.find(x => x.id === step.slide.question) || rates.list[0]) : undefined;
      const qa = type === 'qa' ? qaList((state.responses || {}).ask, state.qa) : undefined;
      const tug = type === 'tug' ? tugState((state.responses || {}).tug, state.tug) : undefined;
      const kudos = type === 'kudos' ? kudosList((state.responses || {}).kudos, state.kudosHidden) : undefined;
      // the elimination game: no correct answers leave before their round is over
      const game = type === 'elimination' ? gameView(step.slide, state.game, (state.responses || {}).game) : undefined;
      const slide = game ? { ...step.slide, rounds: gameRounds(step.slide).map(pubRound) } : step.slide;
      return { ...base, stage: 'slide', slide, game, nominees: aw ? aw.options : nomineesRate, awardCats: isCatAward(aw) ? aw.categories : undefined, qa, tug, kudos, participants,
        ...(presenting ? { presenting: { ...presenting, of: rates.list.length, criteria: rates.criteria } } : {}),
        ...(rates && type === 'awards' ? { awards: rates } : {}),
        ...(type === 'film' ? { film: state.film || null } : {}) };
    }
    if (step.kind !== 'question') {
      const items = Q.map((q, i) => groupOf(q) !== 'main' ? null : ({ title: q.title, options: q.options, pledge: q.pledge, ...analyse(q, state.responses[i], state.hidden) })).filter(Boolean);
      // a timeline step can show the same roadmap in another style ("style" on the step), to compare or swap the two
      const roadmap = step.style ? { ...(config.roadmap || {}), style: step.style } : config.roadmap || {};
      return { ...base, stage: step.kind, recap: config.recap || {}, roadmap, finale: config.finale || {}, items, participants };
    }
    const ci = q.compareWith ? Q.findIndex(x => x.id === q.compareWith) : -1;
    if (isCatAward(q)) {
      const cats = analyseCats(q, state.responses[qi]);
      return { ...base, stage: 'question', question: q, counts: {}, words: {}, stats: { n: cats.n }, takeaway: null, recent: [], cats };
    }
    if (q.type === 'rate') {
      const all = rateAwards(config, state), me = all.list.find(x => x.qi === qi);
      return { ...base, stage: 'question', question: q, counts: {}, words: {}, stats: { n: me ? me.n : 0 }, takeaway: null, recent: [],
        rate: { criteria: all.criteria, list: all.list, current: qi, n: me ? me.n : 0, pick: !!all.pick } };
    }
    return {
      ...base, stage: 'question', question: q,
      ...analyse(q, state.responses[qi], state.hidden),
      recent: recentWords(state.responses[qi], state.hidden),
      compare: ci >= 0 ? { label: q.compareLabel || 'Before', ...analyse(Q[ci], state.responses[ci], state.hidden).stats } : null,
    };
  }

  return { norm, clean, analyse, analyseRate, cleanRatings, criteriaOf, isPick, isCatAward, cleanPicks, presentersOf, faceKey, analyseCats, AWARD_STEP_MS, rateList, rateAwards, DEFAULT_CRITERIA, publicState, enter, clockAct, clockInfo, clockPlan: plan, steps, lastIndex, nextIndex, prevIndex, firstExtra, firstPart, partPos, partLabel, qiAt, navLabel, numbering, qaList, summary, teamOf, tugState, kudosList, gkey, gameCode, gameRounds, gameResolve, gameAct, gameNext, gameLottery, gameWinnerCode, GAME_INTRO, makePlayer, cleanPlayer, playerName, ADJ, NOUN };
});
