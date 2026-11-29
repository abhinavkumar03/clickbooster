/* Lead form: validation, real submission, UTM capture, Lead tracking after confirmed success. */
(function () {
  'use strict';
  var form = document.getElementById('leadForm'); if (!form) return;
  var btn = document.getElementById('submitBtn'), status = document.getElementById('formStatus');
  var C = window.CB_CONFIG, submitting = false;
  var adService = new URLSearchParams(location.search).get('service');
  var preselectedService = adService === 'marketing' ? 'Digital Marketing' :
                           adService === 'development' ? 'Website Development' : '';
  if (preselectedService) {
    var mainService = form.elements.service;
    var popupService = document.getElementById('popup-service');
    if (mainService) mainService.value = preselectedService;
    if (popupService) popupService.value = preselectedService;
  }

  // ---------- Dynamic hero content based on ad service ----------
var heroContent = {
  marketing: {
    pill: 'FREE 15–20 Minute Business Growth Consultation',
    heading: 'Turn Your Business Potential Into Digital Growth.',
    description: 'We help businesses build a stronger digital presence through strategic marketing, professional websites, creative content and technology solutions.',
    cta: 'Book Your FREE Consultation'
  },
  development: {
    pill: 'FREE 15–20 Minute Website Development Consultation',
    heading: 'Build a Professional Website That Grows Your Business.',
    description: 'Get a modern, responsive and professional website designed to strengthen your online presence, showcase your services and help you reach more customers.',
    cta: 'Book Your FREE Website Consultation'
  }
};

var hero = heroContent[adService];

if (hero) {
  var pill = document.getElementById('hero-pill');
  var heading = document.getElementById('hero-heading');
  var description = document.getElementById('hero-description');
  var cta = document.getElementById('hero-cta');

  if (pill) pill.textContent = hero.pill;
  if (heading) heading.textContent = hero.heading;
  if (description) description.textContent = hero.description;
  if (cta) cta.textContent = hero.cta;
}

  function normPhone(v) {
    var d = v.replace(/[\s\-().]/g, '').replace(/^\+?91/, '').replace(/^0+/, '');
    return d;
  }
  var rules = {
    name: function (v) { return v.trim().length >= 2 ? '' : 'Please enter your full name.'; },
    phone: function (v) { return /^[6-9]\d{9}$/.test(normPhone(v)) ? '' : 'Enter a valid 10-digit mobile number starting with 6–9.'; },
    business: function (v) { return v.trim().length >= 2 ? '' : 'Please enter your business name.'; },
    service: function (v) { return v ? '' : 'Please choose a service.'; },
    url: function (v) { v = v.trim(); if (!v) return ''; return (/^@?[\w.]{2,30}$/.test(v) || /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v)) ? '' : 'Enter a website like yourbusiness.com or an Instagram handle like @yourbusiness.'; }
  };
  function check(name) {
    var f = form.elements[name], msg = rules[name](f.value), e = document.getElementById(name + '-err');
    e.textContent = msg; f.classList.toggle('invalid', !!msg); f.setAttribute('aria-invalid', !!msg);
    if (msg) f.setAttribute('aria-describedby', name + '-err'); else f.removeAttribute('aria-describedby');
    return !msg;
  }
  Object.keys(rules).forEach(function (n) {
    var f = form.elements[n];
    f.addEventListener('blur', function () { if (f.value || f.classList.contains('invalid')) check(n); });
    f.addEventListener('input', function () { if (f.classList.contains('invalid')) check(n); });
  });

  function show(type, html) {
    status.className = 'status ' + type; status.textContent = ''; status.appendChild(html); status.focus();
  }
  function msg(title, text) {
    var d = document.createElement('div'), b = document.createElement('b'), p = document.createElement('p');
    b.textContent = title; p.textContent = text; p.style.margin = '4px 0 0'; d.appendChild(b); d.appendChild(p); return d;
  }
  function setLoading(on) { submitting = on; btn.disabled = on; btn.classList.toggle('loading', on); btn.setAttribute('aria-busy', on); }

  function markMainFormActive() {
    try { sessionStorage.setItem('cb_main_form_active', '1'); } catch (e) {}
    var popupModal = document.getElementById('consultModal');
    if (popupModal && popupModal.classList.contains('open')) {
      popupModal.classList.remove('open');
      popupModal.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('modal-open');
    }
  }
  form.addEventListener('focusin', markMainFormActive);
  form.addEventListener('input', markMainFormActive);

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (submitting) return;
    status.className = 'status'; status.textContent = '';
    var names = Object.keys(rules), ok = names.map(check).every(Boolean);
    if (!ok) { var first = form.querySelector('.invalid'); if (first) first.focus(); return; }

    if (!C.formEndpoint) {
      show('bad', msg('Form not connected yet', 'The enquiry endpoint is not configured, so nothing was sent. Please use WhatsApp or call us. (Site owner: see README.)'));
      return;
    }

    var utm = window.CBGetUTM ? window.CBGetUTM() : {};
    var ad = window.CBGetAdAttribution ? window.CBGetAdAttribution() : {};
    var eventId = 'cb_lead_' + Date.now() + '_' + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
    var payload = {
      form_type: 'main',
      event_id: eventId,
      fbclid: ad.fbclid || '',
      an: ad.an || '',
      meta_source: window.CBIsMetaSource ? (window.CBIsMetaSource() ? '1' : '0') : '0',
      name: form.elements.name.value.trim(),
      phone: '+91' + normPhone(form.elements.phone.value),
      business: form.elements.business.value.trim(),
      service: form.elements.service.value,
      url: form.elements.url.value.trim(),
      requirements: form.elements.requirements.value.trim(),
      website_hp: form.elements.website_hp.value,
      page_url: location.href.split('#')[0],
      referrer: document.referrer || '',
      submitted_at: new Date().toISOString()
    };
    Object.keys(utm).forEach(function (k) { payload[k] = utm[k]; });

    setLoading(true);
    var ctrl = window.AbortController ? new AbortController() : null, timer = ctrl && setTimeout(function () { ctrl.abort(); }, 20000);
    fetch(C.formEndpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(payload), signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; });
    }).then(function (res) {
      if (!(res.ok && res.j && res.j.success === true && res.j.lead_saved === true)) {
        throw new Error((res.j && res.j.message) || 'Submission failed');
      }
      // Server confirmed a saved lead. Lead fires once with the matching event ID.
      var metaSource = window.CBIsMetaSource ? window.CBIsMetaSource() : false;
      window.CBTrack && window.CBTrack('Lead', { content_name: payload.service, currency: 'INR', content_category: 'normal_consultation_form', source: metaSource ? 'meta_ads' : 'organic_or_other' }, { once: true, eventId: payload.event_id });
      form.reset();
      show('ok', msg('Thank you, your enquiry has been received.', 'Our team will contact you shortly to discuss your free consultation. We will confirm a time with you directly.'));
    }).catch(function (err) {
      var text = err && err.name === 'AbortError' ? 'The request took too long. Please check your connection and try again.' : (err && err.message && err.message !== 'Submission failed' ? err.message : 'We could not send your enquiry. Please try again, or message us on WhatsApp.');
      show('bad', msg('Something went wrong', text));
    }).then(function () { clearTimeout(timer); setLoading(false); });
  });
})();

/* Timed appointment popup: same endpoint and tracking as the normal form. */
(function () {
  'use strict';
  var modal = document.getElementById('consultModal'), popup = document.getElementById('popupLeadForm');
  if (!modal || !popup) return;
  var C = window.CB_CONFIG, submitting = false, previousFocus = null;

  function normPhone(v) { return v.replace(/[\s\-().]/g, '').replace(/^\+?91/, '').replace(/^0+/, ''); }
  function openModal() {
    if (modal.classList.contains('open')) return;
    if (sessionStorage.getItem('cb_ev_Lead') === '1') return;
    if (sessionStorage.getItem('cb_main_form_active') === '1') return;
    // if (sessionStorage.getItem('cb_popup_closed') === '1' || sessionStorage.getItem('cb_ev_Lead') === '1') return;
    previousFocus = document.activeElement;
    modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); document.body.classList.add('modal-open');
    if (popup.elements.name) popup.elements.name.focus();
  }
  function closeModal() {
    modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); document.body.classList.remove('modal-open');
    // try { sessionStorage.setItem('cb_popup_closed', '1'); } catch (e) {}
    if (previousFocus) previousFocus.focus();
  }
  modal.querySelectorAll('[data-modal-close]').forEach(function (el) { el.addEventListener('click', closeModal); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal.classList.contains('open')) closeModal(); });

  setTimeout(function () { openModal(); }, 10000);
  // document.querySelectorAll('[data-cta]').forEach(function (link) {
  //   link.addEventListener('click', function () { try { sessionStorage.setItem('cb_popup_closed', '1'); } catch (e) {} });
  // });

  var rules = {
    name: function (v) { return v.trim().length >= 2 ? '' : 'Please enter your full name.'; },
    phone: function (v) { return /^[6-9]\d{9}$/.test(normPhone(v)) ? '' : 'Enter a valid 10-digit mobile number starting with 6–9.'; },
    business: function (v) { return v.trim().length >= 2 ? '' : 'Please enter your business name.'; },
    service: function (v) { return v ? '' : 'Please choose a service.'; },
    url: function (v) { v = v.trim(); if (!v) return ''; return (/^@?[\w.]{2,30}$/.test(v) || /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i.test(v)) ? '' : 'Enter a website like yourbusiness.com or an Instagram handle like @yourbusiness.'; }
  };
  function check(name) {
    var field = popup.elements[name], message = rules[name](field.value), err = document.getElementById('popup-' + name + '-err');
    err.textContent = message; field.classList.toggle('invalid', !!message); field.setAttribute('aria-invalid', !!message);
    if (message) field.setAttribute('aria-describedby', 'popup-' + name + '-err'); else field.removeAttribute('aria-describedby');
    return !message;
  }
  Object.keys(rules).forEach(function (name) {
    var field = popup.elements[name];
    field.addEventListener('blur', function () { if (field.value || field.classList.contains('invalid')) check(name); });
    field.addEventListener('input', function () { if (field.classList.contains('invalid')) check(name); });
  });

  function status(type, title, text) {
    var box = popup.querySelector('.popup-status'); box.className = 'status ' + type; box.textContent = '';
    var wrap = document.createElement('div'), b = document.createElement('b'), p = document.createElement('p');
    b.textContent = title; p.textContent = text; p.style.margin = '4px 0 0'; wrap.appendChild(b); wrap.appendChild(p); box.appendChild(wrap); box.focus();
  }

  var adService = new URLSearchParams(location.search).get('service');
  var preselectedService = adService === 'marketing' ? 'Digital Marketing' :
                           adService === 'development' ? 'Website Development' : '';
  if (preselectedService) {
    var popupService = document.getElementById('popup-service');
    if (popupService) popupService.value = preselectedService;
  }

  popup.addEventListener('submit', function (ev) {
    ev.preventDefault(); if (submitting) return;
    var ok = ['name', 'phone', 'business', 'service', 'url'].map(check). every(Boolean);
    if (!ok) { var first = popup.querySelector('.invalid'); if (first) first.focus(); return; }
    if (!C.formEndpoint) { status('bad', 'Form not connected yet', 'Please use the main consultation form or WhatsApp.'); return; }

    var utm = window.CBGetUTM ? window.CBGetUTM() : {}, metaSource = window.CBIsMetaSource ? window.CBIsMetaSource() : false;
    var ad = window.CBGetAdAttribution ? window.CBGetAdAttribution() : {};
    var eventId = 'cb_lead_' + Date.now() + '_' + (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2));
    var payload = {
      form_type: 'popup',
      event_id: eventId,
      fbclid: ad.fbclid || '',
      an: ad.an || '',
      name: popup.elements.name.value.trim(), phone: '+91' + normPhone(popup.elements.phone.value),
      business: popup.elements.business.value.trim(), service: popup.elements.service.value,
      url: popup.elements.url.value.trim(), requirements: popup.elements.requirements.value.trim(), website_hp: popup.elements.website_hp.value,
      page_url: location.href.split('#')[0], referrer: document.referrer || '', submitted_at: new Date().toISOString(), meta_source: metaSource ? '1' : '0'
    };
    Object.keys(utm).forEach(function (k) { payload[k] = utm[k]; });

    submitting = true; var btn = popup.querySelector('.popup-submit'); btn.disabled = true; btn.classList.add('loading');
    fetch(C.formEndpoint, { method: 'POST', headers: {'Content-Type':'application/json','Accept':'application/json'}, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return {ok:r.ok,j:j}; }); })
      .then(function (res) {
        if (!(res.ok && res.j && res.j.success === true && res.j.lead_saved === true)) throw new Error((res.j && res.j.message) || 'Submission failed');
        var params = { content_name: payload.service, currency: 'INR', content_category: 'popup_consultation', source: metaSource ? 'meta_ads' : 'organic_or_other' };
        window.CBTrack && window.CBTrack('Lead', params, { once: true, eventId: payload.event_id });
        try { sessionStorage.setItem('cb_popup_closed', '1'); } catch (e) {}
        popup.reset(); status('ok', 'Your consultation request is received.', 'Our team will contact you shortly to confirm a convenient time.');
        setTimeout(closeModal, 2600);
      })
      .catch(function (err) { status('bad', 'Something went wrong', err && err.message ? err.message : 'Please try again or use the main consultation form.'); })
      .then(function () { submitting = false; btn.disabled = false; btn.classList.remove('loading'); });
  });
})();
