/* Consent and tracking loader. Inlined at the top of <head> (Base.astro), so it runs before anything else.
   Rules (brain/systems/tracking.md in the command center):
   - nothing that tracks loads before the visitor chooses
   - Google Consent Mode v2 defaults are denied
   - tags load only on the live domain, never on previews, copies or localhost
   - booker name and email are stripped from the address before any tag reads it */
(function () {
  var LIVE = location.hostname === 'unroot.design';
  var GA = 'G-RT08Z4PT5R';
  var CLARITY = 'zm0cvjz7ph';
  // Meta pixel removed 2026-12-01: the old pixel belonged to another account. Add our own here for ads (W6 lesson).
  var META = '';
  var KEY = 'ur_consent_v1';

  // 1. Strip personal data from the address (Cal.com can forward booking answers)
  try {
    var u = new URL(location.href);
    var changed = false;
    if (u.pathname === '/thank-you') {
      var uid = u.searchParams.get('uid') || u.searchParams.get('bookingUid') || '';
      var clean = new URL(u.origin + u.pathname);
      if (uid) clean.searchParams.set('uid', uid.slice(0, 64));
      if (clean.search !== u.search) { u = clean; changed = true; }
    } else {
      ['name', 'email', 'attendeeName', 'attendeeEmail', 'attendeeFirstName', 'attendeeLastName', 'firstName', 'lastName', 'phone', 'guests', 'notes', 'responses'].forEach(function (k) {
        if (u.searchParams.has(k)) { u.searchParams.delete(k); changed = true; }
      });
    }
    if (changed) history.replaceState(history.state, '', u.pathname + u.search + u.hash);
  } catch (e) {}

  // 1b. Our own visits: open any page with ?internal=on once (and ?internal=off to undo).
  //     GA4 marks them traffic_type=internal (excluded by the GA4 "Internal traffic" filter); Meta gets nothing.
  var INTERNAL = false;
  try {
    var q = new URLSearchParams(location.search).get('internal');
    if (q === 'on') localStorage.setItem('ur_internal', '1');
    if (q === 'off') localStorage.removeItem('ur_internal');
    INTERNAL = localStorage.getItem('ur_internal') === '1';
  } catch (e) {}

  // 2. Consent Mode v2 defaults: everything denied
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });

  function add(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
  var loaded = {};
  var state = { a: false, m: false };

  // 3. Load what the visitor allowed (a = analytics, m = marketing)
  function apply(c) {
    state = { a: !!c.a, m: !!c.m };
    gtag('consent', 'update', {
      analytics_storage: state.a ? 'granted' : 'denied',
      ad_storage: state.m ? 'granted' : 'denied',
      ad_user_data: state.m ? 'granted' : 'denied',
      ad_personalization: state.m ? 'granted' : 'denied',
    });
    if (!LIVE) return;
    if (state.a && !loaded.ga) {
      loaded.ga = 1;
      add('https://www.googletagmanager.com/gtag/js?id=' + GA);
      gtag('js', new Date());
      gtag('config', GA, INTERNAL ? { traffic_type: 'internal' } : {});
    }
    if (state.a && !loaded.clarity) {
      loaded.clarity = 1;
      (function (c, l, a, r, i, t, y) { c[a] = c[a] || function () { (c[a].q = c[a].q || []).push(arguments); }; t = l.createElement(r); t.async = 1; t.src = 'https://www.clarity.ms/tag/' + i; y = l.getElementsByTagName(r)[0]; y.parentNode.insertBefore(t, y); })(window, document, 'clarity', 'script', CLARITY);
    }
    if (window.clarity) window.clarity('consentv2', { ad_Storage: state.m ? 'granted' : 'denied', analytics_Storage: state.a ? 'granted' : 'denied' });
    if (META && state.m && !INTERNAL && !loaded.meta) {
      loaded.meta = 1;
      !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
      window.fbq('init', META);
      window.fbq('track', 'PageView');
    }
  }

  function wipe() {
    try { sessionStorage.removeItem('ur_journey'); } catch (e) {}
    var host = location.hostname;
    document.cookie.split(';').forEach(function (p) {
      var n = p.split('=')[0].trim();
      if (/^(_ga|_gid|_gat|_clck|_clsk|CLID|_fbp|_fbc)/.test(n)) {
        ['', ';domain=' + host, ';domain=.' + host].forEach(function (d) { document.cookie = n + '=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/' + d; });
      }
    });
  }

  window.urConsent = {
    live: LIVE,
    internal: INTERNAL,
    // a choice lasts 12 months, then we ask again
    get: function () { try { var c = JSON.parse(localStorage.getItem(KEY)); return c && c.t && Date.now() - c.t < 365 * 864e5 ? c : null; } catch (e) { return null; } },
    set: function (c) {
      var prev = this.get();
      var next = { a: !!c.a, m: !!c.m, t: Date.now() };
      try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (e) {}
      // Taking a yes back: clear the cookies and reload, so nothing keeps running
      if (prev && ((prev.a && !next.a) || (prev.m && !next.m))) { wipe(); location.reload(); return; }
      apply(next);
      document.dispatchEvent(new CustomEvent('ur:consent', { detail: next }));
    },
  };

  // 4. One helper for every event: sends only with analytics consent, only on the live domain
  window.urTrack = function (name, params) {
    if (!LIVE || !state.a) return false;
    gtag('event', name, params || {});
    return true;
  };
  window.urAds = function (name, params) {
    if (!LIVE || !state.m || !window.fbq) return false;
    window.fbq('track', name, params || {});
    return true;
  };

  var saved = window.urConsent.get();
  if (saved) apply(saved);
})();
