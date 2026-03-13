/**
 * OBIUX Storage Module
 * Handles all persistence via LocalStorage + IndexedDB for binary data
 */

const ObiuxStorage = (() => {
  const PREFIX = 'obiux_';
  const DB_NAME = 'ObiuxDB';
  const DB_VERSION = 1;
  let db = null;

  /* ─── LocalStorage helpers ─────────────────────────── */
  const set = (key, value) => {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch(e) {}
  };

  const get = (key, fallback = null) => {
    try {
      const v = localStorage.getItem(PREFIX + key);
      return v !== null ? JSON.parse(v) : fallback;
    } catch(e) { return fallback; }
  };

  const remove = (key) => {
    try { localStorage.removeItem(PREFIX + key); } catch(e) {}
  };

  /* ─── IndexedDB for track blobs ────────────────────── */
  const initDB = () => new Promise((resolve, reject) => {
    if (db) { resolve(db); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains('tracks')) {
        database.createObjectStore('tracks', { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains('artwork')) {
        database.createObjectStore('artwork', { keyPath: 'id' });
      }
    };
    req.onsuccess = (e) => { db = e.target.result; resolve(db); };
    req.onerror = () => reject(req.error);
  });

  const saveTrackBlob = async (id, blob) => {
    try {
      const database = await initDB();
      return new Promise((resolve) => {
        const tx = database.transaction('tracks', 'readwrite');
        tx.objectStore('tracks').put({ id, blob });
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
    } catch(e) {}
  };

  const getTrackBlob = async (id) => {
    try {
      const database = await initDB();
      return new Promise((resolve) => {
        const tx = database.transaction('tracks', 'readonly');
        const req = tx.objectStore('tracks').get(id);
        req.onsuccess = () => resolve(req.result?.blob || null);
        req.onerror = () => resolve(null);
      });
    } catch(e) { return null; }
  };

  const saveArtwork = async (id, dataUrl) => {
    try {
      const database = await initDB();
      return new Promise((resolve) => {
        const tx = database.transaction('artwork', 'readwrite');
        tx.objectStore('artwork').put({ id, dataUrl });
        tx.oncomplete = resolve;
        tx.onerror = resolve;
      });
    } catch(e) {}
  };

  const getArtwork = async (id) => {
    try {
      const database = await initDB();
      return new Promise((resolve) => {
        const tx = database.transaction('artwork', 'readonly');
        const req = tx.objectStore('artwork').get(id);
        req.onsuccess = () => resolve(req.result?.dataUrl || null);
        req.onerror = () => resolve(null);
      });
    } catch(e) { return null; }
  };

  const deleteTrackData = async (id) => {
    try {
      const database = await initDB();
      const tx = database.transaction(['tracks', 'artwork'], 'readwrite');
      tx.objectStore('tracks').delete(id);
      tx.objectStore('artwork').delete(id);
    } catch(e) {}
  };

  /* ─── High-level getters/setters ──────────────────── */
  return {
    // Init
    init: () => initDB().catch(() => {}),

    // Track library metadata
    getTracks: () => get('tracks', []),
    saveTracks: (tracks) => set('tracks', tracks.map(t => ({
      ...t, blobUrl: undefined // don't persist blob URLs
    }))),

    // Playlists
    getPlaylists: () => get('playlists', []),
    savePlaylists: (playlists) => set('playlists', playlists),

    // Play history
    getHistory: () => get('history', []),
    saveHistory: (history) => set('history', history),

    // Preferences
    getPrefs: () => get('prefs', {
      volume: 0.8,
      speed: 1,
      shuffle: false,
      repeat: 'none',
      theme: 'dark',
      eqPreset: 'flat',
      eqBands: null
    }),
    savePrefs: (prefs) => set('prefs', prefs),

    // Current track / position
    getSession: () => get('session', { trackId: null, position: 0, playlistId: null }),
    saveSession: (session) => set('session', session),

    // Liked tracks
    getLikes: () => get('likes', []),
    saveLikes: (likes) => set('likes', likes),

    // Blob storage (IDB)
    saveTrackBlob,
    getTrackBlob,
    saveArtwork,
    getArtwork,
    deleteTrackData,

    // PWA install preference
    getInstallDismissed: () => get('installDismissed', false),
    setInstallDismissed: () => set('installDismissed', true),
  };
})();
