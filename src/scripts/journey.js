/* Visitor journey. Runs only after an analytics yes in the cookie banner (EU rules count browser storage too).
   Keeps this visit only, in sessionStorage (no cookies, nothing stored on our side):
   where they came from, pages in order, how far they scrolled on each, what they pressed, start time, device.
   It leaves the browser only together with a booking or a form the visitor chooses to send (see sendJourney). */
const KEY = 'ur_journey';
const MAX_PAGES = 30;
const MAX_CLICKS = 40;

function read() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; }
}
function write(j) {
  try { sessionStorage.setItem(KEY, JSON.stringify(j)); } catch {}
}

function device() {
  const ua = navigator.userAgent;
  const type = /iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'Mobile' : 'Desktop';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Other';
  const os = /iPhone|iPad/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'Other';
  return { type, browser, os, w: window.innerWidth };
}

function source() {
  const p = new URLSearchParams(location.search);
  const utm = {};
  ['utm_source', 'utm_medium', 'utm_campaign', 'ref'].forEach(k => { const v = p.get(k); if (v) utm[k] = v.slice(0, 80); });
  let ref = '';
  try {
    const r = new URL(document.referrer);
    if (r.hostname !== location.hostname) ref = (r.hostname + r.pathname).slice(0, 120);
  } catch {}
  return { ref, utm };
}

let j = null;
let me = null;
const allowed = () => !!window.urConsent?.get()?.a;
function start() {
  if (j || !allowed()) return;
  j = read() || { v: 1, start: Date.now(), src: source(), dev: device(), pages: [], clicks: [] };
  j.pages.push({ p: location.pathname.slice(0, 120), t: Date.now(), s: 0 });
  if (j.pages.length > MAX_PAGES) j.pages = j.pages.slice(-MAX_PAGES);
  write(j);
  me = j.pages[j.pages.length - 1];
}
start();
document.addEventListener('ur:consent', (e) => { if (e.detail?.a) start(); });

// how far down this page they got, in %
let ticking = false;
addEventListener('scroll', () => {
  if (!me || ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    ticking = false;
    const h = document.documentElement.scrollHeight - innerHeight;
    const pct = h <= 0 ? 100 : Math.min(100, Math.round((scrollY / h) * 100));
    if (pct > me.s) { me.s = pct; write(j); }
  });
}, { passive: true });

// every button and link they press: its stable name, else accessible name, else text
document.addEventListener('click', (e) => {
  const el = e.target instanceof Element ? e.target.closest('a, button, [role="button"]') : null;
  if (!j || !el || el.closest('#ck')) return;
  const l = (el.dataset.track || el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!l) return;
  j.clicks.push({ l, p: location.pathname.slice(0, 120) });
  if (j.clicks.length > MAX_CLICKS) j.clicks = j.clicks.slice(-MAX_CLICKS);
  write(j);
}, { capture: true });

/* Sends the visit with a booking or a form. Uses sendBeacon so it survives the page changing. */
window.urSendJourney = function (kind, extra) {
  const body = JSON.stringify({ kind, ...extra, internal: !!window.urConsent?.internal, journey: j ? { ...j, now: Date.now() } : null });
  try {
    if (navigator.sendBeacon && navigator.sendBeacon('/api/journey', new Blob([body], { type: 'text/plain' }))) return;
  } catch {}
  fetch('/api/journey', { method: 'POST', body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(() => {});
};
