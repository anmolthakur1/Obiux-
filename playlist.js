/**
 * OBIUX Playlist Module
 * Playlist creation, management, and operations
 */

const ObiuxPlaylists = (() => {
  let playlists = [];
  let currentPlaylistId = null;

  const listeners = {};
  const emit = (event, data) => (listeners[event] || []).forEach(fn => fn(data));
  const on = (event, fn) => { if (!listeners[event]) listeners[event] = []; listeners[event].push(fn); };

  /* ─── Init ───────────────────────────────────────── */
  const init = () => {
    playlists = ObiuxStorage.getPlaylists();
    emit('playlistsChanged', playlists);
  };

  /* ─── CRUD ───────────────────────────────────────── */
  const create = (name) => {
    const pl = {
      id: 'pl_' + Date.now() + '_' + Math.random().toString(36).slice(2),
      name: name || 'New Playlist',
      trackIds: [],
      createdAt: Date.now(),
    };
    playlists.push(pl);
    save();
    emit('playlistsChanged', playlists);
    emit('playlistCreated', pl);
    return pl;
  };

  const rename = (id, name) => {
    const pl = playlists.find(p => p.id === id);
    if (!pl) return;
    pl.name = name;
    save();
    emit('playlistsChanged', playlists);
    emit('playlistUpdated', pl);
  };

  const deletePlaylist = (id) => {
    playlists = playlists.filter(p => p.id !== id);
    save();
    emit('playlistsChanged', playlists);
    emit('playlistDeleted', id);
  };

  const addTrack = (playlistId, trackId) => {
    const pl = playlists.find(p => p.id === playlistId);
    if (!pl || pl.trackIds.includes(trackId)) return;
    pl.trackIds.push(trackId);
    save();
    emit('playlistUpdated', pl);
  };

  const removeTrack = (playlistId, trackId) => {
    const pl = playlists.find(p => p.id === playlistId);
    if (!pl) return;
    pl.trackIds = pl.trackIds.filter(id => id !== trackId);
    save();
    emit('playlistUpdated', pl);
  };

  const reorderTrack = (playlistId, fromIdx, toIdx) => {
    const pl = playlists.find(p => p.id === playlistId);
    if (!pl) return;
    const [removed] = pl.trackIds.splice(fromIdx, 1);
    pl.trackIds.splice(toIdx, 0, removed);
    save();
    emit('playlistUpdated', pl);
  };

  /* ─── Query ──────────────────────────────────────── */
  const getAll = () => playlists;

  const getById = (id) => playlists.find(p => p.id === id);

  const getTracksFor = (id, allTracks) => {
    const pl = getById(id);
    if (!pl) return [];
    return pl.trackIds
      .map(tid => allTracks.find(t => t.id === tid))
      .filter(Boolean);
  };

  /* ─── Persist ────────────────────────────────────── */
  const save = () => ObiuxStorage.savePlaylists(playlists);

  return {
    init,
    on,
    create,
    rename,
    delete: deletePlaylist,
    addTrack,
    removeTrack,
    reorderTrack,
    getAll,
    getById,
    getTracksFor,
    get currentPlaylistId() { return currentPlaylistId; },
    set currentPlaylistId(id) { currentPlaylistId = id; },
  };
})();
