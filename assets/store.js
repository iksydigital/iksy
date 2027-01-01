/* IKSY Digital — Pure JSON File Store (ALL website data lives in data/*.json, NEVER localStorage) */
(function (w) {
  'use strict';

  var LEGACY_KEY = 'iksy_digital_store_v1';
  var ADMIN_SESSION_KEY = 'iksy_admin_session_v1';
  var CLIENT_SESSION_KEY = 'iksy_client_session_v1';

  /* Actively clear any old website data left in localStorage */
  try { localStorage.removeItem(LEGACY_KEY); } catch (e) {}

  var jsonMode = /^https?:$/i.test(location.protocol) ? 'checking' : 'offline';
  var jsonLoaded = false;
  var apiBase = '';
  var mem = null;
  var lastSaved = {};
  var loadPromise = null;
  var liveChannel = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      liveChannel = new BroadcastChannel('iksy_live_sync');
      liveChannel.onmessage = function (ev) {
        if (ev && ev.data && ev.data.type === 'data-updated') {
          if (ev.data.snapshot) {
            applyPayload(ev.data.snapshot);
            emit('iksy:store-updated', load());
          } else {
            loadPromise = null;
            loadJsonFiles();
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
      adminAccounts: Array.isArray(def.adminAccounts) ? def.adminAccounts : [],
      activeThemeId: typeof def.activeThemeId === 'string' ? def.activeThemeId : 'default',
      autoThemeByDate: !!def.autoThemeByDate,
      themes: Array.isArray(def.themes) ? def.themes : [],
      services: Array.isArray(def.services) ? def.services : [],
      projects: Array.isArray(def.projects) ? def.projects : [],
      settings: def.settings && typeof def.settings === 'object' ? def.settings : {},
      testimonials: Array.isArray(def.testimonials) ? def.testimonials : [],
      blogs: Array.isArray(def.blogs) ? def.blogs : [],
      clients: Array.isArray(def.clients) ? def.clients : [],
      enquiries: Array.isArray(def.enquiries) ? def.enquiries : []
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
      settings:     JSON.stringify(m.settings),
      admins:       JSON.stringify(m.adminAccounts),
      clients:      JSON.stringify(m.clients)
    };
  }

  function emit(name, detail) {
    try { w.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) {}
  }

  function postJson(path, payload) {
    return fetch(apiBase + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }

  function broadcastUpdate(m) {
    if (!liveChannel) return;
    try {
      liveChannel.postMessage({
        type: 'data-updated',
        snapshot: {
          themesData: themesPayload(m),
          blogs: m.blogs,
          enquiries: m.enquiries,
          services: m.services,
          projects: m.projects,
          testimonials: m.testimonials,
          settings: m.settings,
          adminAccounts: m.adminAccounts,
          clients: m.clients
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
    if (Array.isArray(res.adminAccounts)) m.adminAccounts = res.adminAccounts;
    if (Array.isArray(res.clients))       m.clients = res.clients;
    snapshotSaved(m);
  }

  function fetchJsonOpt(path) {
    return fetch(path, { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function tryServerBase(base) {
    return fetch(base + '/api/data', { cache: 'no-store' })
      .then(function (r) {
        if (!r.ok) throw new Error('No API');
        return r.json();
      })
      .then(function (res) {
        if (!res || !res.ok) throw new Error('Invalid API');
        apiBase = base;
        jsonMode = 'server';
        jsonLoaded = true;
        applyPayload(res);
        var full = load();
        emit('iksy:json-loaded', full);
        emit('iksy:store-updated', full);
        return getJsonStatus();
      });
  }

  function loadJsonFiles() {
    if (loadPromise) return loadPromise;
    initMem();
    var isHttp = /^https?:$/i.test(location.protocol);
    var firstTry = isHttp ? tryServerBase('') : tryServerBase('http://localhost:8080');
    loadPromise = firstTry
      .catch(function () {
        /* If opened via VS Code Live Server (e.g. :5500), also try Start-IKSY-Server.bat on :8080 */
        if (isHttp && location.port !== '8080') return tryServerBase('http://localhost:8080');
        throw new Error('No server');
      })
      .catch(function () {
        if (!isHttp) {
          jsonMode = 'offline';
          jsonLoaded = true;
          var offFull = load();
          emit('iksy:json-loaded', offFull);
          return getJsonStatus();
        }
        /* Fallback: read-only static data/*.json files when hosted without server.ps1 */
        return Promise.all([
          fetchJsonOpt('data/themes.json'),
          fetchJsonOpt('data/blogs.json'),
          fetchJsonOpt('data/enquiries.json'),
          fetchJsonOpt('data/services.json'),
          fetchJsonOpt('data/projects.json'),
          fetchJsonOpt('data/testimonials.json'),
          fetchJsonOpt('data/settings.json'),
          fetchJsonOpt('data/admins.json'),
          fetchJsonOpt('data/clients.json')
        ]).then(function (arr) {
          var gotAny = arr.some(function (x) { return x !== null; });
          jsonMode = gotAny ? 'static' : 'offline';
          jsonLoaded = true;
          if (gotAny) {
            applyPayload({
              themesData: arr[0],
              blogs: arr[1],
              enquiries: arr[2],
              services: arr[3],
              projects: arr[4],
              testimonials: arr[5],
              settings: arr[6],
              adminAccounts: arr[7],
              clients: arr[8]
            });
          }
          var full = load();
          emit('iksy:json-loaded', full);
          emit('iksy:store-updated', full);
          return getJsonStatus();
        });
      });
    return loadPromise;
  }

  function isServerConnected() { return jsonMode === 'server'; }
  function getJsonStatus() { return { mode: jsonMode, connected: jsonMode === 'server', loaded: jsonLoaded }; }

  function mergeDefaults(saved) {
    var def = clone(w.IKSY_DEFAULT_DATA || {});
    if (!saved || typeof saved !== 'object') return def;
    return {
      version: def.version || 7,
      adminAccounts: Array.isArray(saved.adminAccounts) ? saved.adminAccounts : [],
      activeThemeId: typeof saved.activeThemeId === 'string' ? saved.activeThemeId : (def.activeThemeId || 'default'),
      autoThemeByDate: typeof saved.autoThemeByDate === 'boolean' ? saved.autoThemeByDate : false,
      themes: Array.isArray(saved.themes) ? saved.themes : def.themes,
      services: Array.isArray(saved.services) ? saved.services : def.services,
      projects: Array.isArray(saved.projects) ? saved.projects : def.projects,
      settings: saved.settings && typeof saved.settings === 'object' ? Object.assign({}, def.settings, saved.settings) : def.settings,
      testimonials: Array.isArray(saved.testimonials) ? saved.testimonials : def.testimonials,
      blogs: Array.isArray(saved.blogs) ? saved.blogs : def.blogs,
      clients: Array.isArray(saved.clients) ? saved.clients : def.clients,
      enquiries: Array.isArray(saved.enquiries) ? saved.enquiries : def.enquiries
    };
  }

  function load() {
    return clone(initMem());
  }

  function syncSlice(key, endpoint, value) {
    var str = JSON.stringify(value);
    if (str === lastSaved[key]) return;
    lastSaved[key] = str;
    postJson(endpoint, value)
      .then(function () {
        emit('iksy:json-saved', 'data/' + key + '.json');
      })
      .catch(function () {
        lastSaved[key] = '';
        emit('iksy:json-error', 'data/' + key + '.json');
      });
  }

  function save(data) {
    try {
      var m = initMem();
      if (typeof data.activeThemeId === 'string') m.activeThemeId = data.activeThemeId;
      if (typeof data.autoThemeByDate === 'boolean') m.autoThemeByDate = data.autoThemeByDate;
      if (Array.isArray(data.themes))        m.themes = data.themes;
      if (Array.isArray(data.blogs))         m.blogs = data.blogs;
      if (Array.isArray(data.enquiries))     m.enquiries = data.enquiries;
      if (Array.isArray(data.services))      m.services = data.services;
      if (Array.isArray(data.projects))      m.projects = data.projects;
      if (Array.isArray(data.testimonials))  m.testimonials = data.testimonials;
      if (data.settings && typeof data.settings === 'object') m.settings = data.settings;
      if (Array.isArray(data.adminAccounts)) m.adminAccounts = data.adminAccounts;
      if (Array.isArray(data.clients))       m.clients = data.clients;

      if (jsonMode === 'server') {
        syncSlice('themes',       '/api/themes',       themesPayload(m));
        syncSlice('blogs',        '/api/blogs',        m.blogs);
        syncSlice('enquiries',    '/api/enquiries',    m.enquiries);
        syncSlice('services',     '/api/services',     m.services);
        syncSlice('projects',     '/api/projects',     m.projects);
        syncSlice('testimonials', '/api/testimonials', m.testimonials);
        syncSlice('settings',     '/api/settings',     m.settings);
        syncSlice('admins',       '/api/admins',       m.adminAccounts);
        syncSlice('clients',      '/api/clients',      m.clients);
      }

      /* NEVER writes to localStorage — all data stays in memory + data/*.json */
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

  function uploadMedia(file) {
    if (!file || jsonMode !== 'server') return Promise.reject(new Error('JSON server is not connected.'));
    return fetch(apiBase + '/api/upload', {
      method: 'POST',
      headers: { 'X-File-Name': file.name || 'upload.bin', 'Content-Type': file.type || 'application/octet-stream' },
      body: file
    }).then(function (r) {
      return r.json().then(function (j) {
        if (!r.ok || !j.ok || !j.url) throw new Error(j.error || 'Upload failed');
        return j.url;
      });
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
      settings:     ['settings.json',     m.settings || {}],
      admins:       ['admins.json',       m.adminAccounts || []],
      clients:      ['clients.json',      m.clients || []]
    };
    if (map[kind]) downloadFile(map[kind][0], JSON.stringify(map[kind][1], null, 2));
  }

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
    m.enquiries.unshift(rec);
    lastSaved.enquiries = JSON.stringify(m.enquiries);
    if (jsonMode === 'server') {
      postJson('/api/enquiry', rec)
        .then(function () { emit('iksy:json-saved', 'data/enquiries.json'); })
        .catch(function () { emit('iksy:json-error', 'data/enquiries.json'); });
    }
    emit('iksy:store-updated', load());
    return rec;
  }

  function getClientSession() {
    try { return sessionStorage.getItem(CLIENT_SESSION_KEY) || ''; } catch (e) { return ''; }
  }
  function setClientSession(clientId) {
    try { sessionStorage.setItem(CLIENT_SESSION_KEY, clientId); } catch (e) {}
  }
  function clearClientSession() {
    try { sessionStorage.removeItem(CLIENT_SESSION_KEY); } catch (e) {}
  }

  function makeSalt() {
    var out = '', chars = '0123456789abcdef';
    for (var i = 0; i < 16; i++) out += chars[Math.floor(Math.random() * 16)];
    return out;
  }

  /* Pure-JS salted password hash (works offline on file://, http://, and https://) */
  function hashPassword(password, salt) {
    var s = String(salt || '') + '::iksy::' + String(password || '');
    var h1 = 0xdeadbeef ^ s.length, h2 = 0x41c6ce57 ^ s.length;
    for (var round = 0; round < 200; round++) {
      var input = s + '#' + round;
      for (var i = 0; i < input.length; i++) {
        var ch = input.charCodeAt(i);
        h1 = Math.imul(h1 ^ ch, 2654435761);
        h2 = Math.imul(h2 ^ ch, 1597334677);
      }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    }
    var hex = function (n) { return (n >>> 0).toString(16).padStart(8, '0'); };
    return 'h1$' + hex(h1) + hex(h2);
  }

  function isAdminAuthed() {
    try {
      var raw = sessionStorage.getItem(ADMIN_SESSION_KEY);
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      return !!(parsed && parsed.username);
    } catch (e) {
      return false;
    }
  }

  function getAdminSession() {
    try {
      var raw = sessionStorage.getItem(ADMIN_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setAdminAuthed(userObj) {
    try {
      if (userObj && userObj.username) {
        sessionStorage.setItem(ADMIN_SESSION_KEY, JSON.stringify({
          id: userObj.id || '',
          username: userObj.username,
          displayName: userObj.displayName || userObj.username,
          role: userObj.role || 'Admin'
        }));
      } else {
        sessionStorage.removeItem(ADMIN_SESSION_KEY);
      }
    } catch (e) {}
  }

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

  function fetchNotes() {
    var target = jsonMode === 'server' ? (apiBase + '/api/notes') : 'notes.txt';
    if (!/^https?:$/i.test(location.protocol) && jsonMode !== 'server') {
      return Promise.reject(new Error('Server not running'));
    }
    return fetch(target, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    });
  }

  function saveNotes(text) {
    if (jsonMode !== 'server') return Promise.reject(new Error('Server not running'));
    return fetch(apiBase + '/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
      body: String(text || '')
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      emit('iksy:json-saved', 'notes.txt');
      return r.json();
    });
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
    setAdminAuthed: setAdminAuthed,
    makeSalt: makeSalt,
    hashPassword: hashPassword,
    downloadFile: downloadFile,
    mergeDefaults: mergeDefaults,
    loadJsonFiles: loadJsonFiles,
    isServerConnected: isServerConnected,
    getJsonStatus: getJsonStatus,
    uploadMedia: uploadMedia,
    exportJsonFile: exportJsonFile,
    fetchNotes: fetchNotes,
    saveNotes: saveNotes
  };

  /* Load ALL website data directly from data/*.json */
  loadJsonFiles();
})(window);
