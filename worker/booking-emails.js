/* Emails before the Discovery call (cohort W5 L5, texts approved by Adam 2026-12-03).
   Runs every minute (cron in wrangler.jsonc). Reads upcoming bookings from Cal.com and sends, through Resend:
   1. confirmation, in the minute the booking was made
   2. reminder 4 hours before
   3. reminder 10 minutes before
   4. "I'm on the call", 1 minute before the start
   Each email belongs to exactly one minute, so nothing is sent twice and nothing needs storing.
   A rescheduled call is a new booking in Cal.com, so it gets a new confirmation; a cancelled one gets nothing more.
   Off unless BOOKING_EMAILS = "on" (wrangler.jsonc vars) and the RESEND_API_KEY secret is set.
   Sender domain unroot.design verified in Resend (region eu-west-1), DNS in Cloudflare: resend._domainkey TXT, send + rsend CNAME. */

const EVENT_TYPE_ID = 767825; // cal.com/unrootdesign/30min, "Discovery call"
const SITE = 'https://unroot.design';
const MIN = 60 * 1000;

const CASES = [
  ['AI or fintech', [['Trustyfy', 'trustyfy'], ['Switch', 'switch']]],
  ['Health', [['Epsilon Health', 'epsilon-health']]],
  ['Hardware or a launch', [['Ambient Dreamie', 'dreamie']]],
  ['Funds', [['Javelin VP', 'javelinvp']]],
];

export async function bookingEmails(event, env) {
  if (env.BOOKING_EMAILS !== 'on' || !env.RESEND_API_KEY || !env.CAL_API_KEY) return;
  const minute = Math.floor(event.scheduledTime / MIN) * MIN; // this run owns [minute, minute + 1 min)
  const inThisMinute = (t) => t >= minute && t < minute + MIN;

  const list = await upcoming(env);
  for (const b of list) {
    if (b.eventTypeId !== EVENT_TYPE_ID && b.eventType?.id !== EVENT_TYPE_ID) continue;
    if (b.status && b.status !== 'accepted') continue;
    const start = Date.parse(b.start);
    const made = Date.parse(b.createdAt);
    const jobs = [];
    // made in the minute before this run, so a booking at 14:03:40 is confirmed by the 14:04 run
    if (made >= minute - MIN && made < minute) jobs.push('confirm');
    if (inThisMinute(start - 4 * 60 * MIN)) jobs.push('h4');
    if (inThisMinute(start - 10 * MIN)) jobs.push('m10');
    if (inThisMinute(start - 1 * MIN)) jobs.push('live');
    for (const kind of jobs) {
      for (const a of b.attendees || []) {
        try { await send(env, a.email, mail(kind, b, a)); }
        catch (e) { console.log('booking-emails:', kind, b.uid, String(e)); }
      }
    }
  }
}

async function upcoming(env) {
  const p = new URLSearchParams({ status: 'upcoming', eventTypeId: String(EVENT_TYPE_ID), take: '100', sortCreated: 'desc' });
  const r = await fetch(`https://api.cal.com/v2/bookings?${p}`, {
    headers: { Authorization: `Bearer ${env.CAL_API_KEY}`, 'cal-api-version': '2024-08-13' },
  });
  if (!r.ok) { console.log('booking-emails: Cal.com', r.status); return []; }
  return (await r.json()).data || [];
}

/* ---------- the 4 emails ---------- */
function mail(kind, b, a) {
  const tz = a.timeZone || 'UTC';
  const start = new Date(b.start);
  const date = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', month: 'short', day: 'numeric' }).format(start);
  const time = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit' }).format(start);
  const zone = tz.replace(/_/g, ' ');
  const first = String(a.name || '').trim().split(/\s+/)[0] || 'there';
  const link = b.meetingUrl || (String(b.location || '').startsWith('http') ? b.location : '');
  const resched = `https://cal.com/reschedule/${b.uid}`;
  const sign = ['', 'Adam | unroot.design'];

  if (kind === 'confirm') {
    const subject = `Our call on ${date}`;
    const text = [
      `Hi ${first},`, '',
      `Thanks for booking. We talk on ${date} at ${time} (${zone}). The link is in the invite.`, '',
      'Before the call, some work close to what you\'re building:',
      ...CASES.map(([k, cs]) => `${k}: ${cs.map(([n, s]) => `${n} (${SITE}/case-studies/${s})`).join(', ')}`), '',
      'If you send your website and what\'s in focus for you right now, I\'ll look at it before we talk.',
      ...sign,
    ].join('\n');
    const html = para([
      `Hi ${h(first)},`,
      `Thanks for booking. We talk on ${h(date)} at ${h(time)} (${h(zone)}). The link is in the invite.`,
      'Before the call, some work close to what you\'re building:<br>' +
        CASES.map(([k, cs]) => `${h(k)}: ${cs.map(([n, s]) => `<a href="${SITE}/case-studies/${s}">${h(n)}</a>`).join(', ')}`).join('<br>'),
      'If you send your website and what\'s in focus for you right now, I\'ll look at it before we talk.',
      'Adam | unroot.design',
    ]);
    return { subject, text, html };
  }
  if (kind === 'h4') {
    const lines = [`Hi ${first}, a reminder that we talk today at ${time} (${zone}).`, link ? `Link: ${link}` : 'The link is in the invite.', `Need another time? ${resched}`];
    return { subject: `Today at ${time}`, text: [...lines, ...sign.slice(0, 1), 'Adam'].join('\n'),
      html: para([h(lines[0]) + '<br>' + (link ? `Link: <a href="${link}">${h(link)}</a>` : 'The link is in the invite.') + '<br>' + `Need another time? <a href="${resched}">Reschedule</a>`, 'Adam']) };
  }
  if (kind === 'm10') {
    const l = link ? `We start in 10 minutes: ${link}` : 'We start in 10 minutes. The link is in the invite.';
    return { subject: 'In 10 minutes', text: [l, 'See you there.', '', 'Adam'].join('\n'),
      html: para([(link ? `We start in 10 minutes: <a href="${link}">${h(link)}</a>` : h(l)) + '<br>See you there.', 'Adam']) };
  }
  const l = link ? `I'm in the call now: ${link}` : "I'm in the call now. The link is in the invite.";
  return { subject: "I'm on the call", text: [l, '', 'Adam'].join('\n'),
    html: para([link ? `I'm in the call now: <a href="${link}">${h(link)}</a>` : h(l), 'Adam']) };
}

const h = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const para = (ps) => `<div style="font-family:-apple-system,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#111">${ps.map((p) => `<p style="margin:0 0 14px">${p}</p>`).join('')}</div>`;

async function send(env, to, { subject, text, html }) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM || 'Adam | Unroot Design <adam@unroot.design>',
      reply_to: env.MAIL_REPLY_TO || 'adam@unroot.design',
      to: [to], subject, text, html,
    }),
  });
  if (!r.ok) throw new Error(`Resend ${r.status} ${await r.text()}`);
}

export { mail as _mail }; // for the local check
