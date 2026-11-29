/* Click Booster Agency — core, config and tracking. */
window.CB_CONFIG = {
  // Lead endpoint. 'submit.php' works once uploaded to Hostinger with TO_EMAIL set (see README).
  formEndpoint: 'submit.php',
  // WhatsApp number in international format, digits only, e.g. '919876543210'. Empty = WhatsApp buttons scroll to the form.
  whatsappNumber: '',
  whatsappMessage: 'Hi Click Booster, I would like a free business growth consultation.',
  // Tracking IDs. Leave empty to disable. Never commit placeholder values.
  metaPixelId: '2144796076405156',
  ga4Id: '',
  gtmId: '',
  // Contact details shown in footer. Empty keeps the placeholder text.
  email: '',
  phone: '',
  social: { instagram: '', facebook: '', linkedin: '', youtube: '' }
};

(function () {
  'use strict';
  var C = window.CB_CONFIG, doc = document;

  /* ---------- Tracking ---------- */
  window.dataLayer = window.dataLayer || [];
  function loadScript(src) { var s = doc.createElement('script'); s.async = true; s.src = src; doc.head.appendChild(s); }

  if (C.gtmId) {
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    loadScript('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(C.gtmId));
  }
  if (C.ga4Id) {
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date()); window.gtag('config', C.ga4Id);
    loadScript('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.ga4Id));
  }
  if (C.metaPixelId) {
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, doc, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', C.metaPixelId);
    window.fbq('track', 'PageView');
  }

  var fired = {};
  var GA = { ViewContent: 'view_content', Contact: 'contact', Lead: 'generate_lead' };
  /** track('ViewContent'|'Contact'|'Lead', params, {once:true}) — safe if no tool is configured. */
  window.CBTrack = function (name, params, opts) {
    var key = (opts && opts.key) || name;
    if (opts && opts.once) {
      if (fired[key]) return false;
      try { if (sessionStorage.getItem('cb_ev_' + key)) return false; sessionStorage.setItem('cb_ev_' + key, '1'); } catch (e) {}
      fired[key] = true;
    }
    var eventId = (opts && opts.eventId) || 'cb_' + name + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    if (window.fbq) window.fbq('track', name, params || {}, { eventID: eventId });
    if (window.gtag) window.gtag('event', GA[name] || name, params || {});
    window.dataLayer.push({ event: GA[name] || name, meta_event_id: eventId, params: params || {} });
    return true;
  };

  /* ---------- UTM capture ---------- */
  var UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  window.CBGetUTM = function () {
    var out = {}, q = new URLSearchParams(location.search), stored = {};
    try { stored = JSON.parse(sessionStorage.getItem('cb_utm') || '{}'); } catch (e) {}
    UTM.forEach(function (k) { out[k] = q.get(k) || stored[k] || ''; });
    return out;
  };
  try { var u = window.CBGetUTM(); if (UTM.some(function (k) { return u[k]; })) sessionStorage.setItem('cb_utm', JSON.stringify(u)); } catch (e) {}

  var AD_ATTRIBUTION = ['fbclid', 'an'];
  window.CBGetAdAttribution = function () {
    var out = {}, q = new URLSearchParams(location.search), stored = {};
    try { stored = JSON.parse(sessionStorage.getItem('cb_ad_attribution') || '{}'); } catch (e) {}
    AD_ATTRIBUTION.forEach(function (k) { out[k] = q.get(k) || stored[k] || ''; });
    return out;
  };
  try {
    var ad = window.CBGetAdAttribution();
    if (ad.fbclid || ad.an) sessionStorage.setItem('cb_ad_attribution', JSON.stringify(ad));
  } catch (e) {}

  window.CBIsMetaSource = function () {
    var utm = window.CBGetUTM ? window.CBGetUTM() : {};
    var source = (utm.utm_source || '').toLowerCase();
    var medium = (utm.utm_medium || '').toLowerCase();
    var adParams = new URLSearchParams(location.search);
    var ref = (document.referrer || '').toLowerCase();
    return adParams.has('fbclid') || /(?:^|[^a-z])(meta|facebook|fb|instagram)(?:$|[^a-z])/.test(source) || medium.indexOf('paid_social') !== -1 || (medium.indexOf('social') !== -1 && /facebook|instagram|fb/.test(source)) || /(^|\.)((facebook|instagram)\.com)(\/|$)/.test(ref);
  };

  /* ---------- Contact links from config ---------- */
  var wa = C.whatsappNumber ? 'https://wa.me/' + C.whatsappNumber.replace(/\D/g, '') + '?text=' + encodeURIComponent(C.whatsappMessage) : '';
  doc.querySelectorAll('[data-wa]').forEach(function (a) { if (wa) { a.href = wa; a.target = '_blank'; } });
  if (C.email) { var m = doc.querySelector('[data-mail]'); if (m) { m.href = 'mailto:' + C.email; m.querySelector('[data-mail-t]').textContent = C.email; m.setAttribute('data-track', 'contact'); } }
  if (C.phone) { var t = doc.querySelector('[data-tel]'); if (t) { t.href = 'tel:' + C.phone.replace(/[^\d+]/g, ''); t.querySelector('[data-tel-t]').textContent = C.phone; } }
  var anySocial = false;
  doc.querySelectorAll('[data-social]').forEach(function (a) { var url = C.social[a.dataset.social]; if (url) { a.href = url; a.hidden = false; anySocial = true; } });
  var se = doc.querySelector('[data-social-empty]'); if (se && anySocial) se.hidden = true;
  doc.getElementById('yr').textContent = new Date().getFullYear();

  // Contact event: only for real WhatsApp / phone / email links.
  doc.addEventListener('click', function (e) {
    var a = e.target.closest('[data-track="contact"]');
    if (a && /^(https:\/\/wa\.me|tel:|mailto:)/.test(a.getAttribute('href') || '')) window.CBTrack('Contact', { content_name: a.href.split(':')[0] });
  });

  /* ---------- Mobile menu ---------- */
  var burger = doc.getElementById('burger'), menu = doc.getElementById('menu');
  function setMenu(open) { menu.classList.toggle('open', open); burger.setAttribute('aria-expanded', open); burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu'); }
  burger.addEventListener('click', function () { setMenu(!menu.classList.contains('open')); });
  menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('open')) { setMenu(false); burger.focus(); } });

  /* ---------- FAQ accordion ---------- */
  doc.querySelectorAll('.faq button').forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', !open);
      doc.getElementById(b.getAttribute('aria-controls')).classList.toggle('open', !open);
    });
  });

  /* ---------- Sticky CTA hides near the form/final CTA ---------- */
  var sticky = doc.getElementById('stickyCta');
  if ('IntersectionObserver' in window) {
    var vis = 0, io = new IntersectionObserver(function (es) { es.forEach(function (e) { vis += e.isIntersecting ? 1 : -1; }); sticky.classList.toggle('hide', vis > 0); });
    [doc.getElementById('consultation'), doc.querySelector('.final'), doc.querySelector('.hero .cta-row')].forEach(function (el) { if (el) io.observe(el); });
    // ViewContent: first time the services section is seen.
    var vc = new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { window.CBTrack('ViewContent', { content_name: 'Services' }, { once: true }); o.disconnect(); } }, { threshold: .3 });
    vc.observe(doc.getElementById('services'));
  }
})();
