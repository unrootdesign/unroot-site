/* Click events: every button and link sends ui_click with a stable id (where we have one), its label and where it goes.
   Sends nothing without analytics consent (window.urTrack checks it). */
import { BUY_CONCEPT, BUY_ROAST, CALL } from '../data/links';

function stableId(el) {
  if (el.dataset.track) return el.dataset.track;
  const href = el.getAttribute('href') || '';
  if (href === CALL || href.startsWith(CALL + '#') || href.startsWith(CALL + '?')) return 'book_call';
  if (href === BUY_CONCEPT) return 'buy_concept';
  if (href === BUY_ROAST) return 'buy_roast';
  if (href.startsWith('mailto:')) return 'email';
  return undefined;
}

function label(el) {
  const t = el.dataset.track || el.getAttribute('aria-label') || el.textContent || '';
  return t.replace(/\s+/g, ' ').trim().slice(0, 100);
}

document.addEventListener('click', (e) => {
  const el = e.target instanceof Element ? e.target.closest('a, button, [role="button"]') : null;
  if (!el || el.closest('#ck')) return;
  const params = { click_label: label(el), page_path: location.pathname };
  const id = stableId(el);
  if (id) params.click_id = id;
  if (el instanceof HTMLAnchorElement && el.href) params.link_url = el.href.slice(0, 200);
  window.urTrack?.('ui_click', params);
}, { capture: true });
