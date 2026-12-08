// Builds the public GitHub Pages site into docs/. The pages hold the app only, never the content:
//   index.html      landing page
//   presenter.html  presenter screen: asks for the presenter key, then loads the content from Supabase
//                   (presenter.html#notes is the presenter view with speaker notes, also the phone remote)
//   phone.html      phone view: loads the poll questions with the join code that the QR code carries
//   simulator.html  presenter screen + phones + control panel, after the presenter key
//   vendor/         supabase-js, hosted alongside so the day does not depend on a CDN
// Every page tells search engines not to index it. The content itself is uploaded separately with
// `npm run content:push` (see scripts/content.js). The Supabase URL and anon key are public by design.
// Usage: PAGES_URL=https://<user>.github.io/<repo>/ node scripts/build-pages.js
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const QRCode = require('qrcode');

// A QR code as inline SVG (for the phone remote card on the landing page; the link holds no secret).
function qrSvg(text) {
  const q = QRCode.create(text, { errorCorrectionLevel: 'M' }), n = q.modules.size, d = q.modules.data;
  let p = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (d[r * n + c]) p += `M${c} ${r}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n} ${n}" role="img" aria-label="QR code for the phone remote"><path d="${p}" fill="#0b0b3b" shape-rendering="crispEdges"/></svg>`;
}

const root = path.join(__dirname, '..');
const pagesUrl = (process.env.PAGES_URL || 'https://pietjepizza.github.io/yearend/').replace(/\/?$/, '/');
const out = path.join(root, 'docs');
const LIVE = {
  url: process.env.SUPABASE_URL || 'https://evdtpvbacpibeasrczhu.supabase.co',
  key: process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV2ZHRwdmJhY3BpYmVhc3Jjemh1Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ5Nzc0ODgsImV4cCI6MjExMDU1MzQ4OH0.SfKzou_Ogcsroj9EpOgB7yBhvd6tNyYGm8Lqiu7EZAQ',
};

// 1) the app bundle without content, and the simulator around it
execFileSync('node', [path.join(__dirname, 'build-artifact.js')], { env: { ...process.env, PULSE_PUBLIC: '1' }, stdio: 'inherit' });
execFileSync('node', [path.join(__dirname, 'build-simulator.js')], { env: { ...process.env, PULSE_PUBLIC: '1' }, stdio: 'inherit' });
const app = fs.readFileSync(path.join(root, 'dist', 'mood-pulse.html'), 'utf8');
const sim = fs.readFileSync(path.join(root, 'dist', 'simulator.html'), 'utf8').replace(/<link rel="artifact-thumbnail"[^>]*>\n?/, '');

// The bundles are page fragments (claude.ai adds the document skeleton); wrap them for a plain web host.
const inline = p => `<script>\n${fs.readFileSync(path.join(root, p), 'utf8')}\n</script>`;
const page = (body, { live, simLock } = {}) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
<meta name="referrer" content="no-referrer">
<meta name="theme-color" content="#10069f">
<style>[hidden]{display:none!important}</style>
${live ? `<script src="vendor/supabase.js"></script>
<script>window.PULSE_LIVE=${JSON.stringify(live)};</script>
${inline('public/backend-supabase.js')}` : ''}
${simLock ? `<script>window.PULSE_SIM_LOCK=${JSON.stringify(simLock)};</script>
${inline('public/lock.js')}` : ''}
</head>
<body>
${body}
</body>
</html>
`;

fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'simulator.html'), page(sim, { simLock: LIVE }));
fs.writeFileSync(path.join(out, 'presenter.html'), page(app, { live: { ...LIVE, role: 'host' } }));
fs.writeFileSync(path.join(out, 'phone.html'), page(app, { live: { ...LIVE, role: 'phone' } }));
const vendor = path.join(out, 'vendor'), umd = path.join(root, 'node_modules', '@supabase', 'supabase-js', 'dist', 'umd');
fs.mkdirSync(vendor, { recursive: true });
for (const f of fs.readdirSync(umd)) if (f.endsWith('.js')) fs.copyFileSync(path.join(umd, f), path.join(vendor, f));
fs.writeFileSync(path.join(vendor, 'LICENSE-supabase-js.txt'), 'supabase-js is MIT licensed: https://github.com/supabase/supabase-js/blob/master/LICENSE\n');
fs.writeFileSync(path.join(out, 'index.html'), page(fs.readFileSync(path.join(root, 'simulator', 'landing.html'), 'utf8').replace('<!-- REMOTE_QR -->', qrSvg(pagesUrl + 'presenter.html#notes'))));
fs.writeFileSync(path.join(out, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
fs.writeFileSync(path.join(out, '.nojekyll'), '');

// 2) safety net: no text from the private content may end up in the public pages
const privateFile = path.join(root, 'questions.json');
if (fs.existsSync(privateFile)) {
  const cfg = JSON.parse(fs.readFileSync(privateFile, 'utf8'));
  const texts = new Set();
  const collect = v => {
    if (typeof v === 'string') { if (v.length >= 12 && !/^\[.*\]$/.test(v)) texts.add(v); }
    else if (Array.isArray(v)) v.forEach(collect);
    else if (v && typeof v === 'object') Object.values(v).forEach(collect);
  };
  collect({ show: cfg.show, backup: cfg.backup, roadmap: cfg.roadmap, questions: cfg.questions, spareQuestions: cfg.spareQuestions, recap: cfg.recap, finale: cfg.finale, countdown: cfg.countdown });
  // texts that are also defaults in the app code itself (such as "The road ahead") are not content leaks
  const code = ['public', 'artifact'].flatMap(d => fs.readdirSync(path.join(root, d)).filter(f => /\.(js|css)$/.test(f)).map(f => fs.readFileSync(path.join(root, d, f), 'utf8'))).join('\n');
  for (const t of [...texts]) if (code.includes(t)) texts.delete(t);
  const leaks = [];
  for (const f of ['index.html', 'presenter.html', 'phone.html', 'simulator.html']) {
    const html = fs.readFileSync(path.join(out, f), 'utf8');
    for (const t of texts) if (html.includes(t) || html.includes(JSON.stringify(t).slice(1, -1))) leaks.push(`${f}: ${t.slice(0, 60)}`);
  }
  // the films in media/ are private too: their title, description and a slice of their code must not be in docs/
  const mediaDir = path.join(root, 'media');
  if (fs.existsSync(mediaDir)) for (const f of fs.readdirSync(mediaDir).filter(f => f.endsWith('.html'))) {
    const m = fs.readFileSync(path.join(mediaDir, f), 'utf8');
    const marks = [(/<title>([^<]{8,})<\/title>/.exec(m) || [])[1], (/name="description" content="([^"]{12,})"/.exec(m) || [])[1], m.slice(Math.floor(m.length / 2), Math.floor(m.length / 2) + 80)].filter(Boolean);
    for (const doc of ['index.html', 'presenter.html', 'phone.html', 'simulator.html']) {
      const html = fs.readFileSync(path.join(out, doc), 'utf8');
      for (const t of marks) if (html.includes(t)) leaks.push(`${doc}: media/${f} (${t.slice(0, 40)})`);
    }
  }
  // People's names (the improvements' presenters, the new joiners) are short, so the check above skips them, and
  // they must never count as "app defaults": look for each as a whole word in docs/ and in every public source file.
  const Core = require(path.join(root, 'public', 'core.js'));
  const names = new Set();
  const people = [...(cfg.questions || []), ...(cfg.spareQuestions || [])].flatMap(q => (q.options || []).flatMap(o => Core.presentersOf(o)))
    .concat([...(cfg.show || []), ...(cfg.backup || [])].flatMap(st => ((st.slide || st).people || []).map(p => p && p.name)));
  for (const n of people) if (n && !/^\[.*\]$/.test(n)) String(n).split(/\s+/).filter(w => w.length >= 3).forEach(w => names.add(w));
  const publicFiles = ['index.html', 'presenter.html', 'phone.html', 'simulator.html'].map(f => path.join(out, f))
    .concat(['public', 'artifact', 'scripts', 'simulator'].flatMap(d => fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d)).filter(f => /\.(js|css|html)$/.test(f)).map(f => path.join(root, d, f)) : []))
    .concat(['README.md', 'questions.example.json'].map(f => path.join(root, f)).filter(f => fs.existsSync(f)));
  for (const f of publicFiles) {
    const txt = fs.readFileSync(f, 'utf8');
    for (const n of names) if (new RegExp(`(^|[^\\p{L}])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^\\p{L}])`, 'iu').test(txt)) leaks.push(`${path.relative(root, f)}: a name from the private content`);
  }
  if (leaks.length) { console.error('Private content found in the public pages:\n  ' + leaks.slice(0, 20).join('\n  ')); process.exit(1); }
  console.log(`checked: none of ${texts.size} private texts and ${names.size} names appear in docs/ or the public code`);
}
console.log(`docs/ written for ${pagesUrl}`);
