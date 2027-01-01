/* IKSY Digital — Main website script */
(function () {
  'use strict';

  var S = window.IKSY_STORE;
  var esc = S.esc;
  var $ = function (s, root) { return (root || document).querySelector(s); };
  var $$ = function (s, root) { return Array.from((root || document).querySelectorAll(s)); };
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  $('#year').textContent = new Date().getFullYear();

  /* Apply brand logo reliably */
  if (window.IKSY_LOGO) {
    $$('img[data-logo]').forEach(function (i) { i.src = window.IKSY_LOGO; });
  }

  /* Toast helper */
  function toast(msg, type) {
    var wrap = $('#toast-wrap');
    if (!wrap) return;
    var el = document.createElement('div');
    el.className = 'toast' + (type === 'bad' ? ' bad' : '');
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity .3s';
      setTimeout(function () { el.remove(); }, 320);
    }, 3400);
  }

  /* Header menu & scroll effects */
  var header = $('header.site'), toggle = $('.toggle'), timeline = $('.timeline');
  function menu(open) {
    header.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', open);
  }
  toggle.addEventListener('click', function () { menu(!header.classList.contains('open')); });
  $$('nav a').forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });

  /* Reliable section scroll + reveal for in-page and cross-page #hash links (e.g. About Us) */
  function revealAndScrollTo(hash, smooth) {
    if (!hash || hash.length < 2) return;
    var target = null;
    try { target = document.querySelector(hash); } catch (err) { return; }
    if (!target) return;
    target.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('show'); });
    if (target.classList.contains('reveal')) target.classList.add('show');
    var offset = header ? header.offsetHeight : 88;
    var top = target.getBoundingClientRect().top + scrollY - offset + 2;
    scrollTo({ top: Math.max(0, top), behavior: smooth && !calm ? 'smooth' : 'auto' });
  }

  $$('a[href^="#"]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var href = a.getAttribute('href');
      if (!href || href === '#') return;
      var target = null;
      try { target = document.querySelector(href); } catch (err) { return; }
      if (!target) return;
      e.preventDefault();
      if (history.pushState) history.pushState(null, '', href);
      revealAndScrollTo(href, true);
    });
  });

  if (location.hash) {
    setTimeout(function () { revealAndScrollTo(location.hash, false); }, 120);
    addEventListener('load', function () { revealAndScrollTo(location.hash, false); }, { once: true });
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      menu(false);
      closeServiceModal();
      closeArticleModal();
    }
  });

  function onScroll() {
    if (header) header.classList.toggle('scrolled', scrollY > 30);
    if (timeline) {
      var r = timeline.getBoundingClientRect();
      timeline.style.setProperty('--p', Math.max(0, Math.min(1, (innerHeight * .7 - r.top) / r.height)));
    }
  }
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (list) {
      list.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('show');
        if (e.target.parentNode && e.target.parentNode.classList.contains('flow')) {
          e.target.parentNode.classList.add('drawn');
        }
        io.unobserve(e.target);
      });
    }, { threshold: .1 });
    $$('.reveal').forEach(function (el) { io.observe(el); });
  } else {
    $$('.reveal').forEach(function (el) { el.classList.add('show'); });
  }

  /* Service graphics follow the card being read */
  /* === Interactive Our Process Showcase === */
  (function () {
    var wrap = $('#process-showcase');
    if (!wrap) return;
    var stageEl = $('.proc-stage', wrap);
    var tabs = $$('.proc-step', wrap);
    var panels = $$('.proc-panel', wrap);
    var fill = $('#proc-track-fill', wrap);
    var autoBtns = $$('.proc-auto-toggle', wrap);
    var total = tabs.length;
    if (!total) return;

    var active = 0;
    var playing = !calm;
    var hovered = false;
    var timer = null;
    var inView = false;
    var DURATION = 5800;

    function restartBar() {
      var bar = $('#proc-auto-bar', wrap);
      if (!bar || !stageEl) return;
      stageEl.classList.remove('is-playing');
      void bar.offsetWidth;
      if (playing && inView) stageEl.classList.add('is-playing');
      stageEl.classList.toggle('is-paused', hovered);
    }

    function stopTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }

    function startTimer() {
      stopTimer();
      if (!playing || hovered || !inView || calm) return;
      timer = setInterval(function () {
        setStep((active + 1) % total, false);
      }, DURATION);
    }

    function updateAutoBtn() {
      autoBtns.forEach(function (btn) {
        btn.textContent = playing ? 'Pause Tour' : 'Auto Tour';
        btn.setAttribute('aria-pressed', String(!playing));
      });
    }

    function setStep(idx, byUser) {
      active = (idx + total) % total;
      wrap.dataset.activeStep = String(active);
      if (fill) fill.style.width = ((active / Math.max(1, total - 1)) * 100) + '%';

      tabs.forEach(function (t, i) {
        var on = i === active;
        t.classList.toggle('is-active', on);
        t.classList.toggle('is-done', i < active);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach(function (p, i) {
        var on = i === active;
        p.hidden = !on;
        p.classList.remove('is-active');
        if (on) {
          void p.offsetWidth;
          p.classList.add('is-active');
        }
      });

      if (byUser) {
        playing = false;
        stopTimer();
        updateAutoBtn();
        if (stageEl) stageEl.classList.remove('is-playing');
      } else {
        restartBar();
      }
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { setStep(i, true); });
      t.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
          e.preventDefault();
          var next = (i + 1) % total;
          setStep(next, true);
          tabs[next].focus();
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
          e.preventDefault();
          var prev = (i - 1 + total) % total;
          setStep(prev, true);
          tabs[prev].focus();
        } else if (e.key === 'Home') {
          e.preventDefault();
          setStep(0, true);
          tabs[0].focus();
        } else if (e.key === 'End') {
          e.preventDefault();
          setStep(total - 1, true);
          tabs[total - 1].focus();
        }
      });
    });

    $$('.proc-nav-btn', wrap).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var dir = Number(btn.dataset.procDir) || 1;
        setStep(active + dir, true);
      });
    });

    autoBtns.forEach(function (btn) {
      btn.addEventListener('click', function () {
        playing = !playing;
        updateAutoBtn();
        if (playing) { inView = true; startTimer(); restartBar(); }
        else { stopTimer(); if (stageEl) stageEl.classList.remove('is-playing'); }
      });
    });

    if (stageEl) {
      stageEl.addEventListener('mouseenter', function () {
        hovered = true;
        stageEl.classList.add('is-paused');
        stopTimer();
      });
      stageEl.addEventListener('mouseleave', function () {
        hovered = false;
        stageEl.classList.remove('is-paused');
        if (playing && inView) { startTimer(); restartBar(); }
      });
    }

    if ('IntersectionObserver' in window) {
      var pIo = new IntersectionObserver(function (entries) {
        entries.forEach(function (ent) {
          inView = ent.isIntersecting;
          if (inView && playing && !hovered) { startTimer(); restartBar(); }
          else { stopTimer(); if (stageEl) stageEl.classList.remove('is-playing'); }
        });
      }, { threshold: 0.25 });
      pIo.observe(wrap);
    } else {
      inView = true;
      startTimer();
      restartBar();
    }

    updateAutoBtn();
    setStep(0, false);
  })();

  var cards = $$('.svc .card'), scenes = $$('.stage .sc'), stage = $('.stage'), label = $('#stage-label');
  var labels = ['Social Media', 'Branding & Design', 'Websites', 'SEO & Google', 'Video & Content', 'Advertising'];
  var tones = ['#EDE4D3', '#F1E6DA', '#E3E8E0', '#E0EADF', '#EBE3DD', '#EFE6CF'], current = -1;
  function pick() {
    if (!stage || !cards.length) return;
    var box = stage.getBoundingClientRect();
    var line = innerWidth <= 760 ? (box.bottom + innerHeight) / 2 : innerHeight * .5, best = 0, dist = 1e9;
    cards.forEach(function (c, i) {
      var r = c.getBoundingClientRect(), d = line < r.top ? r.top - line : line > r.bottom ? line - r.bottom : 0;
      if (d < dist) { dist = d; best = i; }
    });
    if (best === current) return;
    current = best;
    cards.forEach(function (c, i) { c.classList.toggle('active', i === best); });
    scenes.forEach(function (x, i) { x.classList.toggle('on', i === best); });
    stage.style.backgroundColor = tones[best];
    label.textContent = labels[best];
  }
  if (stage && cards.length) {
    addEventListener('scroll', pick, { passive: true });
    addEventListener('resize', pick);
    pick();
  }

  /* Living background particles */
  (function () {
    var cv = $('#net');
    if (!cv) return;
    var cx = cv.getContext('2d'), w, h, pts = [], last = 0;
    function size() {
      w = cv.width = innerWidth; h = cv.height = innerHeight; pts = [];
      for (var i = 0, n = w < 700 ? 18 : 42; i < n; i++) {
        pts.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35 });
      }
      draw();
    }
    function draw() {
      cx.clearRect(0, 0, w, h);
      pts.forEach(function (p, i) {
        p.x = (p.x + p.vx + w) % w; p.y = (p.y + p.vy + h) % h;
        cx.fillStyle = 'rgba(127,95,44,.35)'; cx.beginPath(); cx.arc(p.x, p.y, 2, 0, 7); cx.fill();
        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j], d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d < 130) {
            cx.strokeStyle = 'rgba(18,58,52,' + (.16 * (1 - d / 130)) + ')';
            cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(q.x, q.y); cx.stroke();
          }
        }
      });
    }
    function loop(t) { if (t - last > 33) { last = t; draw(); } requestAnimationFrame(loop); }
    var oldW = innerWidth;
    addEventListener('resize', function () { if (innerWidth !== oldW) { oldW = innerWidth; size(); } });
    size();
    if (!calm) requestAnimationFrame(loop);
  })();

  /* Work portfolio dynamic renderer + filter */
  var activeWorkFilter = 'all';

  function bindWorkFilters() {
    $$('#work .filters button').forEach(function (b) {
      b.addEventListener('click', function () {
        activeWorkFilter = b.dataset.f;
        $$('#work .filters button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        $$('.project').forEach(function (p) {
          p.hidden = activeWorkFilter !== 'all' && p.dataset.c.split(' ').indexOf(activeWorkFilter) < 0;
          p.classList.add('show');
        });
      });
    });
  }
  bindWorkFilters();

  function renderProjects(data) {
    var grid = $('#work .work-grid');
    if (!grid || !Array.isArray(data.projects)) return;
    var items = data.projects
      .filter(function (p) { return p.status !== 'hidden'; })
      .sort(function (a, b) { return (Number(a.order) || 99) - (Number(b.order) || 99); });

    if (!items.length) {
      grid.innerHTML = '<div class="empty-state">Portfolio projects are coming soon. Add projects from the Admin Panel.</div>';
      return;
    }

    grid.innerHTML = items.map(function (p) {
      var cats = Array.isArray(p.categories) ? p.categories.join(' ') : 'social';
      var img = S.safeUrl(p.coverUrl || '');
      var url = S.safeUrl(p.linkUrl || '');
      var isHidden = activeWorkFilter !== 'all' && cats.split(' ').indexOf(activeWorkFilter) < 0;
      return (
        '<article class="project show" data-c="' + esc(cats) + '"' + (isHidden ? ' hidden' : '') + '>' +
          '<div class="cover' + (p.coverStyle === 'sand' ? ' alt' : '') + '">' +
            (img ? '<img src="' + esc(img) + '" alt="' + esc(p.title) + '" loading="lazy">' : '') +
            esc(p.title) +
          '</div>' +
          '<div class="body">' +
            '<h3>' + esc(p.title) + '</h3>' +
            '<p>' + esc(p.description || '') + '</p>' +
            (Array.isArray(p.tags) && p.tags.length ? '<ul class="tags">' + p.tags.map(function (tg) { return '<li>' + esc(tg) + '</li>'; }).join('') + '</ul>' : '') +
            (url ? '<a class="btn btn-secondary" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(p.linkLabel || 'View on Instagram ↗') + '</a>' : '') +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  /* Complete Services Directory dynamic renderer + click-to-open detail modal */
  var activeDirFilter = 'all';
  var serviceModal = $('#service-modal');
  var serviceModalContent = $('#service-modal-content');
  var serviceModalClose = $('#service-modal-close');
  var lastServiceTrigger = null;

  function openServiceModal(id, triggerEl) {
    if (!serviceModal || !serviceModalContent) return;
    var data = S.load();
    var svc = (data.services || []).find(function (s) { return s.id === id; });
    if (!svc) return;
    lastServiceTrigger = triggerEl || document.activeElement;
    var img = S.safeUrl(svc.imageUrl || '');
    var wa = String((data.settings && data.settings.whatsapp) || '917877388678').replace(/\D/g, '');
    if (wa.length === 10) wa = '91' + wa;
    var waHref = 'https://wa.me/' + encodeURIComponent(wa) + '?text=' + encodeURIComponent('Hi IKSY Digital, I would like to know more about your ' + svc.title + ' service.');
    var listHtml = Array.isArray(svc.items) && svc.items.length
      ? '<ul class="svc-modal-list">' + svc.items.map(function (it) { return '<li>' + esc(it) + '</li>'; }).join('') + '</ul>'
      : '<p style="color:var(--muted)">Custom deliverables tailored to your business goals.</p>';

    serviceModalContent.innerHTML =
      '<div class="svc-modal-hero' + (img ? '' : ' no-img') + '">' +
        (img ? '<img src="' + esc(img) + '" alt="' + esc(svc.title) + '">' : '') +
        '<div class="svc-modal-hero-inner">' +
          '<span class="svc-modal-ico"><svg class="ico"><use href="#' + esc(svc.icon || 'i-social') + '"/></svg></span>' +
          '<div>' +
            '<span class="svc-modal-eyebrow">Service Details</span>' +
            '<h2 id="service-modal-title">' + esc(svc.title) + '</h2>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="svc-modal-body">' +
        (svc.subtitle ? '<p class="svc-modal-sub">' + esc(svc.subtitle) + '</p>' : '') +
        '<h3 class="svc-modal-heading">What’s Included</h3>' +
        listHtml +
      '</div>' +
      '<div class="article-actions">' +
        '<button type="button" class="btn btn-primary" id="svc-modal-enquire">' + esc(svc.ctaText || 'Enquire About This Service →') + '</button>' +
        '<a class="btn btn-secondary" href="' + waHref + '" target="_blank" rel="noopener noreferrer">Chat on WhatsApp</a>' +
        '<button type="button" class="btn btn-secondary" id="svc-modal-done">Close</button>' +
      '</div>';

    serviceModal.hidden = false;
    requestAnimationFrame(function () {
      serviceModal.classList.add('open');
      if (serviceModalClose) serviceModalClose.focus();
    });
    document.body.style.overflow = 'hidden';

    var enquireBtn = $('#svc-modal-enquire');
    if (enquireBtn) {
      enquireBtn.addEventListener('click', function () {
        var opt = svc.serviceOption || 'Custom Package';
        closeServiceModal(true);
        var contactEl = document.getElementById('contact');
        var svcSelect = document.getElementById('service');
        if (!contactEl) {
          location.href = 'contact.html?service=' + encodeURIComponent(opt);
          return;
        }
        if (svcSelect) svcSelect.value = opt;
        revealAndScrollTo('#contact', true);
        if (svcSelect) setTimeout(function () { svcSelect.focus({ preventScroll: true }); }, 500);
      });
    }
    var doneBtn = $('#svc-modal-done');
    if (doneBtn) doneBtn.addEventListener('click', function () { closeServiceModal(); });
  }

  function closeServiceModal(skipFocusRestore) {
    if (!serviceModal || serviceModal.hidden) return;
    serviceModal.classList.remove('open');
    document.body.style.overflow = '';
    setTimeout(function () {
      serviceModal.hidden = true;
      if (!skipFocusRestore && lastServiceTrigger && typeof lastServiceTrigger.focus === 'function') {
        lastServiceTrigger.focus();
      }
      lastServiceTrigger = null;
    }, 260);
  }
  if (serviceModalClose) serviceModalClose.addEventListener('click', function () { closeServiceModal(); });
  if (serviceModal) {
    serviceModal.addEventListener('click', function (e) {
      if (e.target === serviceModal) closeServiceModal();
    });
  }

  function bindPickServiceButtons(root) {
    $$('[data-pick-service]', root || document).forEach(function (btn) {
      if (btn.dataset.svcBound) return;
      btn.dataset.svcBound = '1';
      btn.addEventListener('click', function () {
        var opt = btn.dataset.pickService || 'Custom Package';
        var contactEl = document.getElementById('contact');
        var svcSelect = document.getElementById('service');
        if (!contactEl) {
          location.href = 'contact.html?service=' + encodeURIComponent(opt);
          return;
        }
        if (svcSelect) svcSelect.value = opt;
        revealAndScrollTo('#contact', true);
        if (svcSelect) setTimeout(function () { svcSelect.focus({ preventScroll: true }); }, 500);
      });
    });
  }

  function bindOpenServiceTiles(root) {
    $$('[data-open-service]', root || document).forEach(function (tile) {
      if (tile.dataset.openBound) return;
      tile.dataset.openBound = '1';
      tile.addEventListener('click', function () {
        openServiceModal(tile.dataset.openService, tile);
      });
    });
  }

  function renderServices(data) {
    var grid = $('#services .dir-grid');
    var filters = $('#services .dir-filters');
    if (!grid || !filters || !Array.isArray(data.services)) return;

    var items = data.services
      .filter(function (s) { return s.status !== 'hidden'; })
      .sort(function (a, b) { return (Number(a.order) || 99) - (Number(b.order) || 99); });

    if (activeDirFilter !== 'all' && !items.some(function (s) { return s.cat === activeDirFilter; })) {
      activeDirFilter = 'all';
    }

    filters.innerHTML =
      '<button type="button" data-dir="all" aria-pressed="' + (activeDirFilter === 'all') + '">All Services (' + items.length + ')</button>' +
      items.map(function (s) {
        return '<button type="button" data-dir="' + esc(s.cat) + '" aria-pressed="' + (activeDirFilter === s.cat) + '">' + esc(s.title) + '</button>';
      }).join('');

    filters.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        activeDirFilter = b.dataset.dir;
        filters.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
        grid.querySelectorAll('.dir-card').forEach(function (card) {
          card.hidden = activeDirFilter !== 'all' && card.dataset.dirCat !== activeDirFilter;
          card.classList.add('show');
        });
      });
    });

    if (!items.length) {
      grid.innerHTML = '<div class="empty-state">Services are being updated. Add them from the Admin Panel.</div>';
      return;
    }

    grid.innerHTML = items.map(function (s) {
      var img = S.safeUrl(s.imageUrl || '');
      var isHidden = activeDirFilter !== 'all' && s.cat !== activeDirFilter;
      return (
        '<button type="button" class="dir-card dir-tile show" data-dir-cat="' + esc(s.cat) + '" data-open-service="' + esc(s.id) + '" aria-haspopup="dialog"' + (isHidden ? ' hidden' : '') + '>' +
          '<div class="dir-media">' +
            (img ? '<img src="' + esc(img) + '" alt="' + esc(s.title) + '" loading="lazy">' : '') +
          '</div>' +
          '<div class="dir-tile-body">' +
            '<h3>' + esc(s.title) + '</h3>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    bindOpenServiceTiles(grid);
    bindPickServiceButtons();
  }
  bindOpenServiceTiles();
  bindPickServiceButtons();

  /* === Dynamic Settings Sync (Contact & Footer) === */
  function renderContactSettings(data) {
    var st = data.settings || {};
    var phone = st.phone || '+91 90793 69668';
    var phoneRaw = st.phoneRaw || phone.replace(/[^\d+]/g, '');
    var wa = String(st.whatsapp || '917877388678').replace(/\D/g, '');
    if (wa.length === 10) wa = '91' + wa;
    var waDisp = st.whatsappDisplay || '+91 78773 88678';
    var email = st.email || 'iksydigital@gmail.com';
    var ig = String(st.instagram || 'iksydigital').replace(/^@+/, '');

    var direct = $('#direct-links');
    if (direct) {
      direct.innerHTML =
        '<li><a href="tel:' + esc(phoneRaw) + '"><small>Call</small>' + esc(phone) + '</a></li>' +
        '<li><a href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener noreferrer"><small>WhatsApp</small>' + esc(waDisp) + ' — Chat with us</a></li>' +
        '<li><a href="mailto:' + esc(email) + '"><small>Email</small>' + esc(email) + '</a></li>' +
        '<li><a href="https://www.instagram.com/' + esc(ig) + '/" target="_blank" rel="noopener noreferrer"><small>Instagram</small>@' + esc(ig) + '</a></li>';
    }
    var city = st.city || '45 Ganga Colony, Near Sadhna Nursing Home, Khatipura Road, Jaipur 302012';
    var mapUrl = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(city);
    var ICON_PIN = '<span class="f-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg></span>';
    var ICON_PHONE = '<span class="f-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72c.12.96.36 1.9.7 2.81a2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0122 16.92z"/></svg></span>';
    var ICON_MAIL = '<span class="f-ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M22 6l-10 7L2 6"/></svg></span>';
    var ICON_IG = '<span class="f-ico ig" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".8" fill="currentColor" stroke="none"/></svg></span>';
    var ICON_WA = '<span class="f-ico wa" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M20.52 3.48A11.86 11.86 0 0012.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.14 1.6 5.95L0 24l6.33-1.66a11.85 11.85 0 005.73 1.46h.01c6.55 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42zM12.07 21.8h-.01a9.87 9.87 0 01-5.03-1.38l-.36-.21-3.75.98 1-3.66-.24-.38a9.86 9.86 0 01-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.13 1.03 7 2.9a9.82 9.82 0 012.89 7c0 5.46-4.44 9.89-9.89 9.89zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.04-.17-.3-.02-.46.13-.6.13-.13.3-.35.44-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.51l-.57-.01c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.06 2.88 1.21 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35z"/></svg></span>';

    var foot = $('#footer-links');
    if (foot) {
      foot.innerHTML =
        '<li><a href="tel:' + esc(phoneRaw) + '">' + ICON_PHONE + '<span>' + esc(phone) + '</span></a></li>' +
        '<li><a href="mailto:' + esc(email) + '">' + ICON_MAIL + '<span>' + esc(email) + '</span></a></li>' +
        '<li><a href="https://www.instagram.com/' + esc(ig) + '/" target="_blank" rel="noopener noreferrer">' + ICON_IG + '<span>@' + esc(ig) + '</span></a></li>' +
        '<li><a href="https://wa.me/' + esc(wa) + '" target="_blank" rel="noopener noreferrer">' + ICON_WA + '<span>' + esc(waDisp) + '</span></a></li>' +
        '<li><a href="' + mapUrl + '" target="_blank" rel="noopener noreferrer">' + ICON_PIN + '<span>' + esc(city) + '</span></a></li>';
    }
    var form = $('#enquiry');
    if (form) form.action = 'https://formsubmit.co/' + encodeURIComponent(email);
  }

  /* === Testimonials Section === */
  function starsHtml(n) {
    var r = Math.max(1, Math.min(5, Number(n) || 5)), out = '';
    for (var i = 1; i <= 5; i++) out += '<span class="' + (i <= r ? '' : 'off') + '">★</span>';
    return '<span class="stars" aria-label="' + r + ' out of 5 stars">' + out + '</span>';
  }

  function renderTestimonials(data) {
    var grid = $('#testimonials-grid');
    if (!grid) return;
    var items = (data.testimonials || [])
      .filter(function (t) { return t.status !== 'hidden'; })
      .sort(function (a, b) {
        if (!!b.featured !== !!a.featured) return b.featured ? 1 : -1;
        return (Number(a.order) || 99) - (Number(b.order) || 99);
      });

    var sumEl = $('#rating-summary');
    if (items.length) {
      var avg = items.reduce(function (s, t) { return s + (Number(t.rating) || 5); }, 0) / items.length;
      if (sumEl) {
        sumEl.hidden = false;
        $('#rating-text').textContent = avg.toFixed(1) + ' / 5 from ' + items.length + ' client' + (items.length > 1 ? 's' : '');
      }
    } else if (sumEl) {
      sumEl.hidden = true;
    }

    if (!items.length) {
      grid.innerHTML = '<div class="empty-state">Client testimonials are coming soon. Add your first review from the Admin Panel.</div>';
      return;
    }

    grid.innerHTML = items.map(function (t) {
      var photo = S.safeUrl(t.photoUrl);
      var av = photo ? '<img src="' + esc(photo) + '" alt="' + esc(t.name) + '" loading="lazy">' : esc(S.initials(t.name));
      return (
        '<article class="t-card' + (t.featured ? ' is-featured' : '') + '">' +
        (t.featured ? '<span class="t-badge">Featured</span>' : '') +
        '<span class="t-quote-mark" aria-hidden="true">“</span>' +
        '<div style="margin-bottom:.75rem">' + starsHtml(t.rating) + '</div>' +
        '<blockquote>' + esc(t.quote) + '</blockquote>' +
        '<div class="t-meta">' +
          '<div class="t-avatar">' + av + '</div>' +
          '<div class="t-author"><strong>' + esc(t.name) + '</strong><span>' + esc(t.role || t.company || '') + '</span></div>' +
        '</div>' +
        (t.service ? '<span class="t-service">' + esc(t.service) + '</span>' : '') +
        '</article>'
      );
    }).join('');
  }

  /* === Blogs Section & Reader Modal === */
  var activeBlogCat = 'All';
  var blogSearchQuery = '';

  function renderBlogs(data) {
    var filterWrap = $('#blog-filters');
    var grid = $('#blogs-grid');
    if (!grid || !filterWrap) return;

    var published = (data.blogs || [])
      .filter(function (b) { return b.status === 'published'; })
      .sort(function (a, b) {
        if (!!b.featured !== !!a.featured) return b.featured ? 1 : -1;
        return String(b.date || '').localeCompare(String(a.date || ''));
      });

    var cats = ['All'];
    published.forEach(function (b) {
      if (b.category && cats.indexOf(b.category) < 0) cats.push(b.category);
    });
    if (cats.indexOf(activeBlogCat) < 0) activeBlogCat = 'All';

    filterWrap.innerHTML = cats.map(function (c) {
      return '<button type="button" data-cat="' + esc(c) + '" aria-pressed="' + (c === activeBlogCat) + '">' + esc(c) + '</button>';
    }).join('');

    filterWrap.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeBlogCat = btn.dataset.cat;
        renderBlogs(S.load());
      });
    });

    var q = blogSearchQuery.toLowerCase();
    var filtered = published.filter(function (b) {
      var catOk = activeBlogCat === 'All' || b.category === activeBlogCat;
      var qOk = !q || [b.title, b.excerpt, b.category, b.author].join(' ').toLowerCase().indexOf(q) >= 0;
      return catOk && qOk;
    });

    if (!filtered.length) {
      grid.innerHTML = '<div class="empty-state">No matching articles found. Try another category or publish a new blog from the Admin Panel.</div>';
      return;
    }

    grid.innerHTML = filtered.map(function (b, idx) {
      var img = S.safeUrl(b.coverUrl);
      var theme = b.coverTheme || 'forest';
      var featuredClass = (idx === 0 && b.featured && activeBlogCat === 'All' && !q) ? ' is-featured' : '';
      return (
        '<article class="b-card' + featuredClass + '">' +
          '<div class="b-cover theme-' + esc(theme) + '">' +
            (img ? '<img src="' + esc(img) + '" alt="' + esc(b.title) + '" loading="lazy">' : '') +
            '<div class="b-cover-top">' +
              '<span class="b-cat">' + esc(b.category || 'Insights') + '</span>' +
              (b.featured ? '<span class="b-feat-pill">Featured</span>' : '') +
            '</div>' +
            '<span class="b-cover-monogram">' + esc(b.category || 'IKSY Journal') + '</span>' +
          '</div>' +
          '<div class="b-body">' +
            '<div class="b-meta"><span>' + esc(S.fmtDate(b.date)) + '</span><span>' + esc(b.readTime || '4 min read') + '</span></div>' +
            '<h3>' + esc(b.title) + '</h3>' +
            '<p>' + esc(b.excerpt) + '</p>' +
            '<div class="b-foot">' +
              '<span class="b-author">By ' + esc(b.author || 'IKSY Digital') + '</span>' +
              '<button type="button" class="b-read" data-read="' + esc(b.id) + '">Read Article →</button>' +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    grid.querySelectorAll('[data-read]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openArticleModal(btn.dataset.read);
      });
    });
  }

  var blogSearchInput = $('#blog-search');
  if (blogSearchInput) {
    blogSearchInput.addEventListener('input', function () {
      blogSearchQuery = this.value.trim();
      renderBlogs(S.load());
    });
  }

  var articleModal = $('#article-modal');
  var articleModalContent = $('#article-modal-content');
  var articleModalClose = $('#article-modal-close');

  function openArticleModal(id) {
    var data = S.load();
    var post = (data.blogs || []).find(function (b) { return b.id === id; });
    if (!post) return;
    var theme = post.coverTheme || 'forest';
    var wa = (data.settings && data.settings.whatsapp) || '917877388678';
    var waHref = 'https://wa.me/' + encodeURIComponent(wa) + '?text=' + encodeURIComponent('Hi IKSY Digital, I read your article "' + post.title + '" and would love to discuss this for my business.');

    articleModalContent.innerHTML =
      '<div class="article-hero theme-' + esc(theme) + '">' +
        '<span class="b-cat">' + esc(post.category || 'Insights') + '</span>' +
        '<h2 id="article-modal-title">' + esc(post.title) + '</h2>' +
        '<div class="b-meta">' +
          '<span>By ' + esc(post.author || 'IKSY Digital') + '</span>' +
          '<span>' + esc(S.fmtDate(post.date)) + '</span>' +
          '<span>' + esc(post.readTime || '4 min read') + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="article-body">' +
        (post.excerpt ? '<p style="font:italic 500 1.28rem/1.55 var(--serif);color:var(--forest);margin-bottom:1.4rem">' + esc(post.excerpt) + '</p>' : '') +
        S.renderArticle(post.content) +
      '</div>' +
      '<div class="article-actions">' +
        '<a class="btn btn-primary" href="contact.html" id="article-enquire-btn">Work With IKSY →</a>' +
        '<a class="btn btn-secondary" href="' + waHref + '" target="_blank" rel="noopener">Discuss on WhatsApp</a>' +
        '<button type="button" class="btn btn-secondary" id="article-copy-btn">Copy Article Title</button>' +
      '</div>';

    articleModal.hidden = false;
    requestAnimationFrame(function () {
      articleModal.classList.add('open');
      articleModalClose.focus();
    });
    document.body.style.overflow = 'hidden';

    $('#article-enquire-btn').addEventListener('click', function () { closeArticleModal(); });
    $('#article-copy-btn').addEventListener('click', function () {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(post.title + ' — ' + location.href.split('#')[0]).then(function () {
          toast('Article link copied!');
        }).catch(function () { toast('Copied title: ' + post.title); });
      } else {
        toast('Article ready to share!');
      }
    });
  }

  function closeArticleModal() {
    if (!articleModal || articleModal.hidden) return;
    articleModal.classList.remove('open');
    document.body.style.overflow = '';
    setTimeout(function () { articleModal.hidden = true; }, 260);
  }
  if (articleModalClose) articleModalClose.addEventListener('click', closeArticleModal);
  if (articleModal) {
    articleModal.addEventListener('click', function (e) {
      if (e.target === articleModal) closeArticleModal();
    });
  }

  /* === Client Login & Interactive Portal === */
  var activePortalTab = 'overview';

  function statusLabel(s) {
    var map = {
      pending: 'Pending',
      in_review: 'In Review',
      approved: 'Approved',
      revision: 'Needs Revision',
      paid: 'Paid',
      overdue: 'Overdue',
      active: 'Active',
      paused: 'Paused'
    };
    return map[s] || s;
  }

  function updateNavPortalButton(client) {
    var btn = $('#nav-portal-link');
    if (!btn) return;
    if (client) {
      btn.classList.add('logged');
      btn.querySelector('span').textContent = client.businessName || 'My Portal';
    } else {
      btn.classList.remove('logged');
      btn.querySelector('span').textContent = 'Client Login';
    }
  }

  function renderPortal(data) {
    var loginView = $('#portal-login-view');
    var dashView = $('#portal-dash-view');
    if (!loginView || !dashView) return;

    var clientId = S.getClientSession();
    var client = clientId ? (data.clients || []).find(function (c) { return c.id === clientId; }) : null;

    if (!client) {
      if (clientId) S.clearClientSession();
      loginView.hidden = false;
      dashView.hidden = true;
      updateNavPortalButton(null);
      return;
    }

    loginView.hidden = true;
    dashView.hidden = false;
    updateNavPortalButton(client);

    var dels = client.deliverables || [];
    var invs = client.invoices || [];
    var files = client.files || [];
    var pendingCount = dels.filter(function (d) { return d.status === 'pending' || d.status === 'in_review'; }).length;
    var unpaidTotal = invs.filter(function (i) { return i.status !== 'paid'; }).reduce(function (s, i) { return s + (Number(i.amount) || 0); }, 0);
    var myMsgs = (data.enquiries || []).filter(function (e) { return e.source === 'client_portal' && e.clientId === client.id; });

    dashView.innerHTML =
      '<div class="portal-dash-head">' +
        '<div>' +
          '<span class="badge badge-' + esc(client.status || 'active') + '" style="margin-bottom:.45rem">' + esc(statusLabel(client.status || 'active')) + ' Client</span>' +
          '<h3>Welcome, ' + esc(client.name) + '</h3>' +
          '<p>' + esc(client.businessName) + ' · ' + esc(client.plan || 'Digital Growth Plan') + '</p>' +
        '</div>' +
        '<div class="portal-dash-actions">' +
          '<a class="btn btn-secondary" href="https://wa.me/' + esc((data.settings && data.settings.whatsapp) || '917877388678') + '" target="_blank" rel="noopener noreferrer">WhatsApp Support</a>' +
          '<button type="button" class="btn btn-primary" id="client-logout-btn">Sign Out</button>' +
        '</div>' +
      '</div>' +

      '<div class="portal-kpis">' +
        '<div class="p-kpi"><small>Project Progress</small><strong>' + esc(Number(client.progress) || 0) + '%</strong><div class="p-bar"><span style="width:' + Math.max(0, Math.min(100, Number(client.progress) || 0)) + '%"></span></div></div>' +
        '<div class="p-kpi"><small>Deliverables</small><strong>' + dels.length + ' total</strong><div style="font-size:.78rem;color:var(--muted);margin-top:.35rem">' + pendingCount + ' pending / in review</div></div>' +
        '<div class="p-kpi"><small>Due Balance</small><strong>' + esc(S.fmtMoney(unpaidTotal)) + '</strong><div style="font-size:.78rem;color:var(--muted);margin-top:.35rem">' + invs.filter(function (i) { return i.status === 'paid'; }).length + ' of ' + invs.length + ' paid</div></div>' +
        '<div class="p-kpi"><small>Next Review</small><strong style="font-size:1.22rem">' + esc(S.fmtDate(client.nextReview)) + '</strong><div style="font-size:.78rem;color:var(--muted);margin-top:.35rem">' + esc(client.manager || 'IKSY Desk') + '</div></div>' +
      '</div>' +

      '<div class="portal-tabs" role="tablist" aria-label="Client portal sections">' +
        '<button type="button" role="tab" data-ptab="overview" aria-selected="' + (activePortalTab === 'overview') + '">Overview &amp; Deliverables</button>' +
        '<button type="button" role="tab" data-ptab="invoices" aria-selected="' + (activePortalTab === 'invoices') + '">Invoices</button>' +
        '<button type="button" role="tab" data-ptab="files" aria-selected="' + (activePortalTab === 'files') + '">Shared Files</button>' +
        '<button type="button" role="tab" data-ptab="messages" aria-selected="' + (activePortalTab === 'messages') + '">Message Team (' + myMsgs.length + ')</button>' +
      '</div>' +

      '<div class="portal-panel" data-ppanel="overview"' + (activePortalTab !== 'overview' ? ' hidden' : '') + '>' +
        '<div class="p-notes-box">' +
          '<strong>Latest Update · ' + esc(client.projectTitle || 'Active Campaign') + '</strong>' +
          '<p>' + esc(client.notes || 'Your team is actively working on your deliverables.') + '</p>' +
        '</div>' +
        '<div class="p-list">' +
          (dels.length ? dels.map(function (d) {
            var link = S.safeUrl(d.link);
            return (
              '<div class="p-item">' +
                '<div>' +
                  '<strong>' + esc(d.title) + '</strong>' +
                  '<small>Due: ' + esc(S.fmtDate(d.dueDate)) + '</small>' +
                '</div>' +
                '<div class="p-item-acts">' +
                  '<span class="badge badge-' + esc(d.status) + '">' + esc(statusLabel(d.status)) + '</span>' +
                  (link ? '<a class="p-btn-sm" href="' + esc(link) + '" target="_blank" rel="noopener">Open ↗</a>' : '') +
                  (d.status !== 'approved' ? '<button type="button" class="p-btn-sm approve" data-del-action="approved" data-del-id="' + esc(d.id) + '">Approve</button>' : '') +
                  (d.status !== 'revision' && d.status !== 'approved' ? '<button type="button" class="p-btn-sm warn" data-del-action="revision" data-del-id="' + esc(d.id) + '">Request Edit</button>' : '') +
                '</div>' +
              '</div>'
            );
          }).join('') : '<div class="empty-state">No deliverables assigned yet.</div>') +
        '</div>' +
      '</div>' +

      '<div class="portal-panel" data-ppanel="invoices"' + (activePortalTab !== 'invoices' ? ' hidden' : '') + '>' +
        (invs.length ? (
          '<div class="p-table-wrap"><table class="p-table"><thead><tr><th>Invoice #</th><th>Description</th><th>Due Date</th><th>Amount</th><th>Status</th></tr></thead><tbody>' +
          invs.map(function (i) {
            return '<tr><td><strong>' + esc(i.number) + '</strong></td><td>' + esc(i.description) + '</td><td>' + esc(S.fmtDate(i.dueDate)) + '</td><td><strong>' + esc(S.fmtMoney(i.amount)) + '</strong></td><td><span class="badge badge-' + esc(i.status) + '">' + esc(statusLabel(i.status)) + '</span></td></tr>';
          }).join('') +
          '</tbody></table></div>'
        ) : '<div class="empty-state">No invoices available yet.</div>') +
      '</div>' +

      '<div class="portal-panel" data-ppanel="files"' + (activePortalTab !== 'files' ? ' hidden' : '') + '>' +
        '<div class="p-list">' +
          (files.length ? files.map(function (f) {
            var url = S.safeUrl(f.url);
            return (
              '<div class="p-item">' +
                '<div><strong>' + esc(f.label) + '</strong><small>' + esc(url || 'Link pending') + '</small></div>' +
                (url ? '<a class="p-btn-sm" href="' + esc(url) + '" target="_blank" rel="noopener">Open File ↗</a>' : '') +
              '</div>'
            );
          }).join('') : '<div class="empty-state">No shared files uploaded yet.</div>') +
        '</div>' +
      '</div>' +

      '<div class="portal-panel" data-ppanel="messages"' + (activePortalTab !== 'messages' ? ' hidden' : '') + '>' +
        '<form class="p-msg-form" id="portal-msg-form">' +
          '<div><label for="pm-subject">Topic</label><input id="pm-subject" placeholder="e.g. Request extra festive reel" required></div>' +
          '<div><label for="pm-body">Message for ' + esc(client.manager || 'IKSY Team') + '</label><textarea id="pm-body" rows="3" placeholder="Share feedback, new offers, or shoot availability…" required></textarea></div>' +
          '<button type="submit" class="btn btn-primary" style="justify-self:start">Send Message →</button>' +
        '</form>' +
        (myMsgs.length ? (
          '<div class="p-list" style="margin-top:1.25rem">' +
          myMsgs.map(function (m) {
            return '<div class="p-item"><div><strong>' + esc(m.service || 'Portal Message') + '</strong><p style="margin:.25rem 0;color:var(--ink);font-size:.9rem">' + esc(m.message) + '</p><small>' + esc(S.fmtDate(m.createdAt)) + (m.notes ? ' · Reply/Note: ' + esc(m.notes) : '') + '</small></div><span class="badge badge-' + (m.status === 'new' ? 'pending' : 'approved') + '">' + esc(m.status) + '</span></div>';
          }).join('') +
          '</div>'
        ) : '') +
      '</div>';

    /* Bind dashboard events */
    $('#client-logout-btn').addEventListener('click', function () {
      S.clearClientSession();
      toast('Signed out of client portal.');
      renderPortal(S.load());
    });

    dashView.querySelectorAll('[data-ptab]').forEach(function (tab) {
      tab.addEventListener('click', function () {
        activePortalTab = tab.dataset.ptab;
        renderPortal(S.load());
      });
    });

    dashView.querySelectorAll('[data-del-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var cur = S.load();
        var cl = (cur.clients || []).find(function (c) { return c.id === client.id; });
        if (!cl) return;
        var del = (cl.deliverables || []).find(function (d) { return d.id === btn.dataset.delId; });
        if (!del) return;
        del.status = btn.dataset.delAction;
        S.save(cur);
        toast(btn.dataset.delAction === 'approved' ? 'Deliverable approved!' : 'Revision request sent to team.');
        renderPortal(cur);
      });
    });

    var msgForm = $('#portal-msg-form');
    if (msgForm) {
      msgForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var topic = $('#pm-subject').value.trim();
        var body = $('#pm-body').value.trim();
        if (!topic || !body) return;
        S.addEnquiry({
          source: 'client_portal',
          clientId: client.id,
          name: client.name,
          phone: client.phone || '',
          email: client.email,
          businessName: client.businessName,
          goal: 'Client Portal Message',
          service: topic,
          message: body
        });
        toast('Message sent to IKSY Digital!');
        renderPortal(S.load());
      });
    }
  }

  /* Free Digital Audit Form (saves to Admin inbox + sends via Formsubmit + WhatsApp option) */
  var auditForm = $('#free-audit-form');
  var auditStatus = $('#fa-status');
  if (auditForm && auditStatus) {
    var auditBtn = auditForm.querySelector('button[type="submit"]');
    var auditRules = {
      'fa-name': function (v) { return v.length > 1 ? '' : 'Please enter your full name.'; },
      'fa-phone': function (v) {
        var d = v.replace(/\D/g, '');
        return /^[+\d\s()-]+$/.test(v) && d.length >= 10 && d.length <= 15 ? '' : 'Please enter a valid 10–15 digit phone / WhatsApp number.';
      },
      'fa-email': function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Please enter a valid email address.'; },
      'fa-biz': function (v) { return v.length > 1 ? '' : 'Please enter your business or brand name.'; },
      'fa-industry': function (v) { return v ? '' : 'Please choose your business category.'; },
      'fa-city': function (v) { return v.length > 1 ? '' : 'Please enter your city or target location.'; }
    };
    var checkAudit = function (id) {
      var el = document.getElementById(id), msg = auditRules[id](el.value.trim());
      var errEl = document.getElementById(id + '-e');
      if (errEl) errEl.textContent = msg;
      el.setAttribute('aria-invalid', !!msg);
      return !msg;
    };
    Object.keys(auditRules).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () {
        if (this.getAttribute('aria-invalid') === 'true') checkAudit(id);
      });
    });

    auditForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = Object.keys(auditRules).filter(function (id) { return !checkAudit(id); });
      if (bad.length) {
        auditStatus.innerHTML = '<div class="status bad">Please complete the highlighted required fields.</div>';
        document.getElementById(bad[0]).focus();
        return;
      }

      var areas = $$('input[name="Audit Areas"]:checked').map(function (c) { return c.value; });
      var payload = {
        _subject: 'New Free Digital Audit Request - IKSY Digital',
        'Full Name': $('#fa-name').value.trim(),
        'Phone / WhatsApp': $('#fa-phone').value.trim(),
        email: $('#fa-email').value.trim(),
        'Business Name': $('#fa-biz').value.trim(),
        Industry: $('#fa-industry').value,
        'City / Location': $('#fa-city').value.trim(),
        'Monthly Budget': $('#fa-budget').value,
        'Website URL': $('#fa-site').value.trim(),
        'Instagram / Social Handle': $('#fa-social').value.trim(),
        'Audit Areas': areas.join(', ') || 'General Digital Audit',
        'Primary Goal': $('#fa-goal').value,
        'Challenges & Details': $('#fa-notes').value.trim()
      };

      S.addEnquiry({
        source: 'free_audit',
        name: payload['Full Name'],
        phone: payload['Phone / WhatsApp'],
        email: payload.email,
        businessName: payload['Business Name'],
        industry: payload.Industry,
        city: payload['City / Location'],
        budget: payload['Monthly Budget'],
        website: payload['Website URL'],
        social: payload['Instagram / Social Handle'],
        auditAreas: areas.join(', ') || 'General Digital Audit',
        goal: payload['Primary Goal'],
        service: 'Free Digital Audit: ' + (areas.join(', ') || 'General'),
        message: payload['Challenges & Details']
      });

      var storeData = S.load();
      var recipient = (storeData.settings && storeData.settings.email) || 'iksydigital@gmail.com';
      var wa = String((storeData.settings && storeData.settings.whatsapp) || '917877388678').replace(/\D/g, '');
      if (wa.length === 10) wa = '91' + wa;
      var waText = 'Hi IKSY Digital! I requested a Free Digital Audit.\n' +
        'Name: ' + payload['Full Name'] + '\n' +
        'Business: ' + payload['Business Name'] + ' (' + payload.Industry + ')\n' +
        'Location: ' + payload['City / Location'] + '\n' +
        'Audit Areas: ' + payload['Audit Areas'] +
        (payload['Instagram / Social Handle'] ? '\nInstagram: ' + payload['Instagram / Social Handle'] : '') +
        (payload['Website URL'] ? '\nWebsite: ' + payload['Website URL'] : '') +
        (payload['Monthly Budget'] ? '\nBudget: ' + payload['Monthly Budget'] : '') +
        (payload['Primary Goal'] ? '\nGoal: ' + payload['Primary Goal'] : '');
      var waHref = 'https://wa.me/' + encodeURIComponent(wa) + '?text=' + encodeURIComponent(waText);

      auditBtn.disabled = true;
      auditBtn.textContent = 'Submitting Request…';
      auditStatus.innerHTML = '';

      var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, 20000);
      fetch('https://formsubmit.co/ajax/' + encodeURIComponent(recipient), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(payload),
        signal: ctrl.signal
      })
        .then(function (r) {
          return r.json().then(function (j) {
            if (!r.ok || String(j.success) !== 'true') throw new Error(j.message);
          });
        })
        .then(function () {
          auditForm.reset();
          toast('Free Audit request submitted!');
          auditStatus.innerHTML = '<div class="audit-ok-box"><strong>Thank you! Your Free Digital Audit request is received.</strong>Our team will review your brand and reach out within 24–48 business hours.<br><a href="' + waHref + '" target="_blank" rel="noopener noreferrer">Send a quick copy on WhatsApp for faster response →</a></div>';
        })
        .catch(function () {
          toast('Audit saved in Admin inbox!');
          auditStatus.innerHTML = '<div class="audit-ok-box"><strong>Request saved!</strong>Your details are saved in our inbox. To send it instantly to our team:<br><a href="' + waHref + '" target="_blank" rel="noopener noreferrer">Send my Free Audit summary on WhatsApp →</a></div>';
        })
        .finally(function () {
          clearTimeout(timer);
          auditBtn.disabled = false;
          auditBtn.textContent = 'Claim My Free Digital Audit →';
        });
    });
  }

  /* Client Login Form */
  var loginForm = $('#client-login-form');
  var loginStatus = $('#c-login-status');
  if (loginForm) {
    loginForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = $('#c-email').value.trim().toLowerCase();
      var pass = $('#c-pass').value;
      var rem = $('#c-remember').checked;
      var data = S.load();
      var match = (data.clients || []).find(function (c) {
        return String(c.email || '').trim().toLowerCase() === email && String(c.password || '') === pass;
      });
      if (!match) {
        loginStatus.className = 'status bad';
        loginStatus.textContent = 'Invalid email or password. Try the demo buttons below or contact IKSY Digital.';
        return;
      }
      if (match.status === 'paused') {
        loginStatus.className = 'status bad';
        loginStatus.textContent = 'Your portal account is currently paused. Please contact our team.';
        return;
      }
      loginStatus.className = 'status';
      loginStatus.textContent = '';
      S.setClientSession(match.id, rem);
      activePortalTab = 'overview';
      toast('Welcome back, ' + match.name + '!');
      renderPortal(data);
    });

    $$('[data-demo]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $('#c-email').value = btn.dataset.demo;
        $('#c-pass').value = 'demo123';
        loginStatus.className = 'status';
        loginStatus.textContent = '';
      });
    });
  }

  /* Contact Enquiry Form (sends via Formsubmit + logs locally into Admin Panel) */
  var form = $('#enquiry'), status = $('#status'), button = form ? form.querySelector('button') : null;
  if (form && button) {
    form.noValidate = true;
    var rules = {
      name: function (v) { return v.length > 1 ? '' : 'Please enter your full name.'; },
      phone: function (v) {
        var d = v.replace(/\D/g, '');
        return /^[+\d\s()-]+$/.test(v) && d.length >= 10 && d.length <= 15 ? '' : 'Please enter a valid phone number (at least 10 digits).';
      },
      email: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Please enter a valid email address.'; }
    };
    var check = function (id) {
      var el = document.getElementById(id), msg = rules[id](el.value.trim());
      document.getElementById(id + '-e').textContent = msg;
      el.setAttribute('aria-invalid', !!msg);
      if (msg) el.setAttribute('aria-describedby', id + '-e');
      return !msg;
    };
    Object.keys(rules).forEach(function (id) {
      document.getElementById(id).addEventListener('input', function () {
        if (this.getAttribute('aria-invalid') === 'true') check(id);
      });
    });
    var say = function (type, text) { status.className = 'full status ' + type; status.textContent = text; };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var bad = Object.keys(rules).filter(function (id) { return !check(id); });
      if (bad.length) {
        say('bad', 'Please correct the highlighted fields.');
        document.getElementById(bad[0]).focus();
        return;
      }
      var data = {};
      new FormData(form).forEach(function (v, k) { data[k] = v; });

      /* Save into shared local store so Admin Panel sees every enquiry */
      S.addEnquiry({
        source: 'website',
        name: data['Full Name'] || '',
        phone: data['Phone Number'] || '',
        email: data['email'] || '',
        businessName: data['Business Name'] || '',
        website: data['Website'] || '',
        social: data['Social Handle'] || '',
        goal: data['Primary Goal'] || '',
        service: data['Service'] || '',
        message: data['Requirements'] || ''
      });

      var storeData = S.load();
      var recipient = (storeData.settings && storeData.settings.email) || 'iksydigital@gmail.com';
      var wa = (storeData.settings && storeData.settings.whatsapp) || '917877388678';

      button.disabled = true;
      button.textContent = 'Sending…';
      say('', '');
      var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, 20000);
      fetch('https://formsubmit.co/ajax/' + encodeURIComponent(recipient), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(data),
        signal: ctrl.signal
      })
        .then(function (r) {
          return r.json().then(function (j) {
            if (!r.ok || String(j.success) !== 'true') throw new Error(j.message);
          });
        })
        .then(function () {
          form.reset();
          say('ok', 'Thank you! Your enquiry has been sent and logged. We will get in touch with you.');
        })
        .catch(function () {
          say('bad', 'Saved in your Admin Enquiries inbox, though email delivery could not complete right now. ');
          var waA = document.createElement('a');
          waA.href = 'https://wa.me/' + encodeURIComponent(wa) + '?text=' + encodeURIComponent('Hi IKSY, I am ' + data['Full Name'] + ' (' + data['Phone Number'] + '). ' + (data['Requirements'] || 'I would like to discuss my business.'));
          waA.target = '_blank';
          waA.rel = 'noopener noreferrer';
          waA.textContent = 'Send on WhatsApp';
          status.appendChild(waA);
          status.appendChild(document.createTextNode(' or '));
          var mailA = document.createElement('a');
          mailA.href = 'mailto:' + encodeURIComponent(recipient) + '?subject=' + encodeURIComponent('New Enquiry from ' + (data['Full Name'] || 'Website')) + '&body=' + encodeURIComponent('Name: ' + (data['Full Name'] || '') + '\nPhone: ' + (data['Phone Number'] || '') + '\nEmail: ' + (data['email'] || '') + '\nBusiness: ' + (data['Business Name'] || '') + '\nGoal: ' + (data['Primary Goal'] || '') + '\nService: ' + (data['Service'] || '') + '\n\nMessage:\n' + (data['Requirements'] || ''));
          mailA.textContent = 'send via Email';
          status.appendChild(mailA);
        })
        .finally(function () {
          clearTimeout(timer);
          button.disabled = false;
          button.textContent = 'Send Your Enquiry →';
        });
    });
  }

  /* Initial render & live cross-tab sync with Admin Panel */
  try {
    var preSvc = new URLSearchParams(location.search).get('service');
    var preSvcSelect = document.getElementById('service');
    if (preSvc && preSvcSelect) preSvcSelect.value = preSvc;
  } catch (err) {}

  function renderAll() {
    var d = S.load();
    renderContactSettings(d);
    renderServices(d);
    renderProjects(d);
    renderTestimonials(d);
    renderBlogs(d);
  }
  renderAll();
  addEventListener('iksy:store-updated', renderAll);
  addEventListener('iksy:json-loaded', renderAll);
  addEventListener('storage', function (e) {
    if (e.key === S.KEY) renderAll();
  });
})();
