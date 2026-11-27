import { Regex, exec } from './src/match.js';
import { RegexError } from './src/parser.js';
import { EXAMPLES } from './examples.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
$('ex').innerHTML = EXAMPLES.map((e, i) => `<option value="${i}">${e.name}</option>`).join('');

function spark(counts) {
  const c = $('spark'), x = c.getContext('2d'), w = c.width, h = c.height; x.clearRect(0, 0, w, h);
  if (!counts.length) return;
  const max = Math.max(...counts, 1), bw = Math.max(2, Math.min(14, w / counts.length));
  const cs = getComputedStyle(document.documentElement);
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, cs.getPropertyValue('--a')); g.addColorStop(1, cs.getPropertyValue('--b'));
  x.fillStyle = g;
  counts.slice(0, Math.floor(w / bw)).forEach((n, i) => { const bh = (n / max) * (h - 8); x.beginPath(); x.roundRect(i * bw, h - bh, bw - 1, bh, 2); x.fill(); });
}

function update() {
  const text = $('txt').value; $('err').textContent = '';
  let re; try { re = new Regex($('re').value); } catch (e) {
    if (!(e instanceof RegexError)) throw e;
    $('err').textContent = e.message; $('mirror').innerHTML = esc(text); $('list').innerHTML = '<div class="none">Fix the pattern to see matches.</div>'; ['k1', 'k2', 'k3'].forEach((k) => ($(k).textContent = '0')); spark([]); return;
  }
  const ms = re.matchAll(text).filter((m) => m.end > m.index || ms0(m));
  function ms0() { return false; }
  let html = '', at = 0;
  for (const m of ms) { html += esc(text.slice(at, m.index)) + '<mark>' + esc(text.slice(m.index, m.end)) + '</mark>'; at = m.end; }
  $('mirror').innerHTML = html + esc(text.slice(at)) + '\n';
  const counts = []; if (ms.length) exec(re.prog, text, ms[0].index, (p, n) => { if (counts.length < 400) counts.push(n); }); else exec(re.prog, text, 0, (p, n) => { if (counts.length < 400) counts.push(n); });
  $('k1').textContent = ms.length; $('k2').textContent = re.stateCount; $('k3').textContent = counts.length ? Math.max(...counts) : 0;
  $('list').innerHTML = ms.length ? ms.slice(0, 50).map((m) => `<div class="m"><i>@${m.index}</i> ${esc(m.text)}${m.groups.map((g, i) => `<br><i>$${i + 1}</i> <u>${g === null ? 'null' : esc(g)}</u>`).join('')}</div>`).join('') : '<div class="none">No matches.</div>';
  spark(counts);
}
$('re').oninput = $('txt').oninput = update;
$('txt').onscroll = () => { $('mirror').scrollTop = $('txt').scrollTop; };
$('ex').onchange = () => { const e = EXAMPLES[$('ex').value]; $('re').value = e.re; $('txt').value = e.text; update(); };
$('theme').onclick = () => { const d = document.documentElement; d.dataset.theme = d.dataset.theme === 'dark' ? 'light' : 'dark'; update(); };
if (matchMedia('(prefers-color-scheme: dark)').matches) document.documentElement.dataset.theme = 'dark';
$('ex').onchange(); window.__ready = true;
