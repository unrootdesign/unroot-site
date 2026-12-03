/* Cloudflare Worker in front of the static site.
   /api/journey: one Slack card per booking, contact form step or careers application, with the visit on it.
   Everything else: the static files from dist/ (env.ASSETS).
   Secrets (Cloudflare › Workers › unroot-site › Settings › Variables and Secrets, type Secret, never in the repo):
   SLACK_VISITORS_WEBHOOK (Slack incoming webhook for #website-visitors), CAL_API_KEY (Cal.com API key, read bookings), RESEND_API_KEY (Resend, sends the emails before the call),
   ATTIO_LEAD_TOKEN (optional: Attio API token, writes contact form leads). */

import { bookingEmails } from './booking-emails.js';

const LIVE = 'unroot.design';
const PREVIEW = /^[a-z0-9-]+-unroot-site\.purple-union-b268\.workers\.dev$/;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === '/api/journey') {
      if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
      return journey(request, env, ctx);
    }
    return env.ASSETS.fetch(request);
  },
  // every minute: emails before the Discovery call (worker/booking-emails.js)
  async scheduled(event, env, ctx) {
    ctx.waitUntil(bookingEmails(event, env));
  },
};

async function journey(request, env, ctx) {
  // only our own pages may send
  let origin = '';
  try { origin = new URL(request.headers.get('Origin') || '').hostname; } catch {}
  if (origin !== LIVE && !PREVIEW.test(origin)) return new Response(null, { status: 403 });

  const text = await request.text();
  if (text.length > 40000) return new Response(null, { status: 413 });
  let data;
  try { data = JSON.parse(text); } catch { return new Response(null, { status: 400 }); }

  const cf = request.cf || {};
  const place = [cf.city, cf.country].filter(Boolean).join(', ');
  // reply first; Slack is posted after, so a slow Slack never slows the visitor
  ctx.waitUntil(post(data, env, place, origin !== LIVE).catch((e) => console.log('journey error', String(e))));
  return new Response(null, { status: 204 });
}

/* ---------- trust nothing from the browser ---------- */
const s = (v, n = 120) => (typeof v === 'string' ? v : v == null ? '' : String(v)).replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const path = (v) => { const p = s(v, 120); return /^\/[A-Za-z0-9\-._~/%#?=&]*$/.test(p) ? p : ''; };
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : null; };

function cleanJourney(j) {
  j = j && typeof j === 'object' ? j : {};
  const pages = (Array.isArray(j.pages) ? j.pages : []).slice(-30)
    .map((p) => ({ p: path(p?.p), s: num(p?.s, 0, 100) ?? 0, t: num(p?.t, 0, 9e15) })).filter((p) => p.p);
  const clicks = (Array.isArray(j.clicks) ? j.clicks : []).slice(-40)
    .map((c) => ({ l: s(c?.l, 60), p: path(c?.p) })).filter((c) => c.l);
  const start = num(j.start, 0, 9e15);
  const now = num(j.now, 0, 9e15);
  const utm = {};
  if (j.src?.utm && typeof j.src.utm === 'object') for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'ref']) if (j.src.utm[k]) utm[k] = s(j.src.utm[k], 80);
  const dev = j.dev || {};
  return {
    pages, clicks, utm,
    ref: s(j.src?.ref, 120),
    minutes: start && now && now > start ? Math.round((now - start) / 60000) : null,
    device: [s(dev.type, 10), s(dev.browser, 10), s(dev.os, 10), dev.w ? `${num(dev.w, 0, 10000)}px` : ''].filter(Boolean).join(', '),
  };
}

/* ---------- the booking, from Cal.com, never from the browser ---------- */
async function booking(uid, env) {
  if (!uid || !env.CAL_API_KEY) return null;
  for (let i = 0; i < 3; i++) {
    const r = await fetch(`https://api.cal.com/v2/bookings/${encodeURIComponent(uid)}`, {
      headers: { Authorization: `Bearer ${env.CAL_API_KEY}`, 'cal-api-version': '2024-08-13' },
    });
    if (r.ok) {
      const b = (await r.json()).data;
      if (b) return b;
    }
    await new Promise((res) => setTimeout(res, 1500));
  }
  return null;
}

/* ---------- contact form leads ---------- */
function cleanLead(f) {
  f = f && typeof f === 'object' ? f : {};
  const o = {};
  for (const k of ['id', 'name', 'email', 'company', 'website', 'need', 'budget', 'start', 'building', 'heard', 'estimate']) o[k] = s(f[k], k === 'building' || k === 'estimate' ? 200 : 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)) o.email = '';
  return o;
}
// Attio, through its REST API (token in the Cloudflare secret ATTIO_LEAD_TOKEN, scopes: record_permission
// read-write, object_configuration read, note read-write, user_management read). Until it is set, leads reach Slack only.
// Step 1: company (by domain) and person (by email), linked, with a note "Contact form, step 1 only".
// Step 2: a deal "<website>: contact form", stage Lead, source Website, owner Adam, with the answers in the
// booking fields. If they then book, the "Call booked (Cal.com)" workflow finds this open deal by email and moves it.
const ATTIO = 'https://api.attio.com/v2';
const domainOf = (w) => { try { return new URL(/^https?:\/\//i.test(w) ? w : 'https://' + w).hostname.replace(/^www\./, '').toLowerCase(); } catch { return ''; } };
async function attio(env, method, path, body) {
  const r = await fetch(ATTIO + path, {
    method, headers: { Authorization: `Bearer ${env.ATTIO_LEAD_TOKEN}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`attio ${method} ${path.split('?')[0]} ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  return j.data;
}
async function toAttio(f, kind, env, test) {
  if (!env.ATTIO_LEAD_TOKEN) return;
  try {
    const domain = domainOf(f.website);
    const company = domain ? await attio(env, 'PUT', '/objects/companies/records?matching_attribute=domains', {
      data: { values: { domains: [{ domain }], ...(f.company ? { name: f.company } : {}) } },
    }) : null;
    const companyId = company?.id?.record_id;
    const parts = f.name.split(/\s+/);
    const person = await attio(env, 'PUT', '/objects/people/records?matching_attribute=email_addresses', {
      data: { values: {
        email_addresses: [f.email],
        ...(f.name ? { name: [{ first_name: parts[0] || '', last_name: parts.slice(1).join(' '), full_name: f.name }] } : {}),
        ...(companyId ? { company: [{ target_object: 'companies', target_record_id: companyId }] } : {}),
      } },
    });
    const personId = person?.id?.record_id;
    const day = new Date().toISOString().slice(0, 10);
    if (kind === 'calc') {
      // website cost calculator (/website-cost): a person and a note, no deal (Adam replies with the estimate)
      await attio(env, 'POST', '/notes', { data: {
        parent_object: 'people', parent_record_id: personId, format: 'plaintext',
        title: `Website cost calculator (${day})${test ? ' TEST' : ''}`,
        content: `Asked for the estimate in writing on unroot.design/website-cost: ${f.name}, ${f.email}${f.website ? ', ' + f.website : ''}. Estimate shown: ${f.estimate || 'not recorded'}. Adam emails it within 1 working day.`,
      } });
      return;
    }
    if (kind === 'lead1') {
      await attio(env, 'POST', '/notes', { data: {
        parent_object: 'people', parent_record_id: personId, format: 'plaintext',
        title: `Contact form, step 1 only (${day})${test ? ' TEST' : ''}`,
        content: `Filled step 1 of unroot.design/contact: ${f.name}, ${f.email}, ${f.company}, ${f.website}. Step 2 adds a deal if they send it.`,
      } });
      return;
    }
    await attio(env, 'POST', '/objects/deals/records', { data: { values: {
      name: `${test ? 'TEST ' : ''}${domain || f.company || f.email}: contact form`,
      stage: 'Lead',
      owner: env.ATTIO_OWNER || 'adam@unroot.design',
      source: 'Website',
      associated_people: [{ target_object: 'people', target_record_id: personId }],
      ...(companyId ? { associated_company: [{ target_object: 'companies', target_record_id: companyId }] } : {}),
      booking_website: f.website,
      booking_services: f.need,
      booking_budget: f.budget,
      booking_timeline: f.start,
      booking_heard_from: f.heard,
      ...(f.building ? { booking_brief: f.building } : {}),
    } } });
  } catch (e) { console.log('lead:', String(e)); }
}

/* ---------- the card ---------- */
const pageName = (p) => {
  if (p === '/' || p.startsWith('/#') || p.startsWith('/?')) return 'Home';
  const t = p.split(/[?#]/)[0].replace(/^\//, '').replace(/[-_]/g, ' ').replace(/\//g, ' / ');
  return t.charAt(0).toUpperCase() + t.slice(1);
};
const esc = (t) => s(t, 300).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function post(data, env, place, preview) {
  if (!env.SLACK_VISITORS_WEBHOOK) { console.log('journey: SLACK_VISITORS_WEBHOOK missing'); return; }
  const kind = s(data.kind, 20);
  const j = cleanJourney(data.journey);
  const lines = [];
  const tag = [data.internal ? 'our own test' : '', preview ? 'preview' : ''].filter(Boolean).join(', ');

  if (kind === 'booking') {
    const uid = s(data.uid, 64).replace(/[^A-Za-z0-9_-]/g, '');
    const b = await booking(uid, env);
    const a = b?.attendees?.[0] || {};
    const f = b?.bookingFieldsResponses || {};
    const services = Array.isArray(f.services) ? f.services.join(', ') : s(f.services);
    lines.push(`*New booking: ${esc(a.name || 'name not found')}*${tag ? ` _(${tag})_` : ''}`);
    lines.push([a.email ? esc(a.email) : '', f.Website ? `Website: ${esc(f.Website)}` : ''].filter(Boolean).join(' · ') || (b ? '' : `Booking ${uid || '(no id)'} not found in Cal.com`));
    if (b?.start) lines.push(`Call: ${new Date(b.start).toLocaleString('en-GB', { timeZone: 'Europe/Warsaw', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} (Warsaw)${b.status === 'cancelled' ? ', cancelled' : ''}`);
    const ans = [services && `Services: ${esc(services)}`, f.project_timeline && `Timeline: ${esc(f.project_timeline)}`, f['target-revenue'] && `Budget: ${esc(f['target-revenue'])}`, f['hear-about-unroot'] && `Heard via: ${esc(f['hear-about-unroot'])}`].filter(Boolean);
    if (ans.length) lines.push(ans.join(' · '));
    if (f.Brief_info) lines.push(`Brief: ${esc(f.Brief_info).slice(0, 200)}`);
  } else if (kind === 'lead1' || kind === 'lead2') {
    // contact form (/contact): step 1 the moment they press Next, step 2 when they send
    const f = cleanLead(data.form);
    if (!f.email) return;
    await toAttio(f, kind, env, preview || data.internal);
    if (kind === 'lead1') {
      lines.push(`*Contact form, step 1 only: ${esc(f.name || 'no name')}*${tag ? ` _(${tag})_` : ''}`);
      lines.push([esc(f.email), f.company && `Company: ${esc(f.company)}`, f.website && `Website: ${esc(f.website)}`].filter(Boolean).join(' · '));
      lines.push('_Step 2 not sent yet. If it comes, a second card follows._');
      return send(env, lines); // the visit comes with step 2
    }
    lines.push(`*New lead from the contact form: ${esc(f.name || 'no name')}*${tag ? ` _(${tag})_` : ''}`);
    lines.push([esc(f.email), f.company && `Company: ${esc(f.company)}`, f.website && `Website: ${esc(f.website)}`].filter(Boolean).join(' · '));
    lines.push([f.need && `Needs: ${esc(f.need)}`, f.budget && `Budget: ${esc(f.budget)}`, f.start && `Start: ${esc(f.start)}`, f.heard && `Heard via: ${esc(f.heard)}`].filter(Boolean).join(' · '));
    if (f.building) lines.push(`Building: ${esc(f.building)}`);
    lines.push(f.budget === 'Under $6,000' ? '_Under the floor: the page offered the $1,499 concept instead of a call._' : '_Sent on to the calendar on /call._');
  } else if (kind === 'calc') {
    // website cost calculator (/website-cost): "Send me this estimate"
    const f = cleanLead(data.form);
    if (!f.email) return;
    await toAttio(f, kind, env, preview || data.internal);
    lines.push(`*Website cost calculator: ${esc(f.name || 'no name')} wants the estimate in writing*${tag ? ` _(${tag})_` : ''}`);
    lines.push([esc(f.email), f.website && `Website: ${esc(f.website)}`].filter(Boolean).join(' · '));
    if (f.estimate) lines.push(`Estimate shown: ${esc(f.estimate)}`);
    lines.push('_The page promised a reply within 1 working day. Adam emails it himself._');
  } else if (kind === 'careers') {
    const f = data.form || {};
    lines.push(`*Careers application: ${esc(f.name || 'no name')}*${tag ? ` _(${tag})_` : ''}`);
    lines.push([esc(f.email), f.role && `Role: ${esc(f.role)}`].filter(Boolean).join(' · ') + ' _(as typed in the form)_');
  } else {
    return;
  }

  if (!data.journey) {
    lines.push('_Visit not recorded: they said no to analytics cookies._');
    return send(env, lines);
  }

  const src = j.ref || (Object.keys(j.utm).length ? Object.entries(j.utm).map(([k, v]) => `${k}=${v}`).join(' ') : 'direct or unknown');
  lines.push(`*Came from:* ${esc(src)}${j.ref && Object.keys(j.utm).length ? ` (${Object.entries(j.utm).map(([k, v]) => `${k}=${v}`).join(' ')})` : ''}`);
  if (j.pages.length) lines.push(`*Pages:* ${j.pages.map((p) => esc(pageName(p.p))).join(' → ')}`);
  const read = [...new Set(j.pages.filter((p) => p.s >= 90).map((p) => pageName(p.p)))];
  if (read.length) lines.push(`*Read to the end:* ${read.map(esc).join(', ')}`);
  if (j.clicks.length) {
    const g = new Map();
    for (const c of j.clicks) { const e = g.get(c.l) || { n: 0, pages: new Set() }; e.n++; e.pages.add(pageName(c.p || '/')); g.set(c.l, e); }
    lines.push(`*Pressed:* ${[...g].map(([l, e]) => `${esc(l)}${e.n > 1 ? `: ${e.n} times` : ''} (${[...e.pages].map(esc).join(', ')})`).join('; ')}`);
  }
  lines.push([j.minutes != null ? `Time on site: ${j.minutes < 1 ? 'under 1 min' : `${j.minutes} min`}` : '', j.device && `Device: ${esc(j.device)}`, place && `Location: ${esc(place)} (rough)`].filter(Boolean).join(' · '));

  return send(env, lines);
}

async function send(env, lines) {
  const r = await fetch(env.SLACK_VISITORS_WEBHOOK, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: lines.filter(Boolean).join('\n'), unfurl_links: false, unfurl_media: false }),
  });
  if (!r.ok) console.log('journey: slack', r.status);
}
