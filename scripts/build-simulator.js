// Builds the simulator page: the presenter screen, live phones and a control panel on one page.
// It embeds the app bundle from dist/mood-pulse.html, so run build:artifact first (npm run build:sim does both).
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'dist', 'mood-pulse.html'), 'utf8')
  .replace(/<link rel="artifact-thumbnail"[^>]*>\n?/, '');
const tpl = fs.readFileSync(path.join(root, 'simulator', 'simulator.html'), 'utf8');
const json = JSON.stringify(app).replace(/</g, '\\u003c');
// A private build (not for the public website) carries the films from media/ inline, for testing them in the simulator.
const PUBLIC = process.env.PULSE_PUBLIC === '1';
const mediaDir = path.join(root, 'media');
const media = {};
if (!PUBLIC && fs.existsSync(mediaDir)) for (const f of fs.readdirSync(mediaDir)) if (/^[a-z0-9-]{1,40}\.html$/.test(f)) media[f.slice(0, -5)] = fs.readFileSync(path.join(mediaDir, f), 'utf8');
const mediaTag = Object.keys(media).length ? `<script type="application/json" id="media-src">${JSON.stringify(media).replace(/</g, '\\u003c')}</script>\n` : '';
const html = tpl.replace('__APP_JSON__', () => json).replace('<script type="application/json" id="app-src">', () => mediaTag + '<script type="application/json" id="app-src">');
const thumb = fs.existsSync(path.join(root, 'dist', 'sim-thumb.png')) ? '\n<link rel="artifact-thumbnail" href="sim-thumb.png">' : '';
const out = html.replace('<title>Pulse Simulator</title>', '<title>Pulse Simulator</title>' + thumb);
fs.writeFileSync(path.join(root, 'dist', 'simulator.html'), out);
console.log(`dist/simulator.html (${(out.length / 1024).toFixed(0)} KB)`);
