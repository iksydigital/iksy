/* IKSY Digital — Floating Instagram & WhatsApp action buttons (all pages) */
(function () {
  'use strict';

  var DEFAULT_IG = 'iksydigital';
  var DEFAULT_WA = '917877388678';

  function getSettings() {
    if (window.IKSY_STORE && typeof window.IKSY_STORE.load === 'function') {
      return window.IKSY_STORE.load().settings || {};
    }
    return {};
  }

  function cleanWa(raw) {
    var d = String(raw || DEFAULT_WA).replace(/\D/g, '');
    if (!d) d = DEFAULT_WA;
    if (d.length === 10) d = '91' + d;
    return d;
  }

  function cleanIg(raw) {
    var ig = String(raw || DEFAULT_IG).trim().replace(/^@+/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/+$/, '');
    return ig || DEFAULT_IG;
  }

  function buildUrls() {
    var st = getSettings();
    var waNum = cleanWa(st.whatsapp);
    var igUser = cleanIg(st.instagram);
    var greeting = 'Hi IKSY Digital! I visited your website and would like to know more about your services.';
    return {
      igUser: igUser,
      igUrl: 'https://www.instagram.com/' + encodeURIComponent(igUser) + '/',
      waUrl: 'https://wa.me/' + encodeURIComponent(waNum) + '?text=' + encodeURIComponent(greeting)
    };
  }

  var IG_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4.1" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="17.3" cy="6.7" r="1.25" fill="currentColor"/></svg>';
  var WA_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20.52 3.48A11.86 11.86 0 0012.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.14 1.6 5.95L0 24l6.33-1.66a11.85 11.85 0 005.73 1.46h.01c6.55 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42zM12.07 21.8h-.01a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.75.98 1-3.66-.24-.38a9.86 9.86 0 01-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 012.89 7c0 5.46-4.44 9.89-9.89 9.89zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.04-.17-.3-.02-.46.13-.6.13-.13.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51l-.57-.01c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.06 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35z"/></svg>';

  function ensureDock() {
    var existing = document.getElementById('iksy-social-fab');
    var urls = buildUrls();
    if (!existing) {
      existing = document.createElement('div');
      existing.id = 'iksy-social-fab';
      existing.className = 'social-fab';
      existing.setAttribute('aria-label', 'Quick social contact');
      existing.innerHTML =
        '<a class="fab-btn fab-ig" id="fab-ig-link" href="' + urls.igUrl + '" target="_blank" rel="noopener noreferrer" aria-label="Follow @' + urls.igUser + ' on Instagram">' +
          '<span class="fab-tip">Instagram @' + urls.igUser + '</span>' +
          IG_SVG +
        '</a>' +
        '<a class="fab-btn fab-wa" id="fab-wa-link" href="' + urls.waUrl + '" target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp">' +
          '<span class="fab-tip">Chat on WhatsApp</span>' +
          WA_SVG +
        '</a>';
      document.body.appendChild(existing);
    } else {
      var igA = document.getElementById('fab-ig-link');
      var waA = document.getElementById('fab-wa-link');
      if (igA) {
        igA.href = urls.igUrl;
        igA.setAttribute('aria-label', 'Follow @' + urls.igUser + ' on Instagram');
        var igTip = igA.querySelector('.fab-tip');
        if (igTip) igTip.textContent = 'Instagram @' + urls.igUser;
      }
      if (waA) waA.href = urls.waUrl;
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', ensureDock);
  } else {
    ensureDock();
  }
  window.addEventListener('iksy:store-updated', ensureDock);
  window.addEventListener('storage', function (e) {
    if (window.IKSY_STORE && e.key === window.IKSY_STORE.KEY) ensureDock();
  });
})();
