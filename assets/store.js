/* IKSY Digital — Supabase Live Store (Database + Auth + Storage, zero localStorage site data) */
(function (w) {
  'use strict';

  var LEGACY_KEY = 'iksy_digital_store_v1';
  var ADMIN_SESSION_KEY = 'iksy_admin_session_v1';
  var CLIENT_SESSION_KEY = 'iksy_client_session_v1';

  /* Actively wipe any legacy website data left in localStorage */
  try { localStorage.removeItem(LEGACY_KEY); } catch (e) {}

  var cfg = w.IKSY_SUPABASE_CONFIG || {};
  var sb = null;
  if (w.supabase && typeof w.supabase.createClient === 'function' && cfg.url && cfg.publishableKey) {
    sb = w.supabase.createClient(cfg.url, cfg.publishableKey);
  }
  var MEDIA_BUCKET = cfg.mediaBucket || 'iksy-media';

  var jsonMode = sb ? 'checking' : 'offline';
  var jsonLoaded = false;
  var mem = null;
  var lastSaved = {};
  var loadPromise = null;
  var adminUser = null; /* { id, email, username, displayName, role } */
  var adminRoleChecked = false;
  var recoveryMode = false;
  var liveChannel = null;

  if (sb && sb.auth && typeof sb.auth.onAuthStateChange === 'function') {
    sb.auth.onAuthStateChange(function (event, session) {
      if (event === 'PASSWORD_RECOVERY') {
        recoveryMode = true;
        emit('iksy:password-recovery', true);
        return;
      }
      if (event === 'SIGNED_OUT') {
        var hadAdmin = !!adminUser;
        adminUser = null;
        recoveryMode = false;
        initMem().enquiries = [];
        lastSaved.enquiries = '[]';
        if (hadAdmin) emit('iksy:auth-changed', null);
        return;
      }
      if (event === 'SIGNED_IN' && session && session.user && !adminUser && adminRoleChecked && !recoveryMode) {
        checkAdminMembership(session.user).then(function (adm) {
          if (adm) {
            adminUser = adm;
            fetchAllFromSupabase().then(function () {
              emit('iksy:auth-changed', clone(adm));
              emit('iksy:json-loaded', load());
            });
          }
        });
      }
    });
  }

  try {
    if (typeof BroadcastChannel !== 'undefined') {
      liveChannel = new BroadcastChannel('iksy_live_sync');
      liveChannel.onmessage = function (ev) {
        if (ev && ev.data && ev.data.type === 'data-updated') {
          if (ev.data.snapshot) {
            applyPayload(ev.data.snapshot);
            emit('iksy:store-updated', load());
          } else {
            refreshRemote();
          }
        }
      };
    }
  } catch (e) {}

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function themesPayload(src) {
    return {
      activeThemeId: typeof src.activeThemeId === 'string' ? src.activeThemeId : 'default',
      autoThemeByDate: !!src.autoThemeByDate,
      themes: Array.isArray(src.themes) ? src.themes : []
    };
  }

  function initMem() {
    if (mem) return mem;
    var def = clone(w.IKSY_DEFAULT_DATA || {});
    mem = {
      version: def.version || 7,
      adminAccounts: [],
      activeThemeId: typeof def.activeThemeId === 'string' ? def.activeThemeId : 'default',
      autoThemeByDate: !!def.autoThemeByDate,
      themes: Array.isArray(def.themes) ? def.themes : [],
      services: Array.isArray(def.services) ? def.services : [],
      projects: Array.isArray(def.projects) ? def.projects : [],
      settings: def.settings && typeof def.settings === 'object' ? def.settings : {},
      testimonials: Array.isArray(def.testimonials) ? def.testimonials : [],
      blogs: Array.isArray(def.blogs) ? def.blogs : [],
      clients: [],
      enquiries: []
    };
    return mem;
  }

  function snapshotSaved(m) {
    lastSaved = {
      themes:       JSON.stringify(themesPayload(m)),
      blogs:        JSON.stringify(m.blogs),
      enquiries:    JSON.stringify(m.enquiries),
      services:     JSON.stringify(m.services),
      projects:     JSON.stringify(m.projects),
      testimonials: JSON.stringify(m.testimonials),
      settings:     JSON.stringify(m.settings)
    };
  }

  function emit(name, detail) {
    try { w.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {}
  }

  function broadcastUpdate(m) {
    if (!liveChannel) return;
    try {
      liveChannel.postMessage({
        type: 'data-updated',
        snapshot: {
          themesData: themesPayload(m),
          blogs: m.blogs,
          services: m.services,
          projects: m.projects,
          testimonials: m.testimonials,
          settings: m.settings
        }
      });
    } catch (e) {}
  }

  function applyPayload(res) {
    var m = initMem();
    if (res.themesData && typeof res.themesData === 'object') {
      if (typeof res.themesData.activeThemeId === 'string') m.activeThemeId = res.themesData.activeThemeId;
      if (typeof res.themesData.autoThemeByDate === 'boolean') m.autoThemeByDate = res.themesData.autoThemeByDate;
      if (Array.isArray(res.themesData.themes)) m.themes = res.themesData.themes;
    }
    if (Array.isArray(res.blogs))         m.blogs = res.blogs;
    if (Array.isArray(res.enquiries))     m.enquiries = res.enquiries;
    if (Array.isArray(res.services))      m.services = res.services;
    if (Array.isArray(res.projects))      m.projects = res.projects;
    if (Array.isArray(res.testimonials))  m.testimonials = res.testimonials;
    if (res.settings && typeof res.settings === 'object') m.settings = res.settings;
    snapshotSaved(m);
  }

  var USERNAME_DOMAIN = 'admin.iksydigital.com';
  var USERNAME_RE = /^[a-z0-9._-]{3,24}$/i;

  function resolveAuthEmail(identifier) {
    var v = String(identifier || '').trim().toLowerCase();
    if (!v) return '';
    if (v.indexOf('@') !== -1) return v;
    if (!USERNAME_RE.test(v)) return '';
    return v + '@' + USERNAME_DOMAIN;
  }

  function checkAdminMembership(user) {
    if (!sb || !user || !user.id) return Promise.resolve(null);
    return sb
      .from('admin_users')
      .select('user_id, email, username, display_name, role')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(function (res) {
        if (res.error || !res.data) return null;
        var em = res.data.email || user.email || '';
        return {
          id: res.data.user_id,
          email: em,
          username: res.data.username || (em.split('@')[0] || 'admin'),
          displayName: res.data.display_name || res.data.username || em || 'Admin',
          role: res.data.role || 'admin'
        };
      })
      .catch(function () { return null; });
  }

  function fetchAllFromSupabase() {
    var tasks = [
      sb.from('site_docs').select('key, data').in('key', ['themes', 'settings']),
      sb.from('services').select('id, sort_order, data').order('sort_order', { ascending: true }),
      sb.from('projects').select('id, sort_order, data').order('sort_order', { ascending: true }),
      sb.from('testimonials').select('id, sort_order, data').order('sort_order', { ascending: true }),
      sb.from('blogs').select('id, data'),
      adminUser ? sb.from('enquiries').select('id, data, created_at').order('created_at', { ascending: false }) : Promise.resolve({ data: null, error: null })
    ];
    return Promise.all(tasks).then(function (results) {
      var docs = results[0].data || [];
      var themesDoc = docs.find(function (r) { return r.key === 'themes'; });
      var settingsDoc = docs.find(function (r) { return r.key === 'settings'; });

      var payload = {
        themesData: themesDoc ? themesDoc.data : null,
        settings: settingsDoc ? settingsDoc.data : null,
        services: results[1].data ? results[1].data.map(function (r) { return r.data; }) : null,
        projects: results[2].data ? results[2].data.map(function (r) { return r.data; }) : null,
        testimonials: results[3].data ? results[3].data.map(function (r) { return r.data; }) : null,
        blogs: results[4].data ? results[4].data.map(function (r) { return r.data; }) : null
      };
      if (adminUser && results[5].data) {
        payload.enquiries = results[5].data.map(function (r) { return r.data; });
      }
      applyPayload(payload);
      return load();
    });
  }

  function loadRemoteData() {
    if (loadPromise) return loadPromise;
    initMem();
    if (!sb) {
      jsonMode = 'offline';
      jsonLoaded = true;
      adminRoleChecked = true;
      loadPromise = Promise.resolve(getJsonStatus());
      emit('iksy:json-loaded', load());
      return loadPromise;
    }

    loadPromise = sb.auth.getUser()
      .then(function (userRes) {
        /* Verify JWT live with Supabase Auth (never trust cached session alone) */
        var user = userRes && userRes.data && !userRes.error ? userRes.data.user : null;
        return checkAdminMembership(user).then(function (adm) {
          adminUser = adm;
          adminRoleChecked = true;
          return fetchAllFromSupabase();
        });
      })
      .then(function (full) {
        jsonMode = 'supabase';
        jsonLoaded = true;
        emit('iksy:json-loaded', full);
        emit('iksy:store-updated', full);
        return getJsonStatus();
      })
      .catch(function (err) {
        jsonMode = 'offline';
        jsonLoaded = true;
        adminRoleChecked = true;
        emit('iksy:json-error', (err && err.message) || 'Supabase connection failed');
        var full = load();
        emit('iksy:json-loaded', full);
        return getJsonStatus();
      });
    return loadPromise;
  }

  function refreshRemote() {
    loadPromise = null;
    return loadRemoteData();
  }

  function isServerConnected() { return jsonMode === 'supabase'; }
  function getJsonStatus() { return { mode: jsonMode, connected: jsonMode === 'supabase', loaded: jsonLoaded, authChecked: adminRoleChecked }; }

  function mergeDefaults(saved) {
    var def = clone(w.IKSY_DEFAULT_DATA || {});
    if (!saved || typeof saved !== 'object') return def;
    return {
      version: def.version || 7,
      adminAccounts: [],
      activeThemeId: typeof saved.activeThemeId === 'string' ? saved.activeThemeId : (def.activeThemeId || 'default'),
      autoThemeByDate: typeof saved.autoThemeByDate === 'boolean' ? saved.autoThemeByDate : false,
      themes: Array.isArray(saved.themes) ? saved.themes : def.themes,
      services: Array.isArray(saved.services) ? saved.services : def.services,
      projects: Array.isArray(saved.projects) ? saved.projects : def.projects,
      settings: saved.settings && typeof saved.settings === 'object' ? Object.assign({}, def.settings, saved.settings) : def.settings,
      testimonials: Array.isArray(saved.testimonials) ? saved.testimonials : def.testimonials,
      blogs: Array.isArray(saved.blogs) ? saved.blogs : def.blogs,
      clients: [],
      enquiries: Array.isArray(saved.enquiries) ? saved.enquiries : []
    };
  }

  function load() {
    return clone(initMem());
  }

  function syncDoc(key, value) {
    var str = JSON.stringify(value);
    if (str === lastSaved[key]) return;
    var prev = lastSaved[key];
    lastSaved[key] = str;
    sb.from('site_docs')
      .upsert({ key: key, data: value, updated_at: new Date().toISOString() }, { onConflict: 'key' })
      .then(function (res) {
        if (res.error) {
          lastSaved[key] = prev;
          emit('iksy:json-error', key + ': ' + res.error.message);
        } else {
          emit('iksy:json-saved', 'Supabase (' + key + ')');
        }
      });
  }

  function syncCollection(table, items, hasOrder) {
    var str = JSON.stringify(items);
    if (str === lastSaved[table]) return;
    var prev = lastSaved[table];
    lastSaved[table] = str;

    var oldIds = [];
    try { oldIds = (JSON.parse(prev || '[]') || []).map(function (x) { return x.id; }).filter(Boolean); } catch (e) {}
    var newIds = items.map(function (x) { return x.id; }).filter(Boolean);
    var removedIds = oldIds.filter(function (id) { return newIds.indexOf(id) === -1; });

    var rows = items.map(function (item, idx) {
      var row = { id: item.id, data: item };
      if (hasOrder) row.sort_order = Number(item.order) || (idx + 1);
      if (table === 'enquiries') row.created_at = item.createdAt || new Date().toISOString();
      else row.updated_at = new Date().toISOString();
      return row;
    });

    var upsertP = rows.length
      ? sb.from(table).upsert(rows, { onConflict: 'id' })
      : Promise.resolve({ error: null });

    upsertP.then(function (res) {
      if (res.error) throw res.error;
      if (removedIds.length) {
        return sb.from(table).delete().in('id', removedIds);
      }
      return { error: null };
    }).then(function (delRes) {
      if (delRes && delRes.error) throw delRes.error;
      emit('iksy:json-saved', 'Supabase (' + table + ')');
    }).catch(function (err) {
      lastSaved[table] = prev;
      emit('iksy:json-error', table + ': ' + ((err && err.message) || 'Save failed'));
    });
  }

  function save(data) {
    try {
      var m = initMem();
      if (typeof data.activeThemeId === 'string') m.activeThemeId = data.activeThemeId;
      if (typeof data.autoThemeByDate === 'boolean') m.autoThemeByDate = data.autoThemeByDate;
      if (Array.isArray(data.themes))       m.themes = data.themes;
      if (Array.isArray(data.blogs))        m.blogs = data.blogs;
      if (Array.isArray(data.enquiries))    m.enquiries = data.enquiries;
      if (Array.isArray(data.services))     m.services = data.services;
      if (Array.isArray(data.projects))     m.projects = data.projects;
      if (Array.isArray(data.testimonials)) m.testimonials = data.testimonials;
      if (data.settings && typeof data.settings === 'object') m.settings = data.settings;

      if (sb && adminUser) {
        syncDoc('themes', themesPayload(m));
        syncDoc('settings', m.settings);
        syncCollection('services', m.services, true);
        syncCollection('projects', m.projects, true);
        syncCollection('testimonials', m.testimonials, true);
        syncCollection('blogs', m.blogs, false);
        syncCollection('enquiries', m.enquiries, false);
      } else if (sb && !adminUser) {
        emit('iksy:json-error', 'Please sign in as an admin to save changes to Supabase.');
      }

      broadcastUpdate(m);
      emit('iksy:store-updated', load());
      return true;
    } catch (e) {
      return false;
    }
  }

  function reset() {
    var initial = clone(w.IKSY_DEFAULT_DATA);
    save(initial);
    return load();
  }

  function addEnquiry(entry) {
    var m = initMem();
    var rec = Object.assign({
      id: uid('e'),
      source: 'website',
      name: '',
      phone: '',
      email: '',
      businessName: '',
      website: '',
      social: '',
      goal: '',
      service: '',
      message: '',
      status: 'new',
      notes: '',
      createdAt: new Date().toISOString()
    }, entry);

    if (adminUser) {
      m.enquiries.unshift(rec);
      lastSaved.enquiries = JSON.stringify(m.enquiries);
    }

    if (sb) {
      sb.from('enquiries')
        .insert({ id: rec.id, data: rec, created_at: rec.createdAt })
        .then(function (res) {
          if (res.error) emit('iksy:json-error', 'Enquiry could not be saved: ' + res.error.message);
          else emit('iksy:json-saved', 'Supabase (enquiries)');
        });
    }
    emit('iksy:store-updated', load());
    return rec;
  }

  function uploadMedia(file) {
    if (!sb || !file) return Promise.reject(new Error('Supabase Storage is not available.'));
    var rawName = file.name || 'media';
    var dotIdx = rawName.lastIndexOf('.');
    var base = (dotIdx > 0 ? rawName.slice(0, dotIdx) : rawName).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'media';
    var ext = dotIdx > 0 ? rawName.slice(dotIdx).toLowerCase().replace(/[^.a-z0-9]/g, '') : '';
    var path = 'themes/' + base + '-' + Date.now() + ext;

    return sb.storage.from(MEDIA_BUCKET).upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined
    }).then(function (res) {
      if (res.error) throw res.error;
      var pub = sb.storage.from(MEDIA_BUCKET).getPublicUrl(path);
      if (!pub || !pub.data || !pub.data.publicUrl) throw new Error('Could not get public media URL.');
      return pub.data.publicUrl;
    });
  }

  function exportJsonFile(kind) {
    var m = initMem();
    var map = {
      themes:       ['themes.json',       themesPayload(m)],
      blogs:        ['blogs.json',        m.blogs || []],
      enquiries:    ['enquiries.json',    m.enquiries || []],
      services:     ['services.json',     m.services || []],
      projects:     ['projects.json',     m.projects || []],
      testimonials: ['testimonials.json', m.testimonials || []],
      settings:     ['settings.json',     m.settings || {}]
    };
    if (map[kind]) downloadFile(map[kind][0], JSON.stringify(map[kind][1], null, 2));
  }

  function formatEnquiriesAsText(list) {
    var out = [
      'IKSY Digital - Contact Us Enquiries Log (notes.txt)',
      '============================================================',
      ''
    ];
    (list || []).forEach(function (e) {
      out.push('Date     : ' + fmtDate(e.createdAt));
      out.push('Name     : ' + (e.name || ''));
      out.push('Phone    : ' + (e.phone || ''));
      out.push('Email    : ' + (e.email || ''));
      if (e.businessName) out.push('Business : ' + e.businessName);
      if (e.website)      out.push('Website  : ' + e.website);
      if (e.social)       out.push('Social   : ' + e.social);
      if (e.goal)         out.push('Goal     : ' + e.goal);
      if (e.service)      out.push('Service  : ' + e.service);
      if (e.status)       out.push('Status   : ' + e.status);
      if (e.message)      out.push('Message  : ' + e.message);
      if (e.notes)        out.push('Notes    : ' + e.notes);
      out.push('------------------------------------------------------------');
      out.push('');
    });
    return out.join('\r\n');
  }

  function fetchNotes() {
    if (!sb) return Promise.reject(new Error('Supabase not connected'));
    if (!adminUser) return Promise.resolve('Sign in as admin to view enquiries.');
    return sb.from('enquiries')
      .select('id, data, created_at')
      .order('created_at', { ascending: false })
      .then(function (res) {
        if (res.error) throw res.error;
        var list = (res.data || []).map(function (r) { return r.data; });
        var m = initMem();
        m.enquiries = list;
        lastSaved.enquiries = JSON.stringify(list);
        return formatEnquiriesAsText(list);
      });
  }

  function saveNotes() {
    return Promise.reject(new Error('Enquiries are stored securely in Supabase. Update status/notes from each enquiry row above.'));
  }

  /* Supabase Auth helpers */
  function isAdminAuthed() {
    return !!adminUser;
  }

  function getAdminSession() {
    return adminUser ? clone(adminUser) : null;
  }

  function signInAdmin(usernameOrEmail, password) {
    if (!sb) return Promise.reject(new Error('Supabase client is not loaded.'));
    var authEmail = resolveAuthEmail(usernameOrEmail);
    if (!authEmail) {
      return Promise.reject(new Error('Enter a valid username (3-24 chars: letters, numbers, dot, underscore, hyphen).'));
    }
    return sb.auth.signInWithPassword({ email: authEmail, password: password })
      .then(function (res) {
        if (res.error) throw new Error('Invalid username or password.');
        var user = res.data && res.data.user;
        return checkAdminMembership(user).then(function (adm) {
          if (!adm) {
            return sb.auth.signOut().then(function () {
              throw new Error('This account is not authorized in public.admin_users. Ask the owner to add user ID: ' + (user ? user.id : 'unknown'));
            });
          }
          adminUser = adm;
          adminRoleChecked = true;
          return fetchAllFromSupabase().then(function () {
            emit('iksy:json-loaded', load());
            return clone(adm);
          });
        });
      });
  }

  function signOutAdmin() {
    adminUser = null;
    initMem().enquiries = [];
    lastSaved.enquiries = '[]';
    try { sessionStorage.removeItem(ADMIN_SESSION_KEY); } catch (e) {}
    if (!sb) return Promise.resolve();
    return sb.auth.signOut();
  }

  function changeAdminPassword(newPassword) {
    if (!sb) return Promise.reject(new Error('Supabase not connected.'));
    return sb.auth.updateUser({ password: newPassword }).then(function (res) {
      if (res.error) throw res.error;
      recoveryMode = false;
      return true;
    });
  }

  function resetPasswordForEmail(email) {
    if (!sb) return Promise.reject(new Error('Supabase not connected.'));
    var opts = {};
    if (/^https?:$/i.test(location.protocol)) {
      opts.redirectTo = location.origin + location.pathname;
    }
    return sb.auth.resetPasswordForEmail(email, opts).then(function (res) {
      if (res.error) throw res.error;
      return true;
    });
  }

  function isRecoveryMode() { return recoveryMode; }
  function clearRecoveryMode() { recoveryMode = false; }

  function uid(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
  }

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    var v = String(url || '').trim();
    if (!v) return '';
    if (/^idb:[\w-]+$/i.test(v)) return v;
    if (/^(https?:\/\/|mailto:|tel:|data:image\/|data:video\/|blob:)/i.test(v)) return v;
    if (/^[\w./-]+\.(png|jpe?g|webp|gif|svg|mp4|webm|ogg|mov|pdf|html)(\?.*)?$/i.test(v)) return v;
    return '';
  }

  function initials(name) {
    var parts = String(name || 'IK').trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'IK';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function fmtDate(d) {
    if (!d) return '—';
    var parsed = new Date(d.length === 10 ? d + 'T00:00:00' : d);
    if (isNaN(parsed.getTime())) return String(d);
    return parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function fmtMoney(amount) {
    var n = Number(amount || 0);
    return '₹' + n.toLocaleString('en-IN');
  }

  function slugify(str) {
    return String(str || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 80);
  }

  function renderArticle(md) {
    var raw = String(md || '');
    var lines = raw.replace(/\r\n/g, '\n').split('\n');
    var html = [];
    var inList = false;

    function inline(s) {
      var e = esc(s);
      e = e.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      e = e.replace(/\*([^*]+)\*/g, '<em>$1</em>');
      e = e.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      return e;
    }

    function closeList() {
      if (inList) {
        html.push('</ul>');
        inList = false;
      }
    }

    lines.forEach(function (line) {
      var t = line.trim();
      if (!t) {
        closeList();
        return;
      }
      if (/^###\s+/.test(t)) {
        closeList();
        html.push('<h4>' + inline(t.replace(/^###\s+/, '')) + '</h4>');
      } else if (/^##\s+/.test(t)) {
        closeList();
        html.push('<h3>' + inline(t.replace(/^##\s+/, '')) + '</h3>');
      } else if (/^[-*]\s+/.test(t)) {
        if (!inList) {
          html.push('<ul>');
          inList = true;
        }
        html.push('<li>' + inline(t.replace(/^[-*]\s+/, '')) + '</li>');
      } else {
        closeList();
        html.push('<p>' + inline(t) + '</p>');
      }
    });
    closeList();
    return html.join('\n');
  }

  function getClientSession() {
    try { return sessionStorage.getItem(CLIENT_SESSION_KEY) || ''; } catch (e) { return ''; }
  }
  function setClientSession(id) {
    try { sessionStorage.setItem(CLIENT_SESSION_KEY, id); } catch (e) {}
  }
  function clearClientSession() {
    try { sessionStorage.removeItem(CLIENT_SESSION_KEY); } catch (e) {}
  }

  function makeSalt() {
    var out = '', chars = '0123456789abcdef';
    for (var i = 0; i < 16; i++) out += chars[Math.floor(Math.random() * 16)];
    return out;
  }
  function hashPassword(password, salt) { return String(salt || '') + ':' + String(password || ''); }

  function downloadFile(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'application/json;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  w.IKSY_STORE = {
    KEY: LEGACY_KEY,
    load: load,
    save: save,
    reset: reset,
    uid: uid,
    esc: esc,
    safeUrl: safeUrl,
    initials: initials,
    fmtDate: fmtDate,
    fmtMoney: fmtMoney,
    slugify: slugify,
    renderArticle: renderArticle,
    addEnquiry: addEnquiry,
    getClientSession: getClientSession,
    setClientSession: setClientSession,
    clearClientSession: clearClientSession,
    isAdminAuthed: isAdminAuthed,
    getAdminSession: getAdminSession,
    setAdminAuthed: function () {},
    signInAdmin: signInAdmin,
    signOutAdmin: signOutAdmin,
    changeAdminPassword: changeAdminPassword,
    resetPasswordForEmail: resetPasswordForEmail,
    isRecoveryMode: isRecoveryMode,
    clearRecoveryMode: clearRecoveryMode,
    makeSalt: makeSalt,
    hashPassword: hashPassword,
    downloadFile: downloadFile,
    mergeDefaults: mergeDefaults,
    loadJsonFiles: loadRemoteData,
    refreshRemote: refreshRemote,
    isServerConnected: isServerConnected,
    getJsonStatus: getJsonStatus,
    uploadMedia: uploadMedia,
    exportJsonFile: exportJsonFile,
    fetchNotes: fetchNotes,
    saveNotes: saveNotes
  };

  /* Load live site data directly from Supabase */
  loadRemoteData();
})(window);
