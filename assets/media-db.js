/* IKSY Digital — Local Media Storage (IndexedDB) for Theme Images & Videos */
(function (w) {
  'use strict';

  var DB_NAME = 'iksy_media_db_v1';
  var STORE_NAME = 'files';
  var dbPromise = null;
  var urlCache = Object.create(null);

  function isIdb(ref) {
    return typeof ref === 'string' && ref.indexOf('idb:') === 0;
  }

  function fmtSize(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!w.indexedDB) {
        reject(new Error('IndexedDB is not supported in this browser.'));
        return;
      }
      var req = w.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = function (e) { resolve(e.target.result); };
      req.onerror = function (e) { reject(e.target.error || new Error('Failed to open media database.')); };
    });
    return dbPromise;
  }

  function saveFile(prefix, file) {
    if (!file) return Promise.resolve('');
    var key = (prefix || 'media') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);
    var ref = 'idb:' + key;
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put({
          blob: file,
          name: file.name || 'media',
          type: file.type || '',
          size: file.size || 0,
          savedAt: new Date().toISOString()
        }, key);
        tx.oncomplete = function () {
          try { urlCache[ref] = URL.createObjectURL(file); } catch (err) {}
          resolve(ref);
        };
        tx.onerror = function () { reject(tx.error || new Error('Failed to save file.')); };
      });
    });
  }

  function getMeta(ref) {
    if (!isIdb(ref)) return Promise.resolve(null);
    var key = ref.slice(4);
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction(STORE_NAME, 'readonly');
        var req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error); };
      });
    }).catch(function () { return null; });
  }

  function resolveUrl(ref) {
    if (!ref) return Promise.resolve('');
    if (!isIdb(ref)) return Promise.resolve(ref);
    if (urlCache[ref]) return Promise.resolve(urlCache[ref]);
    return getMeta(ref).then(function (rec) {
      if (!rec || !rec.blob) return '';
      var objUrl = URL.createObjectURL(rec.blob);
      urlCache[ref] = objUrl;
      return objUrl;
    });
  }

  function remove(ref) {
    if (!isIdb(ref)) return Promise.resolve(false);
    var key = ref.slice(4);
    if (urlCache[ref]) {
      try { URL.revokeObjectURL(urlCache[ref]); } catch (err) {}
      delete urlCache[ref];
    }
    return openDb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      });
    }).catch(function () { return false; });
  }

  w.IKSY_MEDIA = {
    isIdb: isIdb,
    fmtSize: fmtSize,
    saveFile: saveFile,
    getMeta: getMeta,
    resolveUrl: resolveUrl,
    remove: remove
  };
})(window);
