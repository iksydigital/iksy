/* IKSY Digital — Shared localStorage store & helpers (works on file:// and http://) */
(function (w) {
  'use strict';

  var KEY = 'iksy_digital_store_v1';
  var ADMIN_SESSION_KEY = 'iksy_admin_session_v1';
  var CLIENT_SESSION_KEY = 'iksy_client_session_v1';

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function mergeDefaults(saved) {
    var def = clone(w.IKSY_DEFAULT_DATA || {});
    if (!saved || typeof saved !== 'object') return def;
    var settings = Object.assign({}, def.settings, saved.settings || {});
    if ((Number(saved.version) || 1) < 2) {
      settings.whatsapp = def.settings.whatsapp;
      settings.whatsappDisplay = def.settings.whatsappDisplay;
      settings.instagram = def.settings.instagram;
    }
    if ((Number(saved.version) || 1) < 6 && (!settings.email || settings.email === 'sapnavishwakarma022@gmail.com')) {
      settings.email = def.settings.email;
    }
    if ((Number(saved.version) || 1) < 7) {
      if (!settings.phone || String(settings.phone).indexOf('98200') !== -1) {
        settings.phone = def.settings.phone;
        settings.phoneRaw = def.settings.phoneRaw;
      }
      if (!settings.city || /^Jaipur,\s*Rajasthan/i.test(String(settings.city).trim())) {
        settings.city = def.settings.city;
      }
    }
    var out = {
      version: def.version || 7,
      adminAccounts: Array.isArray(saved.adminAccounts) ? saved.adminAccounts : [],
      activeThemeId: typeof saved.activeThemeId === 'string' ? saved.activeThemeId : (def.activeThemeId || 'default'),
      autoThemeByDate: typeof saved.autoThemeByDate === 'boolean' ? saved.autoThemeByDate : false,
      themes: Array.isArray(saved.themes) && saved.themes.length ? saved.themes : def.themes,
      services: Array.isArray(saved.services) && saved.services.length ? saved.services : def.services,
      projects: Array.isArray(saved.projects) && saved.projects.length ? saved.projects : def.projects,
      settings: settings,
      testimonials: Array.isArray(saved.testimonials) ? saved.testimonials : def.testimonials,
      blogs: Array.isArray(saved.blogs) ? saved.blogs : def.blogs,
      clients: Array.isArray(saved.clients) ? saved.clients : def.clients,
      enquiries: Array.isArray(saved.enquiries) ? saved.enquiries : def.enquiries
    };
    return out;
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) {
        var initial = clone(w.IKSY_DEFAULT_DATA);
        localStorage.setItem(KEY, JSON.stringify(initial));
        return initial;
      }
      return mergeDefaults(JSON.parse(raw));
    } catch (e) {
      return clone(w.IKSY_DEFAULT_DATA);
    }
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
      w.dispatchEvent(new CustomEvent('iksy:store-updated', { detail: data }));
      return true;
    } catch (e) {
      return false;
    }
  }

  function reset() {
    var initial = clone(w.IKSY_DEFAULT_DATA);
    save(initial);
    return initial;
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
    if (/^(https?:\/\/|mailto:|tel:|data:image\/)/i.test(v)) return v;
    if (/^[\w./-]+\.(png|jpe?g|webp|gif|svg|pdf|html)(\?.*)?$/i.test(v)) return v;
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
    var data = load();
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
    data.enquiries.unshift(rec);
    save(data);
    return rec;
  }

  function getClientSession() {
    try {
      return localStorage.getItem(CLIENT_SESSION_KEY) || sessionStorage.getItem(CLIENT_SESSION_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function setClientSession(clientId, remember) {
    try {
      clearClientSession();
      if (remember) localStorage.setItem(CLIENT_SESSION_KEY, clientId);
      else sessionStorage.setItem(CLIENT_SESSION_KEY, clientId);
    } catch (e) {}
  }

  function clearClientSession() {
    try {
      localStorage.removeItem(CLIENT_SESSION_KEY);
      sessionStorage.removeItem(CLIENT_SESSION_KEY);
    } catch (e) {}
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

  w.IKSY_STORE = {
    KEY: KEY,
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
    mergeDefaults: mergeDefaults
  };
})(window);
