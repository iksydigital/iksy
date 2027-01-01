/* IKSY Digital — Admin Panel Logic */
(function () {
  'use strict';

  var S = window.IKSY_STORE;
  var esc = S.esc;
  var $ = function (s, root) { return (root || document).querySelector(s); };
  var $$ = function (s, root) { return Array.from((root || document).querySelectorAll(s)); };

  if (window.IKSY_LOGO) {
    $$('img[data-logo]').forEach(function (i) { i.src = window.IKSY_LOGO; });
  }

  var state = {
    view: 'overview',
    tSearch: '', tStatus: 'all',
    bSearch: '', bStatus: 'all', bCat: 'all',
    cSearch: '', cStatus: 'all',
    eSearch: '', eStatus: 'all', eSource: 'all'
  };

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
      setTimeout(function () { el.remove(); }, 300);
    }, 3200);
  }

  function labelStatus(s) {
    var m = {
      published: 'Published', draft: 'Draft', hidden: 'Hidden',
      active: 'Active', paused: 'Paused',
      new: 'New', contacted: 'Contacted', qualified: 'Qualified', closed: 'Closed',
      pending: 'Pending', in_review: 'In Review', approved: 'Approved', revision: 'Needs Revision',
      paid: 'Paid', overdue: 'Overdue'
    };
    return m[s] || s;
  }

  function stars(n) {
    var r = Math.max(1, Math.min(5, Number(n) || 5)), s = '';
    for (var i = 1; i <= 5; i++) s += i <= r ? '★' : '☆';
    return '<span class="stars" aria-label="' + r + ' stars">' + s + '</span>';
  }

  /* Modal helpers */
  var modal = $('#admin-modal');
  var modalTitle = $('#modal-title');
  var modalBody = $('#admin-modal-body');
  function openModal(title, html, maxWidth) {
    modalTitle.textContent = title;
    modalBody.innerHTML = html;
    $('#admin-modal-panel').style.maxWidth = maxWidth || '740px';
    modal.hidden = false;
    requestAnimationFrame(function () { modal.classList.add('open'); });
    document.body.style.overflow = 'hidden';
  }
  function closeModal() {
    if (modal.hidden) return;
    modal.classList.remove('open');
    document.body.style.overflow = '';
    setTimeout(function () { modal.hidden = true; modalBody.innerHTML = ''; }, 200);
  }
  $('#admin-modal-close').addEventListener('click', closeModal);
  modal.addEventListener('click', function (e) { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeModal(); });

  /* Auth gate (First-time setup + Username & Password login) */
  var authScreen = $('#auth-screen');
  var adminShell = $('#admin-shell');
  var setupWrap = $('#admin-setup-wrap');
  var loginWrap = $('#admin-login-wrap');
  var setupForm = $('#admin-setup-form');
  var loginForm = $('#admin-login-form');
  var setupStatus = $('#a-setup-status');
  var loginStatus = $('#a-login-status');
  var sideUserLabel = $('#side-user-label');
  var USER_RE = /^[a-zA-Z0-9._-]{3,24}$/;

  document.addEventListener('click', function (e) {
    var btn = e.target.closest('.pw-toggle');
    if (!btn) return;
    var input = document.getElementById(btn.dataset.pw);
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Hide' : 'Show';
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
  });

  function syncAuthUI() {
    if (S.isAdminAuthed()) {
      var sess = S.getAdminSession() || {};
      authScreen.hidden = true;
      adminShell.hidden = false;
      if (sideUserLabel) {
        sideUserLabel.textContent = 'Signed in as @' + (sess.username || 'admin');
        sideUserLabel.title = (sess.displayName || sess.username || 'Admin') + ' (' + (sess.role || 'Admin') + ')';
      }
      render();
    } else {
      var hasAccounts = ((S.load().adminAccounts) || []).length > 0;
      authScreen.hidden = false;
      adminShell.hidden = true;
      if (setupWrap) setupWrap.hidden = hasAccounts;
      if (loginWrap) loginWrap.hidden = !hasAccounts;
      if (setupStatus) { setupStatus.className = 'status'; setupStatus.textContent = ''; }
      if (loginStatus) { loginStatus.className = 'status'; loginStatus.textContent = ''; }
    }
  }

  if (setupForm) {
    setupForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = $('#s-name').value.trim();
      var user = $('#s-user').value.trim();
      var pass = $('#s-pass').value;
      var pass2 = $('#s-pass2').value;
      if (!name) {
        setupStatus.className = 'status bad';
        setupStatus.textContent = 'Please enter your name.';
        return;
      }
      if (!USER_RE.test(user)) {
        setupStatus.className = 'status bad';
        setupStatus.textContent = 'Username must be 3-24 characters (letters, numbers, dot, underscore, or hyphen).';
        return;
      }
      if (pass.length < 6) {
        setupStatus.className = 'status bad';
        setupStatus.textContent = 'Password must be at least 6 characters long.';
        return;
      }
      if (pass !== pass2) {
        setupStatus.className = 'status bad';
        setupStatus.textContent = 'Passwords do not match.';
        return;
      }
      var d = S.load();
      d.adminAccounts = Array.isArray(d.adminAccounts) ? d.adminAccounts : [];
      if (d.adminAccounts.length > 0) {
        setupStatus.className = 'status bad';
        setupStatus.textContent = 'An admin account already exists. Please sign in instead.';
        syncAuthUI();
        return;
      }
      var salt = S.makeSalt();
      var acc = {
        id: S.uid('adm'),
        displayName: name,
        username: user,
        role: 'Owner',
        salt: salt,
        hash: S.hashPassword(pass, salt),
        createdAt: new Date().toISOString()
      };
      d.adminAccounts.push(acc);
      S.save(d);
      S.setAdminAuthed(acc);
      setupForm.reset();
      toast('Admin account created! Welcome, ' + name + '.');
      syncAuthUI();
    });
  }

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var user = $('#a-user').value.trim().toLowerCase();
    var pass = $('#a-pass').value;
    var accs = S.load().adminAccounts || [];
    var acc = accs.find(function (a) { return String(a.username || '').toLowerCase() === user; });
    if (acc && S.hashPassword(pass, acc.salt) === acc.hash) {
      S.setAdminAuthed(acc);
      loginForm.reset();
      toast('Welcome back, ' + (acc.displayName || acc.username) + '.');
      syncAuthUI();
    } else {
      loginStatus.className = 'status bad';
      loginStatus.textContent = 'Invalid username or password.';
    }
  });

  $('#admin-logout-btn').addEventListener('click', function () {
    S.setAdminAuthed(null);
    toast('Signed out.');
    syncAuthUI();
  });

  /* Sidebar navigation & mobile drawer */
  var sidebar = $('#sidebar');
  var overlay = $('#sidebar-overlay');
  function setDrawer(open) {
    sidebar.classList.toggle('open', open);
    overlay.classList.toggle('open', open);
  }
  $('#mob-menu-btn').addEventListener('click', function () { setDrawer(true); });
  overlay.addEventListener('click', function () { setDrawer(false); });

  $$('#side-nav button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.view = btn.dataset.view;
      setDrawer(false);
      render();
    });
  });

  function updateSidebarCounts(data) {
    var svcCnt = $('#cnt-services');
    if (svcCnt) svcCnt.textContent = (data.services || []).length;
    var prjCnt = $('#cnt-projects');
    if (prjCnt) prjCnt.textContent = (data.projects || []).length;
    $('#cnt-testimonials').textContent = (data.testimonials || []).length;
    $('#cnt-blogs').textContent = (data.blogs || []).length;
    var newEnq = (data.enquiries || []).filter(function (e) { return e.status === 'new'; }).length;
    var enqBadge = $('#cnt-enquiries');
    enqBadge.textContent = newEnq;
    enqBadge.classList.toggle('alert', newEnq > 0);
    var thCnt = $('#cnt-themes');
    if (thCnt) thCnt.textContent = (data.themes || []).length;
    $$('#side-nav button').forEach(function (b) { b.classList.toggle('active', b.dataset.view === state.view); });
  }

  var viewMeta = {
    overview: ['Overview', 'Live snapshot of your latest IKSY Digital website content, theme, and enquiries.'],
    services: ['Services & Images', 'Manage all 6 digital marketing services, checklists, and images shown on index.html.'],
    projects: ['Our Work', 'Manage portfolio case studies and Instagram links shown in the Our Work section.'],
    testimonials: ['Testimonials', 'Add, edit, feature, or hide client reviews shown on index.html and testimonials.html.'],
    blogs: ['Blogs', 'Write, save drafts, and publish articles shown on index.html and blogs.html.'],
    enquiries: ['Enquiries', 'Review and follow up on leads submitted through the website contact form.'],
    themes: ['Themes & Occasions', 'Transform your entire website for festivals, special days, and seasonal campaigns.'],
    settings: ['Settings & Sync', 'Update phone, WhatsApp, Instagram, address, admin credentials, backups, and static exports.']
  };

  function render() {
    var data = S.load();
    updateSidebarCounts(data);
    var meta = viewMeta[state.view] || viewMeta.overview;
    $('#view-title').textContent = meta[0];
    $('#view-subtitle').textContent = meta[1];
    var root = $('#view-root');
    if (state.view === 'overview') renderOverview(root, data);
    else if (state.view === 'services') renderServices(root, data);
    else if (state.view === 'projects') renderProjects(root, data);
    else if (state.view === 'testimonials') renderTestimonials(root, data);
    else if (state.view === 'blogs') renderBlogs(root, data);
    else if (state.view === 'enquiries') renderEnquiries(root, data);
    else if (state.view === 'themes') renderThemes(root, data);
    else if (state.view === 'settings') renderSettings(root, data);
  }

  /* === 1. OVERVIEW === */
  function renderOverview(root, data) {
    var pubBlogs = (data.blogs || []).filter(function (b) { return b.status === 'published'; }).length;
    var draftBlogs = (data.blogs || []).length - pubBlogs;
    var pubTests = (data.testimonials || []).filter(function (t) { return t.status !== 'hidden'; });
    var avgRating = pubTests.length ? (pubTests.reduce(function (s, t) { return s + (Number(t.rating) || 5); }, 0) / pubTests.length).toFixed(1) : '—';
    var pubSvcs = (data.services || []).filter(function (s) { return s.status !== 'hidden'; }).length;
    var pubProjects = (data.projects || []).filter(function (p) { return p.status !== 'hidden'; }).length;
    var newEnq = (data.enquiries || []).filter(function (e) { return e.status === 'new'; }).length;
    var activeTheme = (data.themes || []).find(function (t) { return t.id === (data.activeThemeId || 'default'); }) || { name: 'IKSY Classic', emoji: '✦' };

    var recentEnq = (data.enquiries || []).slice(0, 5);
    var st = data.settings || {};

    root.innerHTML =
      '<div class="kpi-grid">' +
        '<div class="kpi-card"><small>Live Services</small><strong>' + pubSvcs + '</strong><span>' + pubProjects + ' portfolio project' + (pubProjects === 1 ? '' : 's') + '</span></div>' +
        '<div class="kpi-card"><small>Live Testimonials</small><strong>' + pubTests.length + '</strong><span>Avg rating: ' + avgRating + ' / 5</span></div>' +
        '<div class="kpi-card"><small>Published Blogs</small><strong>' + pubBlogs + '</strong><span>' + draftBlogs + ' draft' + (draftBlogs === 1 ? '' : 's') + ' saved</span></div>' +
        '<div class="kpi-card"><small>New Enquiries</small><strong>' + newEnq + '</strong><span>' + (data.enquiries || []).length + ' total in inbox</span></div>' +
      '</div>' +

      '<div class="panel">' +
        '<div class="panel-head"><h3>Quick Actions</h3><span class="badge badge-feat">Theme: ' + esc((activeTheme.emoji || '') + ' ' + activeTheme.name) + '</span></div>' +
        '<div class="quick-actions">' +
          '<button type="button" class="btn btn-primary" id="qa-add-blog">+ Write Blog Post</button>' +
          '<button type="button" class="btn btn-gold" id="qa-add-test">+ Add Testimonial</button>' +
          '<button type="button" class="btn btn-ghost" id="qa-add-svc">+ Add Service</button>' +
          '<button type="button" class="btn btn-ghost" id="qa-add-proj">+ Add Work Project</button>' +
          '<button type="button" class="btn btn-ghost" data-goto="themes">Switch Festival Theme</button>' +
          '<button type="button" class="btn btn-ghost" id="qa-export-js">Export store-data.js</button>' +
        '</div>' +
      '</div>' +

      '<div class="two-col">' +
        '<div class="panel">' +
          '<div class="panel-head"><h3>Recent Website Enquiries</h3><button type="button" class="btn btn-sm btn-ghost" data-goto="enquiries">View All →</button></div>' +
          (recentEnq.length ? '<div class="sub-list">' + recentEnq.map(function (e) {
            return '<div class="sub-row"><div><strong>' + esc(e.name) + (e.businessName ? ' · ' + esc(e.businessName) : '') + '</strong><small>' + esc(S.fmtDate(e.createdAt)) + ' — ' + esc((e.service || e.message || '').slice(0, 72)) + '</small></div><span class="badge badge-' + esc(e.status) + '">' + esc(labelStatus(e.status)) + '</span></div>';
          }).join('') + '</div>' : '<div class="empty">No enquiries yet.</div>') +
        '</div>' +

        '<div class="panel">' +
          '<div class="panel-head"><h3>Live Contact &amp; Site Snapshot</h3><button type="button" class="btn btn-sm btn-ghost" data-goto="settings">Edit Settings →</button></div>' +
          '<div class="sub-list">' +
            '<div class="sub-row"><div><strong>WhatsApp Floating Button</strong><small>wa.me/' + esc(st.whatsapp || '917877388678') + '</small></div><span class="badge badge-published">Active</span></div>' +
            '<div class="sub-row"><div><strong>Instagram Floating Button</strong><small>@' + esc(st.instagram || 'iksydigital') + '</small></div><span class="badge badge-published">Active</span></div>' +
            '<div class="sub-row"><div><strong>Footer Address &amp; Map</strong><small>' + esc(st.city || '45 Ganga Colony, Near Sadhna Nursing Home, Khatipura Road, Jaipur 302012') + '</small></div><span class="badge badge-published">Active</span></div>' +
            '<div class="sub-row"><div><strong>Active Pages</strong><small>index, about, testimonials, blogs, admin</small></div><span class="badge badge-feat">5 Pages</span></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    $('#qa-add-blog').addEventListener('click', function () { openBlogForm(); });
    $('#qa-add-test').addEventListener('click', function () { openTestimonialForm(); });
    $('#qa-add-svc').addEventListener('click', function () { openServiceForm(); });
    $('#qa-add-proj').addEventListener('click', function () { openProjectForm(); });
    $('#qa-export-js').addEventListener('click', exportStoreDataJs);
    $$('[data-goto]', root).forEach(function (b) {
      b.addEventListener('click', function () { state.view = b.dataset.goto; render(); });
    });
  }

  /* === 1B. SERVICES & IMAGES CRUD === */
  function renderServices(root, data) {
    var items = (data.services || []).slice().sort(function (a, b) {
      return (Number(a.order) || 99) - (Number(b.order) || 99);
    });

    root.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-left"><span class="row-sub" style="margin:0">Editing any service updates the <strong>Complete Digital Growth Services</strong> directory on <code>index.html</code> instantly.</span></div>' +
        '<button type="button" class="btn btn-primary" id="svc-add-btn">+ Add Service</button>' +
      '</div>' +
      (items.length ? '<div class="media-card-grid">' + items.map(function (s) {
        var img = S.safeUrl(s.imageUrl || '');
        var list = (s.items || []).slice(0, 4);
        var extra = Math.max(0, (s.items || []).length - 4);
        return (
          '<article class="m-card">' +
            '<div class="m-thumb">' +
              (img ? '<img src="' + esc(img) + '" alt="' + esc(s.title) + '">' : esc(s.title)) +
              '<span class="badge badge-' + esc(s.status || 'published') + '">' + esc(labelStatus(s.status || 'published')) + '</span>' +
            '</div>' +
            '<div class="m-body">' +
              '<h4>' + esc(String(s.order || '').padStart(2, '0')) + '. ' + esc(s.title) + '</h4>' +
              '<p>' + esc(s.subtitle || '') + '</p>' +
              '<ul class="mini-list">' + list.map(function (it) { return '<li>' + esc(it) + '</li>'; }).join('') + (extra ? '<li style="color:var(--gold-text);font-weight:600">+' + extra + ' more items</li>' : '') + '</ul>' +
              '<div class="row-acts">' +
                '<button type="button" class="btn btn-xs" data-s-edit="' + esc(s.id) + '">Edit</button>' +
                '<button type="button" class="btn btn-xs btn-ghost" data-s-tog="' + esc(s.id) + '">' + ((s.status || 'published') === 'published' ? 'Hide' : 'Show') + '</button>' +
                '<button type="button" class="btn btn-xs btn-danger" data-s-del="' + esc(s.id) + '">Delete</button>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }).join('') + '</div>' : '<div class="empty">No services configured. Click "+ Add Service".</div>');

    $('#svc-add-btn').addEventListener('click', function () { openServiceForm(); });
    $$('[data-s-edit]', root).forEach(function (b) { b.addEventListener('click', function () { openServiceForm(b.dataset.sEdit); }); });
    $$('[data-s-tog]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var d = S.load();
        var item = d.services.find(function (x) { return x.id === b.dataset.sTog; });
        if (!item) return;
        item.status = item.status === 'hidden' ? 'published' : 'hidden';
        S.save(d);
        toast(item.status === 'published' ? 'Service shown on website!' : 'Service hidden.');
        render();
      });
    });
    $$('[data-s-del]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('Delete this service card from the directory?')) return;
        var d = S.load();
        d.services = d.services.filter(function (x) { return x.id !== b.dataset.sDel; });
        S.save(d);
        toast('Service deleted.');
        render();
      });
    });
  }

  function openServiceForm(id) {
    var d = S.load();
    var existing = id ? (d.services || []).find(function (s) { return s.id === id; }) : null;
    var s = existing || {
      order: (d.services || []).length + 1,
      cat: 'social',
      icon: 'i-social',
      title: '',
      subtitle: '',
      imageUrl: 'assets/services/social-media-marketing.jpg',
      ctaText: 'Enquire About This →',
      serviceOption: 'Custom Package',
      status: 'published',
      items: []
    };

    openModal(existing ? 'Edit Service · ' + s.title : 'Add New Service',
      '<form id="svc-form" class="form-grid">' +
        '<div class="field span-2"><label>Service Title *</label><input name="title" value="' + esc(s.title) + '" required></div>' +
        '<div class="field span-2"><label>Short Description *</label><textarea name="subtitle" rows="2" required>' + esc(s.subtitle || '') + '</textarea></div>' +
        '<div class="field"><label>Order #</label><input type="number" name="order" min="1" value="' + esc(s.order || 1) + '"></div>' +
        '<div class="field"><label>Icon</label><select name="icon">' +
          [['i-social', 'Social Media'], ['i-video', 'Content / Video'], ['i-seo', 'SEO / Search'], ['i-ads', 'Paid Ads'], ['i-brand', 'Branding'], ['i-web', 'Website']].map(function (o) {
            return '<option value="' + o[0] + '"' + (s.icon === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') +
        '</select></div>' +
        '<div class="field span-2"><label>Service Image URL <small>(pick a built-in visual or paste any image URL)</small></label><input name="imageUrl" id="sf-img" value="' + esc(s.imageUrl || '') + '">' +
          '<div class="preset-strip">' +
            '<button type="button" class="preset-chip" data-simg="assets/services/social-media-marketing.jpg">Social Media</button>' +
            '<button type="button" class="preset-chip" data-simg="assets/services/content-creation.jpg">Content</button>' +
            '<button type="button" class="preset-chip" data-simg="assets/services/seo.jpg">SEO</button>' +
            '<button type="button" class="preset-chip" data-simg="assets/services/paid-advertising.jpg">Paid Ads</button>' +
            '<button type="button" class="preset-chip" data-simg="assets/services/branding-strategy.jpg">Branding</button>' +
            '<button type="button" class="preset-chip" data-simg="assets/services/website-development.jpg">Website</button>' +
          '</div>' +
        '</div>' +
        '<div class="field span-2"><label>Service Checklist Items <small>(one item per line)</small></label><textarea name="items" rows="7" placeholder="Item 1&#10;Item 2&#10;Item 3">' + esc((s.items || []).join('\n')) + '</textarea></div>' +
        '<div class="field"><label>Button Text</label><input name="ctaText" value="' + esc(s.ctaText || 'Enquire Now →') + '"></div>' +
        '<div class="field"><label>Contact Dropdown Option</label><select name="serviceOption">' +
          ['Social Media Management', 'Branding & Graphic Design', 'Website Design & Development', 'SEO & Google Visibility', 'Video & Content Creation', 'Digital Advertising', 'Custom Package', 'Not Sure Yet'].map(function (opt) {
            return '<option' + (s.serviceOption === opt ? ' selected' : '') + '>' + esc(opt) + '</option>';
          }).join('') +
        '</select></div>' +
        '<div class="field"><label>Status</label><select name="status"><option value="published"' + (s.status !== 'hidden' ? ' selected' : '') + '>Published</option><option value="hidden"' + (s.status === 'hidden' ? ' selected' : '') + '>Hidden</option></select></div>' +
        '<div class="modal-foot span-2"><button type="button" class="btn btn-ghost" id="m-cancel">Cancel</button><button type="submit" class="btn btn-primary">' + (existing ? 'Save Service' : 'Add Service') + '</button></div>' +
      '</form>',
      '780px'
    );

    $$('[data-simg]', modalBody).forEach(function (ch) {
      ch.addEventListener('click', function () { $('#sf-img').value = ch.dataset.simg; toast('Image preset selected!'); });
    });
    $('#m-cancel').addEventListener('click', closeModal);
    $('#svc-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      var title = f.get('title').trim();
      var lines = f.get('items').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
      var rec = {
        id: existing ? existing.id : S.uid('s'),
        order: Number(f.get('order')) || 1,
        cat: existing ? existing.cat : S.slugify(title).replace(/-/g, '').slice(0, 12) || 'service',
        icon: f.get('icon'),
        title: title,
        subtitle: f.get('subtitle').trim(),
        imageUrl: f.get('imageUrl').trim(),
        ctaText: f.get('ctaText').trim() || 'Enquire Now →',
        serviceOption: f.get('serviceOption'),
        status: f.get('status'),
        items: lines
      };
      var store = S.load();
      store.services = store.services || [];
      if (existing) store.services = store.services.map(function (x) { return x.id === existing.id ? rec : x; });
      else store.services.push(rec);
      S.save(store);
      closeModal();
      toast(existing ? 'Service updated & synced!' : 'Service added!');
      render();
    });
  }

  /* === 1C. OUR WORK (PORTFOLIO) CRUD === */
  function renderProjects(root, data) {
    var items = (data.projects || []).slice().sort(function (a, b) {
      return (Number(a.order) || 99) - (Number(b.order) || 99);
    });

    root.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-left"><span class="row-sub" style="margin:0">Manage portfolio projects shown in the <strong>Our Work</strong> section on <code>index.html</code>.</span></div>' +
        '<button type="button" class="btn btn-primary" id="prj-add-btn">+ Add Project</button>' +
      '</div>' +
      (items.length ? '<div class="media-card-grid">' + items.map(function (p) {
        var img = S.safeUrl(p.coverUrl || '');
        return (
          '<article class="m-card">' +
            '<div class="m-thumb' + (p.coverStyle === 'sand' ? ' sand' : '') + '">' +
              (img ? '<img src="' + esc(img) + '" alt="' + esc(p.title) + '">' : esc(p.title)) +
              '<span class="badge badge-' + esc(p.status || 'published') + '">' + esc(labelStatus(p.status || 'published')) + '</span>' +
            '</div>' +
            '<div class="m-body">' +
              '<h4>' + esc(p.title) + '</h4>' +
              '<p>' + esc(p.description || '') + '</p>' +
              '<div class="meta-pills">' + (p.tags || []).slice(0, 4).map(function (tg) { return '<span>' + esc(tg) + '</span>'; }).join('') + '</div>' +
              '<div class="row-acts">' +
                '<button type="button" class="btn btn-xs" data-p-edit="' + esc(p.id) + '">Edit</button>' +
                (p.linkUrl ? '<a class="btn btn-xs btn-ghost" href="' + esc(S.safeUrl(p.linkUrl)) + '" target="_blank" rel="noopener noreferrer">Open ↗</a>' : '') +
                '<button type="button" class="btn btn-xs btn-danger" data-p-del="' + esc(p.id) + '">Delete</button>' +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }).join('') + '</div>' : '<div class="empty">No portfolio projects yet. Click "+ Add Project".</div>');

    $('#prj-add-btn').addEventListener('click', function () { openProjectForm(); });
    $$('[data-p-edit]', root).forEach(function (b) { b.addEventListener('click', function () { openProjectForm(b.dataset.pEdit); }); });
    $$('[data-p-del]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('Delete this project from Our Work?')) return;
        var d = S.load();
        d.projects = d.projects.filter(function (x) { return x.id !== b.dataset.pDel; });
        S.save(d);
        toast('Project removed.');
        render();
      });
    });
  }

  function openProjectForm(id) {
    var d = S.load();
    var existing = id ? (d.projects || []).find(function (p) { return p.id === id; }) : null;
    var p = existing || {
      order: (d.projects || []).length + 1,
      title: '',
      description: '',
      categories: ['design', 'social', 'video'],
      tags: [],
      linkUrl: '',
      linkLabel: 'View on Instagram ↗',
      coverStyle: 'forest',
      coverUrl: '',
      status: 'published'
    };
    var cats = p.categories || [];

    openModal(existing ? 'Edit Project · ' + p.title : 'Add Portfolio Project',
      '<form id="prj-form" class="form-grid">' +
        '<div class="field span-2"><label>Client / Project Name *</label><input name="title" value="' + esc(p.title) + '" required></div>' +
        '<div class="field span-2"><label>Description *</label><textarea name="description" rows="3" required>' + esc(p.description || '') + '</textarea></div>' +
        '<div class="field"><label>Instagram / Live Link</label><input name="linkUrl" value="' + esc(p.linkUrl || '') + '" placeholder="https://www.instagram.com/…"></div>' +
        '<div class="field"><label>Button Label</label><input name="linkLabel" value="' + esc(p.linkLabel || 'View on Instagram ↗') + '"></div>' +
        '<div class="field"><label>Cover Style</label><select name="coverStyle"><option value="forest"' + (p.coverStyle !== 'sand' ? ' selected' : '') + '>Forest Green Gradient</option><option value="sand"' + (p.coverStyle === 'sand' ? ' selected' : '') + '>Sand Gold Gradient</option></select></div>' +
        '<div class="field"><label>Cover Image URL <small>(optional)</small></label><input name="coverUrl" value="' + esc(p.coverUrl || '') + '" placeholder="https://…"></div>' +
        '<div class="field span-2"><label>Filter Categories</label><div style="display:flex;gap:1rem;flex-wrap:wrap;padding:.25rem 0">' +
          '<label class="check-row"><input type="checkbox" name="cat" value="design"' + (cats.indexOf('design') >= 0 ? ' checked' : '') + '> Branding &amp; Design</label>' +
          '<label class="check-row"><input type="checkbox" name="cat" value="social"' + (cats.indexOf('social') >= 0 ? ' checked' : '') + '> Social Media</label>' +
          '<label class="check-row"><input type="checkbox" name="cat" value="video"' + (cats.indexOf('video') >= 0 ? ' checked' : '') + '> Video Editing</label>' +
        '</div></div>' +
        '<div class="field span-2"><label>Deliverable Tags <small>(comma-separated)</small></label><input name="tags" value="' + esc((p.tags || []).join(', ')) + '" placeholder="Social media content, Reels, Festive campaigns"></div>' +
        '<div class="field"><label>Order #</label><input type="number" name="order" min="1" value="' + esc(p.order || 1) + '"></div>' +
        '<div class="field"><label>Status</label><select name="status"><option value="published"' + (p.status !== 'hidden' ? ' selected' : '') + '>Published</option><option value="hidden"' + (p.status === 'hidden' ? ' selected' : '') + '>Hidden</option></select></div>' +
        '<div class="modal-foot span-2"><button type="button" class="btn btn-ghost" id="m-cancel">Cancel</button><button type="submit" class="btn btn-primary">' + (existing ? 'Save Project' : 'Add Project') + '</button></div>' +
      '</form>'
    );

    $('#m-cancel').addEventListener('click', closeModal);
    $('#prj-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      var selCats = f.getAll('cat');
      var tags = f.get('tags').split(',').map(function (t) { return t.trim(); }).filter(Boolean);
      var rec = {
        id: existing ? existing.id : S.uid('p'),
        order: Number(f.get('order')) || 1,
        title: f.get('title').trim(),
        description: f.get('description').trim(),
        linkUrl: f.get('linkUrl').trim(),
        linkLabel: f.get('linkLabel').trim() || 'View Project ↗',
        coverStyle: f.get('coverStyle'),
        coverUrl: f.get('coverUrl').trim(),
        categories: selCats.length ? selCats : ['social'],
        tags: tags,
        status: f.get('status')
      };
      var store = S.load();
      store.projects = store.projects || [];
      if (existing) store.projects = store.projects.map(function (x) { return x.id === existing.id ? rec : x; });
      else store.projects.push(rec);
      S.save(store);
      closeModal();
      toast(existing ? 'Project updated & synced!' : 'Project added to Our Work!');
      render();
    });
  }

  /* === 2. TESTIMONIALS CRUD === */
  function renderTestimonials(root, data) {
    var q = state.tSearch.toLowerCase();
    var items = (data.testimonials || []).slice().sort(function (a, b) {
      return (Number(a.order) || 99) - (Number(b.order) || 99);
    }).filter(function (t) {
      var stOk = state.tStatus === 'all' || (t.status || 'published') === state.tStatus;
      var qOk = !q || [t.name, t.role, t.company, t.service, t.quote].join(' ').toLowerCase().indexOf(q) >= 0;
      return stOk && qOk;
    });

    root.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-left">' +
          '<input type="search" id="t-search" placeholder="Search testimonials…" value="' + esc(state.tSearch) + '">' +
          '<select id="t-status">' +
            '<option value="all"' + (state.tStatus === 'all' ? ' selected' : '') + '>All Status</option>' +
            '<option value="published"' + (state.tStatus === 'published' ? ' selected' : '') + '>Published</option>' +
            '<option value="hidden"' + (state.tStatus === 'hidden' ? ' selected' : '') + '>Hidden</option>' +
          '</select>' +
        '</div>' +
        '<button type="button" class="btn btn-primary" id="t-add-btn">+ Add Testimonial</button>' +
      '</div>' +
      '<div class="panel"><div class="table-wrap">' +
        (items.length ? '<table class="tbl"><thead><tr><th>Order</th><th>Client</th><th>Quote</th><th>Rating</th><th>Status</th><th>Actions</th></tr></thead><tbody>' +
          items.map(function (t) {
            return '<tr>' +
              '<td>' + esc(t.order || '—') + '</td>' +
              '<td><strong>' + esc(t.name) + '</strong><span class="row-sub">' + esc(t.role || t.company || '') + '</span>' + (t.service ? '<span class="row-sub">' + esc(t.service) + '</span>' : '') + '</td>' +
              '<td style="max-width:340px">' + esc(t.quote) + (t.featured ? '<div><span class="badge badge-feat" style="margin-top:.35rem">Featured</span></div>' : '') + '</td>' +
              '<td>' + stars(t.rating) + '</td>' +
              '<td><span class="badge badge-' + esc(t.status || 'published') + '">' + esc(labelStatus(t.status || 'published')) + '</span></td>' +
              '<td><div class="row-acts">' +
                '<button type="button" class="btn btn-xs" data-t-edit="' + esc(t.id) + '">Edit</button>' +
                '<button type="button" class="btn btn-xs btn-ghost" data-t-toggle="' + esc(t.id) + '">' + ((t.status || 'published') === 'published' ? 'Hide' : 'Publish') + '</button>' +
                '<button type="button" class="btn btn-xs btn-danger" data-t-del="' + esc(t.id) + '">Delete</button>' +
              '</div></td>' +
            '</tr>';
          }).join('') +
        '</tbody></table>' : '<div class="empty">No testimonials match your filter.</div>') +
      '</div></div>';

    $('#t-add-btn').addEventListener('click', function () { openTestimonialForm(); });
    $('#t-search').addEventListener('input', function () { var pos = this.selectionStart; state.tSearch = this.value; renderTestimonials(root, S.load()); var el = $('#t-search'); el.focus(); el.setSelectionRange(pos, pos); });
    $('#t-status').addEventListener('change', function () { state.tStatus = this.value; renderTestimonials(root, S.load()); });

    $$('[data-t-edit]', root).forEach(function (b) { b.addEventListener('click', function () { openTestimonialForm(b.dataset.tEdit); }); });
    $$('[data-t-toggle]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var d = S.load();
        var item = d.testimonials.find(function (x) { return x.id === b.dataset.tToggle; });
        if (!item) return;
        item.status = item.status === 'hidden' ? 'published' : 'hidden';
        S.save(d);
        toast(item.status === 'published' ? 'Testimonial published!' : 'Testimonial hidden.');
        render();
      });
    });
    $$('[data-t-del]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('Delete this testimonial permanently?')) return;
        var d = S.load();
        d.testimonials = d.testimonials.filter(function (x) { return x.id !== b.dataset.tDel; });
        S.save(d);
        toast('Testimonial deleted.');
        render();
      });
    });
  }

  function openTestimonialForm(id) {
    var d = S.load();
    var existing = id ? (d.testimonials || []).find(function (t) { return t.id === id; }) : null;
    var t = existing || { name: '', role: '', company: '', service: '', rating: 5, quote: '', photoUrl: '', featured: false, status: 'published', order: (d.testimonials || []).length + 1, date: new Date().toISOString().slice(0, 10) };

    openModal(existing ? 'Edit Testimonial' : 'Add Testimonial',
      '<form id="t-form" class="form-grid">' +
        '<div class="field"><label>Client Name *</label><input name="name" value="' + esc(t.name) + '" required></div>' +
        '<div class="field"><label>Role / Company *</label><input name="role" value="' + esc(t.role) + '" placeholder="e.g. Owner, Chaat Bagaan" required></div>' +
        '<div class="field"><label>Service Provided</label><input name="service" value="' + esc(t.service) + '" placeholder="e.g. Social Media & Reels"></div>' +
        '<div class="field"><label>Rating</label><select name="rating">' + [5, 4, 3, 2, 1].map(function (r) { return '<option value="' + r + '"' + (Number(t.rating) === r ? ' selected' : '') + '>' + r + ' Star' + (r > 1 ? 's' : '') + '</option>'; }).join('') + '</select></div>' +
        '<div class="field span-2"><label>Testimonial Quote *</label><textarea name="quote" rows="4" required>' + esc(t.quote) + '</textarea></div>' +
        '<div class="field span-2"><label>Photo URL <small>(optional — leave blank for initials avatar)</small></label><input name="photoUrl" value="' + esc(t.photoUrl || '') + '" placeholder="https://…"></div>' +
        '<div class="field"><label>Display Order</label><input type="number" name="order" min="1" value="' + esc(t.order || 1) + '"></div>' +
        '<div class="field"><label>Status</label><select name="status"><option value="published"' + (t.status !== 'hidden' ? ' selected' : '') + '>Published</option><option value="hidden"' + (t.status === 'hidden' ? ' selected' : '') + '>Hidden</option></select></div>' +
        '<div class="field span-2"><label class="check-row"><input type="checkbox" name="featured"' + (t.featured ? ' checked' : '') + '> Mark as Featured Testimonial</label></div>' +
        '<div class="modal-foot span-2"><button type="button" class="btn btn-ghost" id="m-cancel">Cancel</button><button type="submit" class="btn btn-primary">' + (existing ? 'Save Changes' : 'Add Testimonial') + '</button></div>' +
      '</form>'
    );

    $('#m-cancel').addEventListener('click', closeModal);
    $('#t-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      var rec = {
        id: existing ? existing.id : S.uid('t'),
        name: f.get('name').trim(),
        role: f.get('role').trim(),
        company: f.get('role').trim(),
        service: f.get('service').trim(),
        rating: Number(f.get('rating')) || 5,
        quote: f.get('quote').trim(),
        photoUrl: f.get('photoUrl').trim(),
        order: Number(f.get('order')) || 1,
        status: f.get('status'),
        featured: f.get('featured') === 'on',
        date: t.date || new Date().toISOString().slice(0, 10)
      };
      var store = S.load();
      if (existing) {
        store.testimonials = store.testimonials.map(function (x) { return x.id === existing.id ? rec : x; });
      } else {
        store.testimonials.push(rec);
      }
      S.save(store);
      closeModal();
      toast(existing ? 'Testimonial updated!' : 'Testimonial added!');
      render();
    });
  }

  /* === 3. BLOGS CRUD === */
  function renderBlogs(root, data) {
    var cats = ['all'];
    (data.blogs || []).forEach(function (b) { if (b.category && cats.indexOf(b.category) < 0) cats.push(b.category); });
    var q = state.bSearch.toLowerCase();
    var items = (data.blogs || []).slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || ''));
    }).filter(function (b) {
      var sOk = state.bStatus === 'all' || b.status === state.bStatus;
      var cOk = state.bCat === 'all' || b.category === state.bCat;
      var qOk = !q || [b.title, b.excerpt, b.category, b.author].join(' ').toLowerCase().indexOf(q) >= 0;
      return sOk && cOk && qOk;
    });

    root.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-left">' +
          '<input type="search" id="b-search" placeholder="Search articles…" value="' + esc(state.bSearch) + '">' +
          '<select id="b-cat">' + cats.map(function (c) { return '<option value="' + esc(c) + '"' + (state.bCat === c ? ' selected' : '') + '>' + (c === 'all' ? 'All Categories' : esc(c)) + '</option>'; }).join('') + '</select>' +
          '<select id="b-status">' +
            '<option value="all"' + (state.bStatus === 'all' ? ' selected' : '') + '>All Status</option>' +
            '<option value="published"' + (state.bStatus === 'published' ? ' selected' : '') + '>Published</option>' +
            '<option value="draft"' + (state.bStatus === 'draft' ? ' selected' : '') + '>Draft</option>' +
          '</select>' +
        '</div>' +
        '<button type="button" class="btn btn-primary" id="b-add-btn">+ Write Blog Post</button>' +
      '</div>' +
      '<div class="panel"><div class="table-wrap">' +
        (items.length ? '<table class="tbl"><thead><tr><th>Article</th><th>Category</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>' +
          items.map(function (b) {
            return '<tr>' +
              '<td style="max-width:340px"><strong>' + esc(b.title) + '</strong><span class="row-sub">By ' + esc(b.author || 'IKSY Digital') + ' · ' + esc(b.readTime || '4 min read') + '</span>' + (b.featured ? '<span class="badge badge-feat" style="margin-top:.3rem">Featured</span>' : '') + '</td>' +
              '<td>' + esc(b.category || 'Insights') + '</td>' +
              '<td>' + esc(S.fmtDate(b.date)) + '</td>' +
              '<td><span class="badge badge-' + esc(b.status) + '">' + esc(labelStatus(b.status)) + '</span></td>' +
              '<td><div class="row-acts">' +
                '<button type="button" class="btn btn-xs" data-b-edit="' + esc(b.id) + '">Edit</button>' +
                '<button type="button" class="btn btn-xs btn-ghost" data-b-prev="' + esc(b.id) + '">Preview</button>' +
                '<button type="button" class="btn btn-xs btn-ghost" data-b-tog="' + esc(b.id) + '">' + (b.status === 'published' ? 'Unpublish' : 'Publish') + '</button>' +
                '<button type="button" class="btn btn-xs btn-danger" data-b-del="' + esc(b.id) + '">Delete</button>' +
              '</div></td>' +
            '</tr>';
          }).join('') +
        '</tbody></table>' : '<div class="empty">No blog posts found. Click "+ Write Blog Post" to create one.</div>') +
      '</div></div>';

    $('#b-add-btn').addEventListener('click', function () { openBlogForm(); });
    $('#b-search').addEventListener('input', function () { var pos = this.selectionStart; state.bSearch = this.value; renderBlogs(root, S.load()); var el = $('#b-search'); el.focus(); el.setSelectionRange(pos, pos); });
    $('#b-cat').addEventListener('change', function () { state.bCat = this.value; renderBlogs(root, S.load()); });
    $('#b-status').addEventListener('change', function () { state.bStatus = this.value; renderBlogs(root, S.load()); });

    $$('[data-b-edit]', root).forEach(function (b) { b.addEventListener('click', function () { openBlogForm(b.dataset.bEdit); }); });
    $$('[data-b-prev]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var post = (S.load().blogs || []).find(function (x) { return x.id === b.dataset.bPrev; });
        if (!post) return;
        openModal('Preview: ' + post.title,
          '<div class="preview-box">' +
            '<p><span class="badge badge-feat">' + esc(post.category) + '</span> &nbsp; <small>' + esc(S.fmtDate(post.date)) + ' · ' + esc(post.readTime) + ' · By ' + esc(post.author) + '</small></p>' +
            '<p style="font:italic 500 1.15rem var(--serif);color:var(--forest)">' + esc(post.excerpt) + '</p>' +
            '<hr style="border:0;border-top:1px solid var(--line);margin:.9rem 0">' +
            S.renderArticle(post.content) +
          '</div>' +
          '<div class="modal-foot"><button type="button" class="btn btn-primary" id="p-close">Close Preview</button></div>'
        );
        $('#p-close').addEventListener('click', closeModal);
      });
    });
    $$('[data-b-tog]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var d = S.load();
        var post = d.blogs.find(function (x) { return x.id === b.dataset.bTog; });
        if (!post) return;
        post.status = post.status === 'published' ? 'draft' : 'published';
        S.save(d);
        toast(post.status === 'published' ? 'Blog post published!' : 'Moved to drafts.');
        render();
      });
    });
    $$('[data-b-del]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('Delete this blog post permanently?')) return;
        var d = S.load();
        d.blogs = d.blogs.filter(function (x) { return x.id !== b.dataset.bDel; });
        S.save(d);
        toast('Blog post deleted.');
        render();
      });
    });
  }

  function openBlogForm(id) {
    var d = S.load();
    var existing = id ? (d.blogs || []).find(function (b) { return b.id === id; }) : null;
    var b = existing || {
      title: '', slug: '', category: 'Social Media', author: 'IKSY Digital Team',
      date: new Date().toISOString().slice(0, 10), readTime: '4 min read',
      coverTheme: 'forest', coverUrl: '', featured: false, status: 'published',
      excerpt: '', content: ''
    };
    var catOpts = ['Social Media', 'Branding', 'Websites', 'SEO & Google', 'Video & Reels', 'Digital Ads', 'Strategy'];
    if (b.category && catOpts.indexOf(b.category) < 0) catOpts.push(b.category);

    openModal(existing ? 'Edit Blog Post' : 'Write New Blog Post',
      '<form id="b-form" class="form-grid">' +
        '<div class="field span-2"><label>Article Title *</label><input id="bf-title" name="title" value="' + esc(b.title) + '" required></div>' +
        '<div class="field"><label>Slug <small>(auto-generated)</small></label><input id="bf-slug" name="slug" value="' + esc(b.slug) + '"></div>' +
        '<div class="field"><label>Category</label><select name="category">' + catOpts.map(function (c) { return '<option' + (b.category === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field"><label>Author</label><input name="author" value="' + esc(b.author) + '"></div>' +
        '<div class="field"><label>Publish Date</label><input type="date" name="date" value="' + esc(b.date) + '"></div>' +
        '<div class="field"><label>Read Time</label><input name="readTime" value="' + esc(b.readTime) + '" placeholder="4 min read"></div>' +
        '<div class="field"><label>Cover Color Theme</label><select name="coverTheme">' + ['forest', 'sand', 'olive', 'terracotta'].map(function (t) { return '<option value="' + t + '"' + (b.coverTheme === t ? ' selected' : '') + '>' + t.charAt(0).toUpperCase() + t.slice(1) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field span-2"><label>Cover Image URL <small>(optional — overrides color theme backdrop)</small></label><input name="coverUrl" value="' + esc(b.coverUrl || '') + '" placeholder="https://…"></div>' +
        '<div class="field span-2"><label>Short Excerpt *</label><textarea name="excerpt" rows="2" required>' + esc(b.excerpt) + '</textarea></div>' +
        '<div class="field span-2">' +
          '<label>Article Content * <small>(supports ## Heading, **bold**, *italic*, - bullets, [link](https://…))</small></label>' +
          '<div class="md-bar">' +
            '<button type="button" data-ins="## Heading\n">H2 Heading</button>' +
            '<button type="button" data-ins="**bold text**">Bold</button>' +
            '<button type="button" data-ins="*italic text*">Italic</button>' +
            '<button type="button" data-ins="\n- Point one\n- Point two">Bullet List</button>' +
          '</div>' +
          '<textarea id="bf-content" name="content" rows="9" required>' + esc(b.content) + '</textarea>' +
        '</div>' +
        '<div class="field"><label>Status</label><select name="status"><option value="published"' + (b.status === 'published' ? ' selected' : '') + '>Published</option><option value="draft"' + (b.status !== 'published' ? ' selected' : '') + '>Draft</option></select></div>' +
        '<div class="field" style="justify-content:flex-end"><label class="check-row"><input type="checkbox" name="featured"' + (b.featured ? ' checked' : '') + '> Feature at top of Blogs section</label></div>' +
        '<div class="modal-foot span-2"><button type="button" class="btn btn-ghost" id="m-cancel">Cancel</button><button type="submit" class="btn btn-primary">' + (existing ? 'Save Article' : 'Publish Article') + '</button></div>' +
      '</form>',
      '820px'
    );

    $('#bf-title').addEventListener('input', function () {
      if (!existing) $('#bf-slug').value = S.slugify(this.value);
    });
    $$('[data-ins]', modalBody).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ta = $('#bf-content');
        var start = ta.selectionStart, end = ta.selectionEnd;
        var val = ta.value, ins = btn.dataset.ins;
        ta.value = val.slice(0, start) + ins + val.slice(end);
        ta.focus();
        ta.selectionStart = ta.selectionEnd = start + ins.length;
      });
    });
    $('#m-cancel').addEventListener('click', closeModal);
    $('#b-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      var title = f.get('title').trim();
      var rec = {
        id: existing ? existing.id : S.uid('b'),
        title: title,
        slug: f.get('slug').trim() || S.slugify(title),
        category: f.get('category'),
        author: f.get('author').trim() || 'IKSY Digital',
        date: f.get('date') || new Date().toISOString().slice(0, 10),
        readTime: f.get('readTime').trim() || '4 min read',
        coverTheme: f.get('coverTheme'),
        coverUrl: f.get('coverUrl').trim(),
        excerpt: f.get('excerpt').trim(),
        content: f.get('content').trim(),
        status: f.get('status'),
        featured: f.get('featured') === 'on'
      };
      var store = S.load();
      if (existing) store.blogs = store.blogs.map(function (x) { return x.id === existing.id ? rec : x; });
      else store.blogs.unshift(rec);
      S.save(store);
      closeModal();
      toast(existing ? 'Article updated!' : 'Article saved!');
      render();
    });
  }

  /* === 4. CLIENTS & PORTAL CRUD === */
  function renderClients(root, data) {
    var q = state.cSearch.toLowerCase();
    var items = (data.clients || []).filter(function (c) {
      var stOk = state.cStatus === 'all' || (c.status || 'active') === state.cStatus;
      var qOk = !q || [c.name, c.businessName, c.email, c.plan, c.projectTitle].join(' ').toLowerCase().indexOf(q) >= 0;
      return stOk && qOk;
    });

    root.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-left">' +
          '<input type="search" id="c-search" placeholder="Search clients…" value="' + esc(state.cSearch) + '">' +
          '<select id="c-status">' +
            '<option value="all"' + (state.cStatus === 'all' ? ' selected' : '') + '>All Status</option>' +
            '<option value="active"' + (state.cStatus === 'active' ? ' selected' : '') + '>Active</option>' +
            '<option value="paused"' + (state.cStatus === 'paused' ? ' selected' : '') + '>Paused</option>' +
          '</select>' +
        '</div>' +
        '<button type="button" class="btn btn-primary" id="c-add-btn">+ Add Client Account</button>' +
      '</div>' +
      (items.length ? '<div class="cards-grid">' + items.map(function (c) {
        var dels = c.deliverables || [];
        var invs = c.invoices || [];
        var unpaid = invs.filter(function (i) { return i.status !== 'paid'; }).reduce(function (s, i) { return s + (Number(i.amount) || 0); }, 0);
        return (
          '<article class="item-card">' +
            '<div class="item-card-head">' +
              '<div><h4>' + esc(c.businessName) + '</h4><span class="row-sub">' + esc(c.name) + ' · ' + esc(c.plan || 'Growth Plan') + '</span></div>' +
              '<span class="badge badge-' + esc(c.status || 'active') + '">' + esc(labelStatus(c.status || 'active')) + '</span>' +
            '</div>' +
            '<div class="meta-pills">' +
              '<span>Login: ' + esc(c.email) + '</span>' +
              '<span>Pass: ' + esc(c.password) + '</span>' +
              '<span>Review: ' + esc(S.fmtDate(c.nextReview)) + '</span>' +
            '</div>' +
            '<div>' +
              '<div style="display:flex;justify-content:space-between;font-size:.8rem"><span>' + esc(c.projectTitle || 'Active Project') + '</span><strong>' + esc(Number(c.progress) || 0) + '%</strong></div>' +
              '<div class="progress-bar"><span style="width:' + Math.max(0, Math.min(100, Number(c.progress) || 0)) + '%"></span></div>' +
            '</div>' +
            '<div style="font-size:.82rem;color:var(--muted)">' + dels.length + ' deliverables · ' + invs.length + ' invoices (' + esc(S.fmtMoney(unpaid)) + ' due) · ' + (c.files || []).length + ' files</div>' +
            '<div class="row-acts" style="margin-top:auto">' +
              '<button type="button" class="btn btn-sm btn-primary" data-c-portal="' + esc(c.id) + '">Manage Portal Items</button>' +
              '<button type="button" class="btn btn-sm btn-ghost" data-c-edit="' + esc(c.id) + '">Edit Account</button>' +
              '<button type="button" class="btn btn-sm btn-danger" data-c-del="' + esc(c.id) + '">Delete</button>' +
            '</div>' +
          '</article>'
        );
      }).join('') + '</div>' : '<div class="empty">No client accounts found.</div>');

    $('#c-add-btn').addEventListener('click', function () { openClientForm(); });
    $('#c-search').addEventListener('input', function () { var pos = this.selectionStart; state.cSearch = this.value; renderClients(root, S.load()); var el = $('#c-search'); el.focus(); el.setSelectionRange(pos, pos); });
    $('#c-status').addEventListener('change', function () { state.cStatus = this.value; renderClients(root, S.load()); });

    $$('[data-c-edit]', root).forEach(function (b) { b.addEventListener('click', function () { openClientForm(b.dataset.cEdit); }); });
    $$('[data-c-portal]', root).forEach(function (b) { b.addEventListener('click', function () { openClientPortalManager(b.dataset.cPortal, 'deliverables'); }); });
    $$('[data-c-del]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('Delete this client account and all portal items?')) return;
        var d = S.load();
        d.clients = d.clients.filter(function (x) { return x.id !== b.dataset.cDel; });
        S.save(d);
        toast('Client removed.');
        render();
      });
    });
  }

  function openClientForm(id) {
    var d = S.load();
    var existing = id ? (d.clients || []).find(function (c) { return c.id === id; }) : null;
    var c = existing || {
      name: '', businessName: '', email: '', password: '', phone: '',
      plan: 'Social Media Management', status: 'active', projectTitle: '',
      progress: 10, startDate: new Date().toISOString().slice(0, 10), nextReview: '',
      manager: 'IKSY Growth Desk', notes: '', deliverables: [], invoices: [], files: []
    };

    openModal(existing ? 'Edit Client Account' : 'Add Client Account',
      '<form id="c-form" class="form-grid">' +
        '<div class="field"><label>Contact Name *</label><input name="name" value="' + esc(c.name) + '" required></div>' +
        '<div class="field"><label>Business Name *</label><input name="businessName" value="' + esc(c.businessName) + '" required></div>' +
        '<div class="field"><label>Portal Login Email *</label><input type="email" name="email" value="' + esc(c.email) + '" required></div>' +
        '<div class="field"><label>Portal Password *</label><input name="password" value="' + esc(c.password) + '" required></div>' +
        '<div class="field"><label>Phone</label><input name="phone" value="' + esc(c.phone || '') + '"></div>' +
        '<div class="field"><label>Service Plan</label><input name="plan" value="' + esc(c.plan || '') + '"></div>' +
        '<div class="field"><label>Project Title</label><input name="projectTitle" value="' + esc(c.projectTitle || '') + '"></div>' +
        '<div class="field"><label>Progress (0–100%)</label><input type="number" min="0" max="100" name="progress" value="' + esc(Number(c.progress) || 0) + '"></div>' +
        '<div class="field"><label>Next Review Date</label><input type="date" name="nextReview" value="' + esc(c.nextReview || '') + '"></div>' +
        '<div class="field"><label>Account Status</label><select name="status"><option value="active"' + (c.status !== 'paused' ? ' selected' : '') + '>Active</option><option value="paused"' + (c.status === 'paused' ? ' selected' : '') + '>Paused</option></select></div>' +
        '<div class="field span-2"><label>Account Manager</label><input name="manager" value="' + esc(c.manager || 'IKSY Growth Desk') + '"></div>' +
        '<div class="field span-2"><label>Latest Update Note <small>(visible inside Client Portal)</small></label><textarea name="notes" rows="3">' + esc(c.notes || '') + '</textarea></div>' +
        '<div class="modal-foot span-2"><button type="button" class="btn btn-ghost" id="m-cancel">Cancel</button><button type="submit" class="btn btn-primary">' + (existing ? 'Save Client' : 'Create Client') + '</button></div>' +
      '</form>'
    );

    $('#m-cancel').addEventListener('click', closeModal);
    $('#c-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      var store = S.load();
      var email = f.get('email').trim().toLowerCase();
      var dup = store.clients.find(function (x) { return x.email.toLowerCase() === email && (!existing || x.id !== existing.id); });
      if (dup) { toast('Another client already uses that email.', 'bad'); return; }
      var rec = Object.assign({}, c, {
        id: existing ? existing.id : S.uid('c'),
        name: f.get('name').trim(),
        businessName: f.get('businessName').trim(),
        email: f.get('email').trim(),
        password: f.get('password'),
        phone: f.get('phone').trim(),
        plan: f.get('plan').trim(),
        projectTitle: f.get('projectTitle').trim(),
        progress: Math.max(0, Math.min(100, Number(f.get('progress')) || 0)),
        nextReview: f.get('nextReview'),
        status: f.get('status'),
        manager: f.get('manager').trim(),
        notes: f.get('notes').trim()
      });
      if (existing) store.clients = store.clients.map(function (x) { return x.id === existing.id ? rec : x; });
      else store.clients.push(rec);
      S.save(store);
      closeModal();
      toast(existing ? 'Client account updated!' : 'Client account created!');
      render();
    });
  }

  function openClientPortalManager(clientId, tab) {
    var d = S.load();
    var c = (d.clients || []).find(function (x) { return x.id === clientId; });
    if (!c) return;
    tab = tab || 'deliverables';
    c.deliverables = c.deliverables || [];
    c.invoices = c.invoices || [];
    c.files = c.files || [];

    var body =
      '<div class="sub-tabs">' +
        '<button type="button" data-st="deliverables" class="' + (tab === 'deliverables' ? 'active' : '') + '">Deliverables (' + c.deliverables.length + ')</button>' +
        '<button type="button" data-st="invoices" class="' + (tab === 'invoices' ? 'active' : '') + '">Invoices (' + c.invoices.length + ')</button>' +
        '<button type="button" data-st="files" class="' + (tab === 'files' ? 'active' : '') + '">Shared Files (' + c.files.length + ')</button>' +
      '</div>';

    if (tab === 'deliverables') {
      body += '<div class="sub-list">' + (c.deliverables.length ? c.deliverables.map(function (del) {
        return '<div class="sub-row"><div><strong>' + esc(del.title) + '</strong><small>Due: ' + esc(S.fmtDate(del.dueDate)) + (del.link ? ' · ' + esc(del.link) : '') + '</small></div>' +
          '<div class="row-acts">' +
            '<select data-del-st="' + esc(del.id) + '" style="min-height:32px;width:auto;padding:.2rem .5rem;font-size:.78rem">' +
              ['pending', 'in_review', 'approved', 'revision'].map(function (s) { return '<option value="' + s + '"' + (del.status === s ? ' selected' : '') + '>' + labelStatus(s) + '</option>'; }).join('') +
            '</select>' +
            '<button type="button" class="btn btn-xs btn-danger" data-del-rm="' + esc(del.id) + '">Remove</button>' +
          '</div></div>';
      }).join('') : '<div class="empty">No deliverables yet.</div>') + '</div>' +
      '<form id="add-del-form" class="inline-add form-grid">' +
        '<div class="field span-2"><label>Add Deliverable *</label><input name="title" placeholder="e.g. January Content Calendar (16 posts)" required></div>' +
        '<div class="field"><label>Due Date</label><input type="date" name="dueDate"></div>' +
        '<div class="field"><label>Status</label><select name="status"><option value="pending">Pending</option><option value="in_review">In Review</option><option value="approved">Approved</option><option value="revision">Needs Revision</option></select></div>' +
        '<div class="field span-2"><label>Preview / Drive Link <small>(optional)</small></label><input name="link" placeholder="https://…"></div>' +
        '<div class="span-2"><button type="submit" class="btn btn-primary btn-sm">+ Add Deliverable</button></div>' +
      '</form>';
    } else if (tab === 'invoices') {
      body += '<div class="sub-list">' + (c.invoices.length ? c.invoices.map(function (inv) {
        return '<div class="sub-row"><div><strong>' + esc(inv.number) + ' · ' + esc(S.fmtMoney(inv.amount)) + '</strong><small>' + esc(inv.description) + ' · Due ' + esc(S.fmtDate(inv.dueDate)) + '</small></div>' +
          '<div class="row-acts">' +
            '<select data-inv-st="' + esc(inv.id) + '" style="min-height:32px;width:auto;padding:.2rem .5rem;font-size:.78rem">' +
              ['pending', 'paid', 'overdue'].map(function (s) { return '<option value="' + s + '"' + (inv.status === s ? ' selected' : '') + '>' + labelStatus(s) + '</option>'; }).join('') +
            '</select>' +
            '<button type="button" class="btn btn-xs btn-danger" data-inv-rm="' + esc(inv.id) + '">Remove</button>' +
          '</div></div>';
      }).join('') : '<div class="empty">No invoices yet.</div>') + '</div>' +
      '<form id="add-inv-form" class="inline-add form-grid">' +
        '<div class="field"><label>Invoice # *</label><input name="number" placeholder="IKSY-2027-005" required></div>' +
        '<div class="field"><label>Amount (₹) *</label><input type="number" name="amount" min="0" required></div>' +
        '<div class="field span-2"><label>Description *</label><input name="description" placeholder="January Social Media Retainer" required></div>' +
        '<div class="field"><label>Due Date</label><input type="date" name="dueDate"></div>' +
        '<div class="field"><label>Status</label><select name="status"><option value="pending">Pending</option><option value="paid">Paid</option><option value="overdue">Overdue</option></select></div>' +
        '<div class="span-2"><button type="submit" class="btn btn-primary btn-sm">+ Add Invoice</button></div>' +
      '</form>';
    } else {
      body += '<div class="sub-list">' + (c.files.length ? c.files.map(function (fi) {
        return '<div class="sub-row"><div><strong>' + esc(fi.label) + '</strong><small>' + esc(fi.url) + '</small></div>' +
          '<button type="button" class="btn btn-xs btn-danger" data-file-rm="' + esc(fi.id) + '">Remove</button></div>';
      }).join('') : '<div class="empty">No shared files yet.</div>') + '</div>' +
      '<form id="add-file-form" class="inline-add form-grid">' +
        '<div class="field"><label>File / Resource Label *</label><input name="label" placeholder="Monthly Report (PDF)" required></div>' +
        '<div class="field"><label>URL (Drive / Link) *</label><input name="url" placeholder="https://…" required></div>' +
        '<div class="span-2"><button type="submit" class="btn btn-primary btn-sm">+ Share File Link</button></div>' +
      '</form>';
    }

    openModal('Portal Workspace · ' + c.businessName, body, '760px');

    $$('[data-st]', modalBody).forEach(function (b) {
      b.addEventListener('click', function () { openClientPortalManager(clientId, b.dataset.st); });
    });

    function mutateClient(fn, msg) {
      var st = S.load();
      var cl = st.clients.find(function (x) { return x.id === clientId; });
      if (!cl) return;
      fn(cl);
      S.save(st);
      if (msg) toast(msg);
      render();
      openClientPortalManager(clientId, tab);
    }

    var ad = $('#add-del-form');
    if (ad) ad.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      mutateClient(function (cl) {
        cl.deliverables = cl.deliverables || [];
        cl.deliverables.unshift({ id: S.uid('d'), title: f.get('title').trim(), dueDate: f.get('dueDate'), status: f.get('status'), link: f.get('link').trim() });
      }, 'Deliverable added!');
    });
    $$('[data-del-st]', modalBody).forEach(function (sel) {
      sel.addEventListener('change', function () {
        mutateClient(function (cl) {
          var x = cl.deliverables.find(function (i) { return i.id === sel.dataset.delSt; });
          if (x) x.status = sel.value;
        }, 'Status updated.');
      });
    });
    $$('[data-del-rm]', modalBody).forEach(function (b) {
      b.addEventListener('click', function () {
        mutateClient(function (cl) { cl.deliverables = cl.deliverables.filter(function (i) { return i.id !== b.dataset.delRm; }); }, 'Deliverable removed.');
      });
    });

    var ai = $('#add-inv-form');
    if (ai) ai.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      mutateClient(function (cl) {
        cl.invoices = cl.invoices || [];
        cl.invoices.unshift({ id: S.uid('inv'), number: f.get('number').trim(), description: f.get('description').trim(), amount: Number(f.get('amount')) || 0, dueDate: f.get('dueDate'), status: f.get('status') });
      }, 'Invoice added!');
    });
    $$('[data-inv-st]', modalBody).forEach(function (sel) {
      sel.addEventListener('change', function () {
        mutateClient(function (cl) {
          var x = cl.invoices.find(function (i) { return i.id === sel.dataset.invSt; });
          if (x) x.status = sel.value;
        }, 'Invoice status updated.');
      });
    });
    $$('[data-inv-rm]', modalBody).forEach(function (b) {
      b.addEventListener('click', function () {
        mutateClient(function (cl) { cl.invoices = cl.invoices.filter(function (i) { return i.id !== b.dataset.invRm; }); }, 'Invoice removed.');
      });
    });

    var af = $('#add-file-form');
    if (af) af.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      mutateClient(function (cl) {
        cl.files = cl.files || [];
        cl.files.unshift({ id: S.uid('f'), label: f.get('label').trim(), url: f.get('url').trim() });
      }, 'File link shared!');
    });
    $$('[data-file-rm]', modalBody).forEach(function (b) {
      b.addEventListener('click', function () {
        mutateClient(function (cl) { cl.files = cl.files.filter(function (i) { return i.id !== b.dataset.fileRm; }); }, 'File removed.');
      });
    });
  }

  /* === 5. ENQUIRIES & MESSAGES === */
  function renderEnquiries(root, data) {
    var q = state.eSearch.toLowerCase();
    var items = (data.enquiries || []).filter(function (e) {
      var stOk = state.eStatus === 'all' || e.status === state.eStatus;
      var srOk = state.eSource === 'all' || e.source === state.eSource;
      var qOk = !q || [e.name, e.email, e.phone, e.businessName, e.service, e.message].join(' ').toLowerCase().indexOf(q) >= 0;
      return stOk && srOk && qOk;
    });

    root.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-left">' +
          '<input type="search" id="e-search" placeholder="Search enquiries…" value="' + esc(state.eSearch) + '">' +
          '<select id="e-source">' +
            '<option value="all"' + (state.eSource === 'all' ? ' selected' : '') + '>All Sources</option>' +
            '<option value="website"' + (state.eSource === 'website' ? ' selected' : '') + '>Website Form</option>' +
          '</select>' +
          '<select id="e-status">' +
            '<option value="all"' + (state.eStatus === 'all' ? ' selected' : '') + '>All Status</option>' +
            '<option value="new"' + (state.eStatus === 'new' ? ' selected' : '') + '>New</option>' +
            '<option value="contacted"' + (state.eStatus === 'contacted' ? ' selected' : '') + '>Contacted</option>' +
            '<option value="qualified"' + (state.eStatus === 'qualified' ? ' selected' : '') + '>Qualified</option>' +
            '<option value="closed"' + (state.eStatus === 'closed' ? ' selected' : '') + '>Closed</option>' +
          '</select>' +
        '</div>' +
        '<button type="button" class="btn btn-ghost" id="e-csv-btn">Export CSV ↓</button>' +
      '</div>' +
      '<div class="panel"><div class="table-wrap">' +
        (items.length ? '<table class="tbl"><thead><tr><th>Lead / Client</th><th>Source</th><th>Service / Topic</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>' +
          items.map(function (e) {
            return '<tr>' +
              '<td><strong>' + esc(e.name) + '</strong>' + (e.businessName ? '<span class="row-sub">' + esc(e.businessName) + '</span>' : '') + '<span class="row-sub">' + esc(e.phone || e.email) + '</span></td>' +
              '<td><span class="badge ' + (e.source === 'free_audit' ? 'badge-published' : e.source === 'client_portal' ? 'badge-in_review' : 'badge-feat') + '">' + (e.source === 'free_audit' ? 'Free Audit' : e.source === 'client_portal' ? 'Portal' : 'Website') + '</span></td>' +
              '<td style="max-width:260px">' + esc(e.service || e.goal || 'General Enquiry') + '<span class="row-sub">' + esc((e.message || '').slice(0, 75)) + '</span></td>' +
              '<td>' + esc(S.fmtDate(e.createdAt)) + '</td>' +
              '<td><span class="badge badge-' + esc(e.status) + '">' + esc(labelStatus(e.status)) + '</span></td>' +
              '<td><div class="row-acts">' +
                '<button type="button" class="btn btn-xs" data-e-view="' + esc(e.id) + '">View / Reply</button>' +
                '<button type="button" class="btn btn-xs btn-danger" data-e-del="' + esc(e.id) + '">Delete</button>' +
              '</div></td>' +
            '</tr>';
          }).join('') +
        '</tbody></table>' : '<div class="empty">No enquiries match this filter.</div>') +
      '</div></div>' +

      '<div class="panel" style="margin-top:1.35rem">' +
        '<div class="panel-head">' +
          '<div><h3>notes.txt — Contact Us Form Data</h3><p class="row-sub">Every submission from Contact Us is appended directly into <code>notes.txt</code> in your project folder.</p></div>' +
          '<div style="display:flex;gap:.45rem;flex-wrap:wrap">' +
            '<button type="button" class="btn btn-sm btn-ghost" id="notes-refresh-btn">Refresh</button>' +
            '<button type="button" class="btn btn-sm btn-ghost" id="notes-copy-btn">Copy Text</button>' +
            '<button type="button" class="btn btn-sm btn-gold" id="notes-dl-btn">Download notes.txt</button>' +
            '<button type="button" class="btn btn-sm btn-primary" id="notes-save-btn">Save to notes.txt</button>' +
          '</div>' +
        '</div>' +
        '<textarea id="notes-txt-view" rows="12" style="font-family:Consolas,Menlo,monospace;font-size:.83rem;line-height:1.55;background:#FFFDF8;white-space:pre;overflow-x:auto" placeholder="Loading notes.txt…"></textarea>' +
        '<div class="status" id="notes-status" style="margin-top:.55rem"></div>' +
      '</div>';

    $('#e-search').addEventListener('input', function () { var pos = this.selectionStart; state.eSearch = this.value; renderEnquiries(root, S.load()); var el = $('#e-search'); el.focus(); el.setSelectionRange(pos, pos); });
    $('#e-source').addEventListener('change', function () { state.eSource = this.value; renderEnquiries(root, S.load()); });
    $('#e-status').addEventListener('change', function () { state.eStatus = this.value; renderEnquiries(root, S.load()); });
    $('#e-csv-btn').addEventListener('click', function () {
      var rows = [['Date', 'Source', 'Name', 'Business', 'Industry', 'City', 'Phone', 'Email', 'Budget', 'Audit Areas', 'Goal', 'Service', 'Status', 'Message', 'Notes']];
      (S.load().enquiries || []).forEach(function (e) {
        rows.push([e.createdAt, e.source, e.name, e.businessName, e.industry, e.city, e.phone, e.email, e.budget, e.auditAreas, e.goal, e.service, e.status, e.message, e.notes]);
      });
      var csv = rows.map(function (r) { return r.map(function (v) { return '"' + String(v || '').replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
      S.downloadFile('iksy-enquiries.csv', csv, 'text/csv;charset=utf-8');
      toast('CSV exported!');
    });
    $$('[data-e-view]', root).forEach(function (b) { b.addEventListener('click', function () { openEnquiryModal(b.dataset.eView); }); });
    $$('[data-e-del]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('Delete this enquiry?')) return;
        var d = S.load();
        d.enquiries = d.enquiries.filter(function (x) { return x.id !== b.dataset.eDel; });
        S.save(d);
        toast('Enquiry deleted.');
        render();
      });
    });

    /* Load & manage notes.txt right inside the Admin Panel */
    var notesArea = $('#notes-txt-view', root);
    var notesStatus = $('#notes-status', root);
    function loadNotesContent(showToast) {
      if (!notesArea || !S.fetchNotes) return;
      notesStatus.className = 'status';
      notesStatus.textContent = '';
      S.fetchNotes().then(function (txt) {
        notesArea.value = txt;
        if (showToast) toast('Loaded latest notes.txt ✓');
      }).catch(function () {
        notesArea.value = '';
        notesArea.placeholder = 'Could not read notes.txt directly. Start Start-IKSY-Server.bat and open http://localhost:8080/admin.html.';
        notesStatus.className = 'status bad';
        notesStatus.textContent = 'Start Start-IKSY-Server.bat to view and save notes.txt live.';
      });
    }
    loadNotesContent(false);
    $('#notes-refresh-btn', root).addEventListener('click', function () { loadNotesContent(true); });
    $('#notes-copy-btn', root).addEventListener('click', function () {
      if (navigator.clipboard) {
        navigator.clipboard.writeText(notesArea.value || '').then(function () { toast('Copied notes.txt!'); }).catch(function () { toast('Could not copy.', 'bad'); });
      } else {
        notesArea.select(); document.execCommand('copy'); toast('Copied notes.txt!');
      }
    });
    $('#notes-dl-btn', root).addEventListener('click', function () {
      S.downloadFile('notes.txt', notesArea.value || '', 'text/plain;charset=utf-8');
      toast('Downloaded notes.txt!');
    });
    $('#notes-save-btn', root).addEventListener('click', function () {
      if (!S.isServerConnected || !S.isServerConnected()) {
        toast('Start Start-IKSY-Server.bat first to save changes directly to notes.txt.', 'bad');
        return;
      }
      S.saveNotes(notesArea.value).then(function () {
        notesStatus.className = 'status ok';
        notesStatus.textContent = 'Saved directly to notes.txt.';
      }).catch(function () {
        notesStatus.className = 'status bad';
        notesStatus.textContent = 'Failed to save notes.txt.';
      });
    });
  }

  function openEnquiryModal(id) {
    var d = S.load();
    var e = (d.enquiries || []).find(function (x) { return x.id === id; });
    if (!e) return;
    var cleanPhone = String(e.phone || '').replace(/\D/g, '');
    openModal('Enquiry Details · ' + e.name,
      '<div class="form-grid" style="margin-bottom:1.1rem">' +
        '<div><small class="eyebrow">Contact</small><strong>' + esc(e.name) + '</strong><span class="row-sub">' + esc(e.email) + '</span><span class="row-sub">' + esc(e.phone) + '</span></div>' +
        '<div><small class="eyebrow">Business &amp; Source</small><strong>' + esc(e.businessName || '—') + '</strong><span class="row-sub">' + (e.source === 'free_audit' ? 'Free Digital Audit Request' : e.source === 'client_portal' ? 'Client Portal Message' : 'Website Contact Form') + ' · ' + esc(S.fmtDate(e.createdAt)) + '</span></div>' +
        (e.industry || e.city || e.budget ? '<div class="span-2"><small class="eyebrow">Audit Profile</small>' + esc([e.industry, e.city, e.budget].filter(Boolean).join(' · ')) + '</div>' : '') +
        (e.auditAreas ? '<div class="span-2"><small class="eyebrow">Areas to Audit</small>' + esc(e.auditAreas) + '</div>' : '') +
        (e.goal || e.service ? '<div class="span-2"><small class="eyebrow">Interest</small>' + esc(e.goal || '') + (e.goal && e.service ? ' · ' : '') + esc(e.service || '') + '</div>' : '') +
        (e.website || e.social ? '<div class="span-2"><small class="eyebrow">Links</small>' + esc([e.website, e.social].filter(Boolean).join(' · ')) + '</div>' : '') +
        '<div class="span-2"><small class="eyebrow">Message</small><p style="background:var(--cream);padding:.85rem 1rem;border-radius:8px;border:1px solid var(--line)">' + esc(e.message || 'No message provided.') + '</p></div>' +
      '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-bottom:1.1rem">' +
        (cleanPhone ? '<a class="btn btn-sm btn-gold" href="https://wa.me/' + encodeURIComponent(cleanPhone.length === 10 ? '91' + cleanPhone : cleanPhone) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>' : '') +
        (e.phone ? '<a class="btn btn-sm btn-ghost" href="tel:' + esc(e.phone) + '">Call</a>' : '') +
        (e.email ? '<a class="btn btn-sm btn-ghost" href="mailto:' + esc(e.email) + '">Email</a>' : '') +
      '</div>' +
      '<form id="e-upd-form" class="form-grid">' +
        '<div class="field"><label>Status</label><select name="status">' + ['new', 'contacted', 'qualified', 'closed'].map(function (s) { return '<option value="' + s + '"' + (e.status === s ? ' selected' : '') + '>' + labelStatus(s) + '</option>'; }).join('') + '</select></div>' +
        '<div class="field span-2"><label>Internal Notes <small>(private admin follow-up notes)</small></label><textarea name="notes" rows="3">' + esc(e.notes || '') + '</textarea></div>' +
        '<div class="modal-foot span-2"><button type="button" class="btn btn-ghost" id="m-cancel">Close</button><button type="submit" class="btn btn-primary">Save Update</button></div>' +
      '</form>'
    );

    $('#m-cancel').addEventListener('click', closeModal);
    $('#e-upd-form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var f = new FormData(this);
      var st = S.load();
      var item = st.enquiries.find(function (x) { return x.id === e.id; });
      if (item) {
        item.status = f.get('status');
        item.notes = f.get('notes').trim();
        S.save(st);
      }
      closeModal();
      toast('Enquiry updated!');
      render();
    });
  }

  /* === 6. THEMES & OCCASIONS STUDIO === */
  function renderThemes(root, data) {
    var themes = data.themes || [];
    var activeId = data.activeThemeId || 'default';
    var today = new Date().toISOString().slice(0, 10);
    var scheduledTheme = data.autoThemeByDate ? themes.find(function (t) {
      if (t.id === 'default' || (!t.startDate && !t.endDate)) return false;
      if (t.startDate && today < t.startDate) return false;
      if (t.endDate && today > t.endDate) return false;
      return true;
    }) : null;
    var liveTheme = scheduledTheme || themes.find(function (t) { return t.id === activeId; }) || themes[0] || { name: 'IKSY Classic', emoji: '✦', id: 'default' };

    var offlineNotice = (S.isServerConnected && S.isServerConnected()) ? '' :
      '<div class="panel" style="border-color:#E4ACA5;background:#FBE9E7;color:#8A1F15;margin-bottom:1.15rem">' +
        '<strong>⚠ Changes are NOT being saved to <code>data/themes.json</code> yet!</strong> ' +
        'Double-click <strong>Start-IKSY-Server.bat</strong> in your project folder, keep it open, and open <code>http://localhost:8080/admin.html</code> so activated themes immediately update the main website.' +
      '</div>';

    root.innerHTML =
      offlineNotice +
      '<div class="theme-live-banner">' +
        '<div>' +
          '<small>Currently Live on Website' + (scheduledTheme ? ' (Auto-Scheduled)' : '') + '</small>' +
          '<h3>' + esc((liveTheme.emoji || '') + ' ' + liveTheme.name) + '</h3>' +
          '<p>' + esc(liveTheme.bannerEnabled && liveTheme.bannerText ? liveTheme.bannerText : 'Classic brand styling active — activate any festival or custom occasion below.') + '</p>' +
        '</div>' +
        '<div style="display:flex;gap:.55rem;flex-wrap:wrap">' +
          '<a class="btn btn-gold btn-sm" href="index.html" target="_blank" rel="noopener">Preview Live Website ↗</a>' +
          (activeId !== 'default' ? '<button type="button" class="btn btn-ghost btn-sm" id="th-reset-classic" style="color:var(--ivory);border-color:rgba(252,249,242,.45)">Reset to Classic</button>' : '') +
        '</div>' +
      '</div>' +

      '<div class="theme-auto-bar">' +
        '<label class="check-row"><input type="checkbox" id="th-auto-date"' + (data.autoThemeByDate ? ' checked' : '') + '> <span><strong>Auto-Activate by Date Schedule</strong> — automatically switch to any theme whose Start/End dates match today (' + esc(S.fmtDate(today)) + ')</span></label>' +
        '<button type="button" class="btn btn-primary btn-sm" id="th-add-btn">+ Create Custom Theme</button>' +
      '</div>' +

      '<div class="theme-grid">' + themes.map(function (t) {
        var c = t.colors || {};
        var isLive = liveTheme.id === t.id;
        var bg = t.heroGradient || ('linear-gradient(135deg,' + (c.primary || '#123A34') + ',' + (c.dark || '#0D2B27') + ')');
        var img = S.safeUrl(t.heroImageUrl || '');
        var isIdbImg = !!(window.IKSY_MEDIA && window.IKSY_MEDIA.isIdb(img));
        var imgTag = img
          ? (isIdbImg
              ? '<img data-idb-src="' + esc(img) + '" alt="' + esc(t.name) + '">'
              : '<img src="' + esc(img) + '" alt="' + esc(t.name) + '">')
          : '';
        var scheduleTxt = (t.startDate || t.endDate) ? (S.fmtDate(t.startDate || '—') + ' → ' + S.fmtDate(t.endDate || '—')) : 'Manual activation';
        return (
          '<article class="theme-card' + (isLive ? ' is-active' : '') + '">' +
            '<div class="theme-prev' + (t.darkHero ? '' : ' light') + '" style="background:' + esc(bg) + '">' +
              imgTag +
              '<span class="theme-prev-pill' + (isLive ? ' live' : '') + '">' + (isLive ? '● Live' : esc(t.occasion || 'Theme')) + '</span>' +
              '<div class="theme-prev-title">' + esc((t.emoji || '') + ' ' + t.name) + '</div>' +
            '</div>' +
            '<div class="theme-card-body">' +
              '<div class="theme-swatches">' +
                '<i style="background:' + esc(c.primary || '#123A34') + '" title="Primary"></i>' +
                '<i style="background:' + esc(c.dark || '#0D2B27') + '" title="Dark"></i>' +
                '<i style="background:' + esc(c.sand || '#D8B98A') + '" title="Sand/Highlight"></i>' +
                '<i style="background:' + esc(c.gold || '#B28A4A') + '" title="Accent"></i>' +
                '<i style="background:' + esc(c.cream || '#F7F1E5') + '" title="Surface"></i>' +
              '</div>' +
              '<div class="theme-meta">' +
                '<strong>' + esc(scheduleTxt) + '</strong><br>' +
                'Float: ' + esc(t.particles || 'none') + ' · Decor: ' + esc(t.decorSvg || 'none') + ' · Scroll: ' + esc(t.scrollEffect || 'rise') +
                (isIdbImg ? ' · Local Image ✓' : '') +
                (t.videoUrl ? (window.IKSY_MEDIA && window.IKSY_MEDIA.isIdb(t.videoUrl) ? ' · Local Video ✓' : ' · Video BG ✓') : '') +
              '</div>' +
              '<div class="theme-acts">' +
                (activeId === t.id && !scheduledTheme
                  ? '<button type="button" class="btn btn-xs" disabled style="opacity:.65;cursor:default">Active</button>'
                  : '<button type="button" class="btn btn-xs btn-primary" data-th-use="' + esc(t.id) + '" style="background:var(--forest);color:var(--ivory)">Activate</button>') +
                '<button type="button" class="btn btn-xs btn-ghost" data-th-edit="' + esc(t.id) + '">Edit / Customize</button>' +
                '<button type="button" class="btn btn-xs btn-ghost" data-th-dup="' + esc(t.id) + '">Duplicate</button>' +
                (!t.isBuiltIn ? '<button type="button" class="btn btn-xs btn-danger" data-th-del="' + esc(t.id) + '">Delete</button>' : '') +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }).join('') + '</div>';

    if (window.IKSY_MEDIA) {
      $$('img[data-idb-src]', root).forEach(function (im) {
        window.IKSY_MEDIA.resolveUrl(im.dataset.idbSrc).then(function (u) {
          if (u) im.src = u;
        });
      });
    }

    var resetBtn = $('#th-reset-classic', root);
    if (resetBtn) resetBtn.addEventListener('click', function () {
      var d = S.load();
      d.activeThemeId = 'default';
      d.autoThemeByDate = false;
      S.save(d);
      toast('Website reset to IKSY Classic theme.');
      render();
    });
    $('#th-auto-date', root).addEventListener('change', function () {
      var d = S.load();
      d.autoThemeByDate = this.checked;
      S.save(d);
      toast(this.checked ? 'Auto-schedule by date enabled!' : 'Auto-schedule turned off.');
      render();
    });
    $('#th-add-btn', root).addEventListener('click', function () { openThemeForm(); });
    $$('[data-th-use]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var d = S.load();
        d.activeThemeId = b.dataset.thUse;
        d.autoThemeByDate = false;
        S.save(d);
        var chosen = d.themes.find(function (x) { return x.id === b.dataset.thUse; });
        if (S.isServerConnected && S.isServerConnected()) {
          toast('Activating "' + (chosen ? chosen.name : 'Theme') + '"…');
        } else {
          toast('Server NOT running! Double-click Start-IKSY-Server.bat and open http://localhost:8080/admin.html to update the live website.', 'bad');
        }
        render();
      });
    });
    $$('[data-th-edit]', root).forEach(function (b) {
      b.addEventListener('click', function () { openThemeForm(b.dataset.thEdit); });
    });
    $$('[data-th-dup]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var d = S.load();
        var src = d.themes.find(function (x) { return x.id === b.dataset.thDup; });
        if (!src) return;
        var copy = JSON.parse(JSON.stringify(src));
        copy.id = S.uid('theme');
        copy.name = src.name + ' (Copy)';
        copy.isBuiltIn = false;
        d.themes.push(copy);
        S.save(d);
        toast('Theme duplicated! Click Edit to customize.');
        render();
      });
    });
    $$('[data-th-del]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!confirm('Delete this custom theme permanently?')) return;
        var d = S.load();
        var victim = d.themes.find(function (x) { return x.id === b.dataset.thDel; });
        d.themes = d.themes.filter(function (x) { return x.id !== b.dataset.thDel; });
        if (victim && window.IKSY_MEDIA) {
          if (window.IKSY_MEDIA.isIdb(victim.heroImageUrl) && !d.themes.some(function (x) { return x.heroImageUrl === victim.heroImageUrl; })) {
            window.IKSY_MEDIA.remove(victim.heroImageUrl);
          }
          if (window.IKSY_MEDIA.isIdb(victim.videoUrl) && !d.themes.some(function (x) { return x.videoUrl === victim.videoUrl; })) {
            window.IKSY_MEDIA.remove(victim.videoUrl);
          }
        }
        if (d.activeThemeId === b.dataset.thDel) d.activeThemeId = 'default';
        S.save(d);
        toast('Custom theme deleted.');
        render();
      });
    });
  }

  function openThemeForm(id) {
    var d = S.load();
    var existing = id ? (d.themes || []).find(function (t) { return t.id === id; }) : null;
    var t = existing ? JSON.parse(JSON.stringify(existing)) : {
      name: '', emoji: '🎉', occasion: 'Special Day', isBuiltIn: false,
      startDate: '', endDate: '',
      colors: { primary: '#123A34', dark: '#0D2B27', sand: '#D8B98A', gold: '#B28A4A', cream: '#F7F1E5', heroInk: '#FCF9F2' },
      heroGradient: 'linear-gradient(145deg,#123A34,#0D2B27)',
      pageGradient: 'linear-gradient(135deg,#123A34,#0D2B27)',
      bannerBg: 'linear-gradient(90deg,#081B18,#123A34,#081B18)',
      accentBar: 'linear-gradient(90deg,#D8B98A,#B28A4A,#D8B98A)',
      font: 'playfair',
      darkHero: true, darkPageHero: true,
      bannerEnabled: true,
      bannerText: 'Special occasion offer live now — talk with IKSY Digital today!',
      bannerCtaText: 'Claim Offer →', bannerCtaUrl: 'contact.html',
      heroBadge: 'Limited Edition Theme',
      heroImageUrl: '', videoUrl: '', mediaOpacity: 0.85,
      decorSvg: 'none', particles: 'sparkles', particleDensity: 'medium',
      scrollEffect: 'glow', scrollBar: true
    };
    var c = t.colors || {};
    var isDefault = existing && existing.id === 'default';

    openModal(existing ? 'Edit Theme · ' + t.name : 'Create Custom Occasion Theme',
      '<div class="theme-editor-preview" id="th-live-prev" style="background:' + esc(t.heroGradient || c.primary) + ';color:' + (t.darkHero ? '#FCF9F2' : (c.primary || '#123A34')) + '">' +
        '<strong id="th-prev-title">' + esc((t.emoji || '') + ' ' + (t.name || 'Your Theme Title')) + '</strong>' +
        '<span id="th-prev-sub">' + esc(t.bannerText || 'Preview of occasion banner & headline styling') + '</span>' +
      '</div>' +

      '<form id="th-form" class="form-grid">' +
        '<div class="field"><label>Theme Name *</label><input name="name" id="tf-name" value="' + esc(t.name) + '" placeholder="e.g. Ganesh Chaturthi 2027" required></div>' +
        '<div class="field"><label>Emoji Icon</label><input name="emoji" id="tf-emoji" value="' + esc(t.emoji || '') + '" placeholder="🪔"></div>' +
        '<div class="field"><label>Occasion Label</label><input name="occasion" value="' + esc(t.occasion || '') + '" placeholder="e.g. Festival / Sale / Anniversary"></div>' +
        '<div class="field"><label>Heading Typography</label><select name="font">' +
          '<option value="cormorant"' + (t.font === 'cormorant' ? ' selected' : '') + '>Classic Cormorant Garamond</option>' +
          '<option value="playfair"' + (t.font === 'playfair' ? ' selected' : '') + '>Festive Playfair Display</option>' +
          '<option value="rozha"' + (t.font === 'rozha' ? ' selected' : '') + '>Royal Indian (Rozha One)</option>' +
          '<option value="cinzel"' + (t.font === 'cinzel' ? ' selected' : '') + '>Ceremonial (Cinzel Decorative)</option>' +
          '<option value="poppins"' + (t.font === 'poppins' ? ' selected' : '') + '>Modern Bold (Poppins)</option>' +
        '</select></div>' +

        '<div class="field"><label>Auto-Schedule Start Date <small>(optional)</small></label><input type="date" name="startDate" value="' + esc(t.startDate || '') + '"></div>' +
        '<div class="field"><label>Auto-Schedule End Date <small>(optional)</small></label><input type="date" name="endDate" value="' + esc(t.endDate || '') + '"></div>' +

        '<div class="field"><label>Primary Color</label><div class="color-pick"><input type="color" id="tf-c-primary" name="cPrimary" value="' + esc(c.primary || '#123A34') + '"><span class="row-sub">Main buttons &amp; headings</span></div></div>' +
        '<div class="field"><label>Dark Shade Color</label><div class="color-pick"><input type="color" id="tf-c-dark" name="cDark" value="' + esc(c.dark || '#0D2B27') + '"><span class="row-sub">Gradients &amp; hover</span></div></div>' +
        '<div class="field"><label>Highlight / Sand Color</label><div class="color-pick"><input type="color" name="cSand" value="' + esc(c.sand || '#D8B98A') + '"><span class="row-sub">Badges &amp; light accents</span></div></div>' +
        '<div class="field"><label>Accent / Gold Color</label><div class="color-pick"><input type="color" name="cGold" value="' + esc(c.gold || '#B28A4A') + '"><span class="row-sub">Borders &amp; shimmer</span></div></div>' +

        '<div class="field span-2"><label>Occasion Hero Gradient (CSS)</label><input name="heroGradient" id="tf-grad" value="' + esc(t.heroGradient || '') + '" placeholder="linear-gradient(155deg,#1A0C2E,#3B1259)"></div>' +
        '<div class="field span-2"><label>Top Banner Gradient (CSS)</label><input name="bannerBg" value="' + esc(t.bannerBg || '') + '" placeholder="linear-gradient(90deg,#1F1033,#6A1B59,#1F1033)"></div>' +

        '<div class="field span-2"><label>Hero Background Image <small>(upload a file from your computer or enter a URL)</small></label>' +
          '<div class="upload-box">' +
            '<div class="upload-box-top"><strong>Upload Image File</strong><span class="row-sub">JPG, PNG, WebP, or GIF</span></div>' +
            '<input type="file" id="tf-img-file" accept="image/*">' +
            '<div class="upload-preview" id="tf-img-prev" hidden><img id="tf-img-thumb" alt="Selected theme image"><div class="upload-preview-meta"><strong id="tf-img-name">Image</strong><small id="tf-img-size">Ready</small></div><button type="button" class="btn btn-xs btn-danger" id="tf-img-clear">Remove</button></div>' +
            '<span class="upload-or">Or paste URL / pick a built-in backdrop</span>' +
            '<input name="heroImageUrl" id="tf-img" value="' + esc(t.heroImageUrl || '') + '" placeholder="assets/themes/diwali-hero.jpg or https://…">' +
            '<div class="preset-strip">' +
              '<button type="button" class="preset-chip" data-img="assets/themes/diwali-hero.jpg">Diwali Backdrop</button>' +
              '<button type="button" class="preset-chip" data-img="assets/themes/holi-hero.jpg">Holi Backdrop</button>' +
              '<button type="button" class="preset-chip" data-img="assets/themes/christmas-hero.jpg">Christmas/NY Backdrop</button>' +
              '<button type="button" class="preset-chip" data-img="">Clear Image</button>' +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div class="field span-2"><label>Looping Background Video <small>(upload a video from your computer or enter a URL)</small></label>' +
          '<div class="upload-box">' +
            '<div class="upload-box-top"><strong>Upload Video File</strong><span class="row-sub">MP4, WebM, MOV, or OGG — stored locally in browser</span></div>' +
            '<input type="file" id="tf-vid-file" accept="video/*">' +
            '<div class="upload-preview" id="tf-vid-prev" hidden><video id="tf-vid-thumb" muted loop playsinline autoplay></video><div class="upload-preview-meta"><strong id="tf-vid-name">Video</strong><small id="tf-vid-size">Ready</small></div><button type="button" class="btn btn-xs btn-danger" id="tf-vid-clear">Remove</button></div>' +
            '<span class="upload-or">Or paste an external video URL</span>' +
            '<input name="videoUrl" id="tf-vid" value="' + esc(t.videoUrl || '') + '" placeholder="https://…/loop.mp4">' +
          '</div>' +
        '</div>' +
        '<div class="field span-2"><label>Media Opacity (0.2 – 1.0)</label><input type="number" step="0.05" min="0.2" max="1" name="mediaOpacity" value="' + esc(t.mediaOpacity == null ? 0.85 : t.mediaOpacity) + '"></div>' +

        '<div class="field"><label>Decorative SVG Illustration</label><select name="decorSvg">' +
          [['none', 'None'], ['toran', 'Diwali Toran & Mandala'], ['splash', 'Holi Color Splashes'], ['mandala', 'Tricolor Mandala'], ['pine', 'Festive Garland & Baubles'], ['lotus', 'Navratri Lotus Border'], ['hearts', 'Romantic Hearts']].map(function (o) {
            return '<option value="' + o[0] + '"' + (t.decorSvg === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') +
        '</select></div>' +
        '<div class="field"><label>Floating Animated Elements</label><select name="particles">' +
          [['none', 'None'], ['diyas', 'Glowing Diyas & Sparkles (Rise)'], ['sparkles', 'Golden Sparkles'], ['petals', 'Flower Petals'], ['confetti', 'Colorful Holi Confetti'], ['snow', 'Soft Snowflakes'], ['hearts', 'Floating Hearts (Rise)'], ['tricolor', 'Tricolor Petals']].map(function (o) {
            return '<option value="' + o[0] + '"' + (t.particles === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') +
        '</select></div>' +
        '<div class="field"><label>Floating Density</label><select name="particleDensity">' +
          ['subtle', 'medium', 'festive'].map(function (o) { return '<option value="' + o + '"' + (t.particleDensity === o ? ' selected' : '') + '>' + o.charAt(0).toUpperCase() + o.slice(1) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label>Scroll Reveal Animation</label><select name="scrollEffect">' +
          [['rise', 'Classic Lift'], ['glow', 'Golden Glow Reveal'], ['zoom', 'Soft Zoom'], ['tilt', 'Gentle Editorial Tilt'], ['slide', 'Slide In']].map(function (o) {
            return '<option value="' + o[0] + '"' + (t.scrollEffect === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') +
        '</select></div>' +

        '<div class="field span-2"><label>Hero Badge Text</label><input name="heroBadge" value="' + esc(t.heroBadge || '') + '" placeholder="e.g. Shubh Deepavali · Special Edition"></div>' +
        '<div class="field span-2"><label>Top Announcement Banner Text</label><input name="bannerText" id="tf-btext" value="' + esc(t.bannerText || '') + '" placeholder="Special festival greeting or offer message…"></div>' +
        '<div class="field"><label>Banner CTA Button Text</label><input name="bannerCtaText" value="' + esc(t.bannerCtaText || '') + '" placeholder="Book Offer →"></div>' +
        '<div class="field"><label>Banner CTA Link</label><input name="bannerCtaUrl" value="' + esc(t.bannerCtaUrl || 'contact.html') + '"></div>' +

        '<div class="field"><label class="check-row"><input type="checkbox" name="bannerEnabled"' + (t.bannerEnabled ? ' checked' : '') + '> Show Top Banner</label></div>' +
        '<div class="field"><label class="check-row"><input type="checkbox" name="darkHero"' + (t.darkHero ? ' checked' : '') + '> Dark Hero (Light Text)</label></div>' +
        '<div class="field"><label class="check-row"><input type="checkbox" name="scrollBar"' + (t.scrollBar !== false ? ' checked' : '') + '> Theme Scroll Progress Bar</label></div>' +
        (!isDefault ? '<div class="field"><label class="check-row"><input type="checkbox" name="activateNow"' + (!existing ? ' checked' : '') + '> Activate on Save</label></div>' : '') +

        '<div class="modal-foot span-2"><button type="button" class="btn btn-ghost" id="m-cancel">Cancel</button><button type="submit" class="btn btn-primary">' + (existing ? 'Save Theme Changes' : 'Create Theme') + '</button></div>' +
      '</form>',
      '840px'
    );

    var M = window.IKSY_MEDIA;
    var oldImgRef = t.heroImageUrl || '';
    var oldVidRef = t.videoUrl || '';
    var pendingImgFile = null;
    var pendingVidFile = null;
    var imgTempObjUrl = '';
    var vidTempObjUrl = '';
    var imgInput = $('#tf-img');
    var vidInput = $('#tf-vid');
    var imgFileInput = $('#tf-img-file');
    var vidFileInput = $('#tf-vid-file');
    var imgPrevWrap = $('#tf-img-prev');
    var vidPrevWrap = $('#tf-vid-prev');
    var imgThumb = $('#tf-img-thumb');
    var vidThumb = $('#tf-vid-thumb');
    var imgNameEl = $('#tf-img-name');
    var vidNameEl = $('#tf-vid-name');
    var imgSizeEl = $('#tf-img-size');
    var vidSizeEl = $('#tf-vid-size');
    var livePrev = $('#th-live-prev');
    var liveBgMedia = null;

    function revokeTemp(which) {
      if (which === 'img' && imgTempObjUrl) { try { URL.revokeObjectURL(imgTempObjUrl); } catch (err) {} imgTempObjUrl = ''; }
      if (which === 'vid' && vidTempObjUrl) { try { URL.revokeObjectURL(vidTempObjUrl); } catch (err) {} vidTempObjUrl = ''; }
    }

    function updateBannerMedia(imgSrc, vidSrc) {
      if (!livePrev) return;
      if (liveBgMedia) { liveBgMedia.remove(); liveBgMedia = null; }
      if (vidSrc) {
        liveBgMedia = document.createElement('video');
        liveBgMedia.src = vidSrc;
        liveBgMedia.muted = true; liveBgMedia.loop = true; liveBgMedia.autoplay = true; liveBgMedia.playsInline = true;
        livePrev.insertBefore(liveBgMedia, livePrev.firstChild);
        var pp = liveBgMedia.play(); if (pp && pp.catch) pp.catch(function () {});
      } else if (imgSrc) {
        liveBgMedia = document.createElement('img');
        liveBgMedia.src = imgSrc;
        liveBgMedia.alt = '';
        livePrev.insertBefore(liveBgMedia, livePrev.firstChild);
      }
    }

    function renderMediaPreviews() {
      var curImgVal = imgInput.value.trim();
      var curVidVal = vidInput.value.trim();

      var resolveImg = pendingImgFile
        ? Promise.resolve({ url: imgTempObjUrl, name: pendingImgFile.name, size: M ? M.fmtSize(pendingImgFile.size) : '' })
        : (curImgVal && M && M.isIdb(curImgVal)
            ? Promise.all([M.resolveUrl(curImgVal), M.getMeta(curImgVal)]).then(function (res) {
                return res[0] ? { url: res[0], name: (res[1] && res[1].name) || 'Uploaded Image', size: res[1] ? 'Stored locally · ' + M.fmtSize(res[1].size) : 'Stored locally' } : null;
              })
            : (curImgVal ? Promise.resolve({ url: S.safeUrl(curImgVal), name: curImgVal, size: 'Linked image' }) : Promise.resolve(null)));

      var resolveVid = pendingVidFile
        ? Promise.resolve({ url: vidTempObjUrl, name: pendingVidFile.name, size: M ? M.fmtSize(pendingVidFile.size) : '' })
        : (curVidVal && M && M.isIdb(curVidVal)
            ? Promise.all([M.resolveUrl(curVidVal), M.getMeta(curVidVal)]).then(function (res) {
                return res[0] ? { url: res[0], name: (res[1] && res[1].name) || 'Uploaded Video', size: res[1] ? 'Stored locally · ' + M.fmtSize(res[1].size) : 'Stored locally' } : null;
              })
            : (curVidVal ? Promise.resolve({ url: S.safeUrl(curVidVal), name: curVidVal, size: 'Linked video' }) : Promise.resolve(null)));

      Promise.all([resolveImg, resolveVid]).then(function (res) {
        var im = res[0], vd = res[1];
        if (im && im.url) {
          imgThumb.src = im.url;
          imgNameEl.textContent = im.name;
          imgSizeEl.textContent = im.size;
          imgPrevWrap.hidden = false;
        } else {
          imgPrevWrap.hidden = true;
          imgThumb.removeAttribute('src');
        }
        if (vd && vd.url) {
          if (vidThumb.src !== vd.url) vidThumb.src = vd.url;
          var vp = vidThumb.play(); if (vp && vp.catch) vp.catch(function () {});
          vidNameEl.textContent = vd.name;
          vidSizeEl.textContent = vd.size;
          vidPrevWrap.hidden = false;
        } else {
          vidPrevWrap.hidden = true;
          vidThumb.pause();
          vidThumb.removeAttribute('src');
        }
        updateBannerMedia(im && im.url, vd && vd.url);
      });
    }

    function syncPrev() {
      var prev = $('#th-live-prev');
      if (!prev) return;
      prev.style.background = $('#tf-grad').value || $('#tf-c-primary').value;
      $('#th-prev-title').textContent = ($('#tf-emoji').value ? $('#tf-emoji').value + ' ' : '') + ($('#tf-name').value || 'Your Theme');
      $('#th-prev-sub').textContent = $('#tf-btext').value || 'Preview of occasion banner & headline styling';
    }
    ['tf-name', 'tf-emoji', 'tf-grad', 'tf-c-primary', 'tf-btext'].forEach(function (fid) {
      var el = document.getElementById(fid);
      if (el) el.addEventListener('input', syncPrev);
    });

    imgFileInput.addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (!file) return;
      if (!file.type || file.type.indexOf('image/') !== 0) {
        toast('Please choose a valid image file (JPG, PNG, WebP, GIF).', 'bad');
        this.value = '';
        return;
      }
      revokeTemp('img');
      pendingImgFile = file;
      imgTempObjUrl = URL.createObjectURL(file);
      imgInput.value = '';
      renderMediaPreviews();
    });
    vidFileInput.addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (!file) return;
      if (!file.type || file.type.indexOf('video/') !== 0) {
        toast('Please choose a valid video file (MP4, WebM, MOV, OGG).', 'bad');
        this.value = '';
        return;
      }
      revokeTemp('vid');
      pendingVidFile = file;
      vidTempObjUrl = URL.createObjectURL(file);
      vidInput.value = '';
      renderMediaPreviews();
    });
    imgInput.addEventListener('input', function () {
      if (pendingImgFile) { revokeTemp('img'); pendingImgFile = null; imgFileInput.value = ''; }
      renderMediaPreviews();
    });
    vidInput.addEventListener('input', function () {
      if (pendingVidFile) { revokeTemp('vid'); pendingVidFile = null; vidFileInput.value = ''; }
      renderMediaPreviews();
    });
    $('#tf-img-clear').addEventListener('click', function () {
      revokeTemp('img'); pendingImgFile = null; imgFileInput.value = ''; imgInput.value = '';
      renderMediaPreviews();
    });
    $('#tf-vid-clear').addEventListener('click', function () {
      revokeTemp('vid'); pendingVidFile = null; vidFileInput.value = ''; vidInput.value = '';
      renderMediaPreviews();
    });
    $$('.preset-chip', modalBody).forEach(function (ch) {
      ch.addEventListener('click', function () {
        revokeTemp('img'); pendingImgFile = null; imgFileInput.value = '';
        imgInput.value = ch.dataset.img;
        renderMediaPreviews();
        toast(ch.dataset.img ? 'Selected backdrop!' : 'Image cleared.');
      });
    });
    $('#m-cancel').addEventListener('click', function () {
      revokeTemp('img'); revokeTemp('vid');
      closeModal();
    });
    renderMediaPreviews();

    $('#th-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var formEl = this;
      var submitBtn = formEl.querySelector('button[type="submit"]');
      var f = new FormData(formEl);
      var darkHero = f.get('darkHero') === 'on';
      var themeId = existing ? existing.id : S.uid('theme');

      if ((pendingImgFile || pendingVidFile) && !M) {
        toast('Local media storage is unavailable in this browser.', 'bad');
        return;
      }

      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Saving…'; }

      var imgPromise = pendingImgFile
        ? (S.isServerConnected && S.isServerConnected()
            ? S.uploadMedia(pendingImgFile)
            : M.saveFile('theme-img-' + themeId, pendingImgFile))
        : Promise.resolve(String(f.get('heroImageUrl') || '').trim());
      var vidPromise = pendingVidFile
        ? (S.isServerConnected && S.isServerConnected()
            ? S.uploadMedia(pendingVidFile)
            : M.saveFile('theme-vid-' + themeId, pendingVidFile))
        : Promise.resolve(String(f.get('videoUrl') || '').trim());

      Promise.all([imgPromise, vidPromise]).then(function (mediaRefs) {
        var finalImg = mediaRefs[0];
        var finalVid = mediaRefs[1];
        var store = S.load();
        store.themes = store.themes || [];

        if (M && oldImgRef && M.isIdb(oldImgRef) && oldImgRef !== finalImg) {
          var imgStillUsed = store.themes.some(function (x) { return x.id !== themeId && x.heroImageUrl === oldImgRef; });
          if (!imgStillUsed) M.remove(oldImgRef);
        }
        if (M && oldVidRef && M.isIdb(oldVidRef) && oldVidRef !== finalVid) {
          var vidStillUsed = store.themes.some(function (x) { return x.id !== themeId && x.videoUrl === oldVidRef; });
          if (!vidStillUsed) M.remove(oldVidRef);
        }

        var rec = {
          id: themeId,
          name: f.get('name').trim(),
          emoji: f.get('emoji').trim(),
          occasion: f.get('occasion').trim() || 'Special Day',
          isBuiltIn: existing ? !!existing.isBuiltIn : false,
          startDate: f.get('startDate'),
          endDate: f.get('endDate'),
          colors: {
            primary: f.get('cPrimary'),
            dark: f.get('cDark'),
            sand: f.get('cSand'),
            gold: f.get('cGold'),
            cream: (t.colors && t.colors.cream) || '#F7F1E5',
            heroInk: darkHero ? '#FCF9F2' : f.get('cPrimary')
          },
          heroGradient: f.get('heroGradient').trim(),
          pageGradient: f.get('heroGradient').trim(),
          bannerBg: f.get('bannerBg').trim(),
          accentBar: t.accentBar || ('linear-gradient(90deg,' + f.get('cGold') + ',' + f.get('cSand') + ',' + f.get('cGold') + ')'),
          font: f.get('font'),
          darkHero: darkHero,
          darkPageHero: darkHero,
          bannerEnabled: f.get('bannerEnabled') === 'on',
          bannerText: f.get('bannerText').trim(),
          bannerCtaText: f.get('bannerCtaText').trim(),
          bannerCtaUrl: f.get('bannerCtaUrl').trim() || 'contact.html',
          heroBadge: f.get('heroBadge').trim(),
          heroImageUrl: finalImg,
          videoUrl: finalVid,
          mediaOpacity: Math.max(0.2, Math.min(1, Number(f.get('mediaOpacity')) || 0.85)),
          decorSvg: f.get('decorSvg'),
          particles: f.get('particles'),
          particleDensity: f.get('particleDensity'),
          scrollEffect: f.get('scrollEffect'),
          scrollBar: f.get('scrollBar') === 'on'
        };
        if (existing) store.themes = store.themes.map(function (x) { return x.id === existing.id ? rec : x; });
        else store.themes.push(rec);
        if (f.get('activateNow') === 'on') {
          store.activeThemeId = rec.id;
          store.autoThemeByDate = false;
        }
        S.save(store);
        revokeTemp('img'); revokeTemp('vid');
        closeModal();
        toast(existing ? 'Theme updated & synced!' : 'Custom theme created!');
        render();
      }).catch(function (err) {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = existing ? 'Save Theme Changes' : 'Create Theme'; }
        toast('Could not save uploaded file: ' + ((err && err.message) || 'Unknown error'), 'bad');
      });
    });
  }

  /* === 7. SETTINGS & SYNC === */
  function exportStoreDataJs() {
    var content = '/* IKSY Digital — Exported site data */\nwindow.IKSY_DEFAULT_DATA = ' + JSON.stringify(S.load(), null, 2) + ';\n';
    S.downloadFile('store-data.js', content, 'application/javascript;charset=utf-8');
    toast('Downloaded store-data.js! Replace assets/store-data.js to publish statically.');
  }

  function renderSettings(root, data) {
    var st = data.settings || {};
    var accs = data.adminAccounts || [];
    var sess = S.getAdminSession() || {};
    var accRows = accs.map(function (a) {
      var isMe = sess.username && String(a.username || '').toLowerCase() === String(sess.username).toLowerCase();
      var canDelete = !isMe && accs.length > 1;
      return '<tr>' +
        '<td><strong>@' + esc(a.username) + '</strong>' + (isMe ? ' <span class="badge badge-feat">You</span>' : '') + '</td>' +
        '<td>' + esc(a.displayName || a.username) + '</td>' +
        '<td><span class="badge badge-active">' + esc(a.role || 'Admin') + '</span></td>' +
        '<td>' + esc(S.fmtDate(a.createdAt)) + '</td>' +
        '<td>' + (canDelete
          ? '<button type="button" class="btn btn-xs btn-danger" data-del-admin="' + esc(a.id) + '">Remove</button>'
          : '<span class="row-sub">' + (isMe ? 'Active session' : 'Primary account') + '</span>') +
        '</td>' +
      '</tr>';
    }).join('');

    root.innerHTML =
      '<div class="panel">' +
        '<div class="panel-head"><h3>Agency Contact Details</h3></div>' +
        '<form id="settings-form" class="form-grid">' +
          '<div class="field"><label>Phone Display</label><input name="phone" value="' + esc(st.phone || '') + '"></div>' +
          '<div class="field"><label>WhatsApp Number <small>(digits with country code)</small></label><input name="whatsapp" value="' + esc(st.whatsapp || '') + '"></div>' +
          '<div class="field"><label>Enquiry Email</label><input type="email" name="email" value="' + esc(st.email || '') + '"></div>' +
          '<div class="field"><label>Instagram Handle <small>(without @)</small></label><input name="instagram" value="' + esc(st.instagram || '') + '"></div>' +
          '<div class="field span-2"><label>City / Address</label><input name="city" value="' + esc(st.city || '') + '"></div>' +
          '<div class="span-2"><button type="submit" class="btn btn-primary">Save Settings</button></div>' +
        '</form>' +
      '</div>' +

      '<div class="panel">' +
        '<div class="panel-head"><h3>Admin Accounts &amp; Security</h3><span class="badge badge-feat">' + accs.length + ' Account' + (accs.length === 1 ? '' : 's') + '</span></div>' +
        '<div class="table-wrap" style="margin-bottom:1.25rem">' +
          '<table class="tbl">' +
            '<thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Created</th><th>Action</th></tr></thead>' +
            '<tbody>' + (accRows || '<tr><td colspan="5">No admin accounts found.</td></tr>') + '</tbody>' +
          '</table>' +
        '</div>' +
        '<div class="two-col">' +
          '<form id="change-pw-form" class="inline-add" style="display:grid;gap:.8rem" novalidate>' +
            '<h4 style="font:600 1.2rem var(--serif);color:var(--forest)">Change My Password</h4>' +
            '<div class="field"><label>Current Password</label><div class="pw-wrap"><input id="cp-old" type="password" name="currentPassword" autocomplete="current-password" required><button type="button" class="pw-toggle" data-pw="cp-old">Show</button></div></div>' +
            '<div class="field"><label>New Password <small>(min 6 chars)</small></label><div class="pw-wrap"><input id="cp-new" type="password" name="newPassword" autocomplete="new-password" required><button type="button" class="pw-toggle" data-pw="cp-new">Show</button></div></div>' +
            '<div class="field"><label>Confirm New Password</label><div class="pw-wrap"><input id="cp-new2" type="password" name="confirmPassword" autocomplete="new-password" required><button type="button" class="pw-toggle" data-pw="cp-new2">Show</button></div></div>' +
            '<div class="status" id="cp-status" role="status" aria-live="polite"></div>' +
            '<div><button type="submit" class="btn btn-sm btn-primary">Update Password</button></div>' +
          '</form>' +
          '<form id="add-admin-form" class="inline-add" style="display:grid;gap:.8rem" novalidate>' +
            '<h4 style="font:600 1.2rem var(--serif);color:var(--forest)">Add Team Admin</h4>' +
            '<div class="field"><label>Full Name</label><input name="displayName" placeholder="e.g. Sapna" required></div>' +
            '<div class="field"><label>Username <small>(3-24 chars)</small></label><input name="username" placeholder="e.g. sapna_iksy" required></div>' +
            '<div class="field"><label>Role</label><select name="role"><option value="Admin">Admin</option><option value="Editor">Editor</option><option value="Owner">Owner</option></select></div>' +
            '<div class="field"><label>Password <small>(min 6 chars)</small></label><div class="pw-wrap"><input id="na-pass" type="password" name="password" autocomplete="new-password" required><button type="button" class="pw-toggle" data-pw="na-pass">Show</button></div></div>' +
            '<div class="status" id="na-status" role="status" aria-live="polite"></div>' +
            '<div><button type="submit" class="btn btn-sm btn-gold">Create Admin Account</button></div>' +
          '</form>' +
        '</div>' +
      '</div>' +

      '<div class="panel">' +
        '<div class="panel-head"><h3>JSON File Storage (All Website Data)</h3>' +
          '<span class="badge ' + (S.isServerConnected && S.isServerConnected() ? 'badge-published' : 'badge-draft') + '">' +
            (S.isServerConnected && S.isServerConnected() ? '● Auto-Saving to data/*.json' : 'Read-Only / Offline') +
          '</span>' +
        '</div>' +
        '<p class="row-sub" style="margin-bottom:1rem"><strong>Zero data is picked from or saved to localStorage.</strong> Every edit in this Admin Panel saves directly into its JSON file in <code>data/</code> when running <strong>Start-IKSY-Server.bat</strong>.</p>' +
        '<div class="sync-cards">' +
          [
            ['themes', 'themes.json', 'Active theme, schedule, colors, gradients & media paths.'],
            ['services', 'services.json', 'All services, images, checklists & CTA labels.'],
            ['projects', 'projects.json', 'Our Work portfolio cards, tags & links.'],
            ['testimonials', 'testimonials.json', 'Client reviews, ratings & featured flags.'],
            ['blogs', 'blogs.json', 'All blog posts, categories & article content.'],
            ['enquiries', 'enquiries.json', 'Contact Us submissions, statuses & notes.'],
            ['settings', 'settings.json', 'Phone, WhatsApp, email, Instagram & address.'],
            ['admins', 'admins.json', 'Admin usernames & salted password hashes.']
          ].map(function (item) {
            return '<div class="sync-box"><strong>' + item[1] + '</strong><p>' + item[2] + '</p>' +
              '<button type="button" class="btn btn-sm btn-primary" data-dl-json="' + item[0] + '">Download ' + item[1] + '</button>' +
              '<input type="file" data-imp-json="' + item[0] + '" accept=".json" style="min-height:auto;padding:.35rem;background:var(--ivory)"></div>';
          }).join('') +
        '</div>' +
      '</div>' +

      '<div class="panel">' +
        '<div class="panel-head"><h3>Data Backup, Static Publish &amp; Sync</h3></div>' +
        '<div class="sync-cards">' +
          '<div class="sync-box"><strong>Download Static Publish File</strong><p>Export all services, portfolio, testimonials, blogs, themes, enquiries, settings, and hashed admin accounts as <code>store-data.js</code>. Drop it into <code>assets/store-data.js</code> to make changes live.</p><button type="button" class="btn btn-sm btn-primary" id="sync-export-js">Download store-data.js</button></div>' +
          '<div class="sync-box"><strong>Backup JSON</strong><p>Save a complete JSON snapshot of your Admin Panel data to your computer.</p><button type="button" class="btn btn-sm btn-gold" id="sync-export-json">Export JSON Backup</button></div>' +
          '<div class="sync-box"><strong>Restore JSON Backup</strong><p>Import a previously saved JSON file to restore services, portfolio, testimonials, blogs, themes, and enquiries.</p><input type="file" id="sync-import-file" accept=".json" style="min-height:auto;padding:.35rem;background:var(--ivory)"></div>' +
          '<div class="sync-box"><strong>Reset Sample Data</strong><p>Revert browser storage back to the default starter data from <code>assets/store-data.js</code>.</p><button type="button" class="btn btn-sm btn-danger" id="sync-reset">Reset to Defaults</button></div>' +
        '</div>' +
      '</div>';

    $('#settings-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      var d = S.load();
      var phone = f.get('phone').trim();
      var waRaw = f.get('whatsapp').replace(/\D/g, '');
      if (waRaw.length === 10) waRaw = '91' + waRaw;
      var waDisp = waRaw.length === 12 && waRaw.indexOf('91') === 0
        ? '+91 ' + waRaw.slice(2, 7) + ' ' + waRaw.slice(7)
        : (waRaw ? '+' + waRaw : '');
      d.settings = Object.assign({}, d.settings, {
        phone: phone,
        phoneRaw: phone.replace(/[^\d+]/g, ''),
        whatsapp: waRaw,
        whatsappDisplay: waDisp,
        email: f.get('email').trim(),
        instagram: f.get('instagram').replace(/^@/, '').trim(),
        city: f.get('city').trim()
      });
      S.save(d);
      toast('Settings saved & synced to live website!');
    });

    $$('[data-del-admin]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.dataset.delAdmin;
        var d = S.load();
        var list = d.adminAccounts || [];
        var target = list.find(function (a) { return a.id === id; });
        if (!target) return;
        if (list.length <= 1) { toast('At least one admin account must remain.', 'bad'); return; }
        if (sess.username && String(target.username || '').toLowerCase() === String(sess.username).toLowerCase()) {
          toast('You cannot remove the account you are signed in with.', 'bad');
          return;
        }
        if (!confirm('Remove admin account @' + target.username + '?')) return;
        d.adminAccounts = list.filter(function (a) { return a.id !== id; });
        S.save(d);
        toast('Removed @' + target.username + '.');
        render();
      });
    });

    $('#change-pw-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      var status = $('#cp-status');
      var cur = String(f.get('currentPassword') || '');
      var np = String(f.get('newPassword') || '');
      var np2 = String(f.get('confirmPassword') || '');
      var d = S.load();
      var list = d.adminAccounts || [];
      var idx = list.findIndex(function (a) { return String(a.username || '').toLowerCase() === String(sess.username || '').toLowerCase(); });
      if (idx === -1) {
        status.className = 'status bad';
        status.textContent = 'Current account not found.';
        return;
      }
      if (S.hashPassword(cur, list[idx].salt) !== list[idx].hash) {
        status.className = 'status bad';
        status.textContent = 'Current password is incorrect.';
        return;
      }
      if (np.length < 6) {
        status.className = 'status bad';
        status.textContent = 'New password must be at least 6 characters.';
        return;
      }
      if (np !== np2) {
        status.className = 'status bad';
        status.textContent = 'New passwords do not match.';
        return;
      }
      var newSalt = S.makeSalt();
      list[idx] = Object.assign({}, list[idx], { salt: newSalt, hash: S.hashPassword(np, newSalt) });
      d.adminAccounts = list;
      S.save(d);
      this.reset();
      status.className = 'status ok';
      status.textContent = 'Password updated successfully.';
      toast('Password updated!');
    });

    $('#add-admin-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(this);
      var status = $('#na-status');
      var name = String(f.get('displayName') || '').trim();
      var user = String(f.get('username') || '').trim();
      var role = String(f.get('role') || 'Admin');
      var pass = String(f.get('password') || '');
      if (!name) {
        status.className = 'status bad';
        status.textContent = 'Please enter a name.';
        return;
      }
      if (!USER_RE.test(user)) {
        status.className = 'status bad';
        status.textContent = 'Username must be 3-24 chars (letters, numbers, ., _, -).';
        return;
      }
      if (pass.length < 6) {
        status.className = 'status bad';
        status.textContent = 'Password must be at least 6 characters.';
        return;
      }
      var d = S.load();
      d.adminAccounts = Array.isArray(d.adminAccounts) ? d.adminAccounts : [];
      var exists = d.adminAccounts.some(function (a) { return String(a.username || '').toLowerCase() === user.toLowerCase(); });
      if (exists) {
        status.className = 'status bad';
        status.textContent = 'That username is already taken.';
        return;
      }
      var salt = S.makeSalt();
      d.adminAccounts.push({
        id: S.uid('adm'),
        displayName: name,
        username: user,
        role: role,
        salt: salt,
        hash: S.hashPassword(pass, salt),
        createdAt: new Date().toISOString()
      });
      S.save(d);
      toast('Created admin account @' + user + '!');
      render();
    });

    $('#sync-export-js').addEventListener('click', exportStoreDataJs);
    $$('[data-dl-json]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var k = btn.dataset.dlJson;
        S.exportJsonFile(k);
        toast('Downloaded ' + k + '.json!');
      });
    });
    $$('[data-imp-json]', root).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var kind = inp.dataset.impJson;
        var file = this.files[0];
        if (!file) return;
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var parsed = JSON.parse(reader.result);
            var d = S.load();
            if (kind === 'themes') {
              if (parsed && Array.isArray(parsed.themes)) {
                d.themes = parsed.themes;
                if (typeof parsed.activeThemeId === 'string') d.activeThemeId = parsed.activeThemeId;
                if (typeof parsed.autoThemeByDate === 'boolean') d.autoThemeByDate = parsed.autoThemeByDate;
              } else if (Array.isArray(parsed)) d.themes = parsed;
              else throw new Error('Invalid themes.json');
            } else if (kind === 'settings') {
              if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid settings.json');
              d.settings = parsed;
            } else if (kind === 'admins') {
              if (!Array.isArray(parsed)) throw new Error('Invalid admins.json');
              d.adminAccounts = parsed;
            } else {
              if (!Array.isArray(parsed)) throw new Error('Invalid ' + kind + '.json');
              d[kind] = parsed;
            }
            S.save(d);
            toast('Loaded ' + kind + '.json!' + (S.isServerConnected() ? ' Saved to disk.' : ' Start server or download to persist.'));
            render();
          } catch (err) {
            toast('Invalid ' + kind + '.json file.', 'bad');
          }
        };
        reader.readAsText(file);
      });
    });
    $('#sync-export-json').addEventListener('click', function () {
      S.downloadFile('iksy-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(S.load(), null, 2));
      toast('JSON backup downloaded!');
    });
    $('#sync-import-file').addEventListener('change', function () {
      var file = this.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(reader.result);
          S.save(S.mergeDefaults(parsed));
          toast('Backup restored successfully!');
          render();
        } catch (err) {
          toast('Invalid JSON backup file.', 'bad');
        }
      };
      reader.readAsText(file);
    });
    $('#sync-reset').addEventListener('click', function () {
      if (!confirm('Reset all local browser data back to the default starter data?')) return;
      S.reset();
      toast('Reset to default data.');
      render();
    });
  }

  /* Update topbar pill & refresh once data/*.json finishes loading */
  function updateJsonPill() {
    var pill = $('.sync-pill');
    var st = S.getJsonStatus ? S.getJsonStatus() : { connected: false, mode: 'offline' };
    var authWarn = $('#server-offline-auth');
    var globalBar = $('#global-offline-bar');
    if (authWarn) authWarn.hidden = st.connected || st.mode === 'checking';
    if (globalBar) globalBar.hidden = st.connected || st.mode === 'checking';
    if (!pill) return;
    if (st.connected) {
      pill.textContent = '● Live JSON Files (data/*.json)';
      pill.style.background = '#E1F1E6';
      pill.style.color = '#185B31';
      pill.style.borderColor = '#9EC9AC';
      pill.title = 'Themes, blogs, enquiries, services, work, testimonials, settings & admins save directly into data/*.json';
    } else if (st.mode === 'static') {
      pill.textContent = '● JSON Read-Only (Run Start-IKSY-Server.bat)';
      pill.style.background = '#F6EBD4';
      pill.style.color = '#8A5A17';
      pill.style.borderColor = '#E2C58A';
    } else {
      pill.textContent = '● Not Connected (Run Start-IKSY-Server.bat)';
      pill.style.background = '#FBE7E4';
      pill.style.color = '#9E281C';
      pill.style.borderColor = '#E4ACA5';
    }
  }
  addEventListener('iksy:json-loaded', function () {
    updateJsonPill();
    syncAuthUI();
  });
  addEventListener('iksy:json-saved', function (e) {
    if (e.detail) toast('Saved directly to ' + e.detail + ' ✓');
  });
  addEventListener('iksy:json-error', function (e) {
    toast('Could not write ' + (e.detail || 'JSON file') + '. Is Start-IKSY-Server.bat running?', 'bad');
  });

  updateJsonPill();
  syncAuthUI();
})();
