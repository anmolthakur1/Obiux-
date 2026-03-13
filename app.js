/**
 * OBIUX — Main Application
 * Orchestrates all modules and binds UI interactions
 */

(async () => {
  /* ═══════════════════════════════════════════════
     INIT
  ═══════════════════════════════════════════════ */
  await ObiuxStorage.init();

  const prefs = ObiuxStorage.getPrefs();
  const $ = ObiuxUI.$;
  const $$ = ObiuxUI.$$;

  // Apply saved theme
  document.documentElement.setAttribute('data-theme', prefs.theme || 'dark');

  // Init player
  ObiuxPlayer.init($('audioPlayer'));

  // Load saved tracks
  const savedTracks = ObiuxStorage.getTracks();
  ObiuxPlayer.setTracks(savedTracks);

  // Init playlists
  ObiuxPlaylists.init();

  // Apply saved prefs
  ObiuxPlayer.setVolume(prefs.volume ?? 0.8);
  ObiuxPlayer.setSpeed(prefs.speed ?? 1);
  if (prefs.shuffle) ObiuxPlayer.toggleShuffle();
  const repeatModes = ['none', 'all', 'one'];
  while (ObiuxPlayer.repeatMode !== (prefs.repeat || 'none')) ObiuxPlayer.cycleRepeat();

  ObiuxUI.updateVolume(ObiuxPlayer.volume, ObiuxPlayer.isMuted);
  ObiuxUI.updateShuffle(ObiuxPlayer.shuffle);
  ObiuxUI.updateRepeat(ObiuxPlayer.repeatMode);
  ObiuxUI.updateSpeed(ObiuxPlayer.speed);

  // Render initial state
  ObiuxUI.renderLibrary(ObiuxPlayer.tracks, null);
  ObiuxUI.renderPlaylistGrid(ObiuxPlaylists.getAll(), ObiuxPlayer.tracks);
  ObiuxUI.renderSidebarPlaylists(ObiuxPlaylists.getAll(), null);
  ObiuxUI.renderHistory(ObiuxStorage.getHistory());

  // Sort select
  $('sortSelect').value = prefs.sortBy || 'added';

  // EQ
  ObiuxPlayer.on('audioContextReady', ({ audioCtx, sourceNode, gainNode }) => {
    ObiuxEQ.setup(audioCtx, sourceNode, gainNode);
    ObiuxVisualizer.setup(audioCtx, gainNode, audioCtx.destination);
    ObiuxVisualizer.setCanvas($('visualizerCanvas'));
    ObiuxEQ.buildUI($('eqBands'));
    $('eqPreset').value = prefs.eqPreset || 'flat';
    if (prefs.eqBands) ObiuxEQ.applyBands ? null : null; // already handled in EQ init
  });

  /* ═══════════════════════════════════════════════
     SPLASH SCREEN
  ═══════════════════════════════════════════════ */
  setTimeout(() => {
    $('splash').classList.add('hidden');
  }, 2200);

  /* ═══════════════════════════════════════════════
     PLAYER EVENT HANDLERS
  ═══════════════════════════════════════════════ */
  ObiuxPlayer.on('trackChange', (track) => {
    ObiuxUI.updateNowPlaying(track, track?.resolvedArt);
    const likes = ObiuxStorage.getLikes();
    ObiuxUI.updateLikeUI(track?.id, likes);
    ObiuxUI.renderLibrary(ObiuxPlayer.tracks, track?.id, currentSearch);
    ObiuxUI.renderHistory(ObiuxStorage.getHistory());
  });

  ObiuxPlayer.on('statechange', ({ isPlaying }) => {
    ObiuxUI.updatePlayState(isPlaying);
    if (isPlaying) ObiuxVisualizer.start();
    else ObiuxVisualizer.stop();
  });

  ObiuxPlayer.on('timeupdate', ({ current, duration, ratio }) => {
    ObiuxUI.updateProgress(current, duration, ratio);
  });

  ObiuxPlayer.on('volumeChange', ({ volume, muted }) => {
    ObiuxUI.updateVolume(volume, muted);
    savePrefs();
  });

  ObiuxPlayer.on('shuffleChange', (v) => { ObiuxUI.updateShuffle(v); savePrefs(); });
  ObiuxPlayer.on('repeatChange', (v) => { ObiuxUI.updateRepeat(v); savePrefs(); });
  ObiuxPlayer.on('speedChange', (v) => { ObiuxUI.updateSpeed(v); savePrefs(); });

  ObiuxPlayer.on('tracksChanged', (tracks) => {
    ObiuxStorage.saveTracks(tracks);
    ObiuxUI.renderLibrary(tracks, ObiuxPlayer.getCurrentTrack()?.id, currentSearch);
    ObiuxUI.renderPlaylistGrid(ObiuxPlaylists.getAll(), tracks);
  });

  ObiuxPlayer.on('error', (msg) => ObiuxUI.toast(msg, 'error'));

  ObiuxPlayer.on('sleepTick', (remaining) => {
    const mins = Math.floor(remaining / 60000);
    const secs = Math.floor((remaining % 60000) / 1000);
    $('sleepCountdown').textContent = `${mins}:${secs.toString().padStart(2, '0')}`;
  });

  ObiuxPlayer.on('sleepSet', ({ minutes }) => {
    $('sleepActive').style.display = '';
    ObiuxUI.toast(`Sleep timer set for ${minutes} min`, 'warning');
  });

  ObiuxPlayer.on('sleepCleared', () => { $('sleepActive').style.display = 'none'; });
  ObiuxPlayer.on('sleepDone', () => ObiuxUI.toast('Sleep timer ended. Playback stopped.'));

  ObiuxPlaylists.on('playlistsChanged', (pls) => {
    ObiuxUI.renderPlaylistGrid(pls, ObiuxPlayer.tracks);
    ObiuxUI.renderSidebarPlaylists(pls, ObiuxPlaylists.currentPlaylistId);
  });

  /* ═══════════════════════════════════════════════
     PLAYBACK CONTROLS
  ═══════════════════════════════════════════════ */
  $('playPauseBtn').addEventListener('click', () => ObiuxPlayer.togglePlayPause());
  $('prevBtn').addEventListener('click', () => ObiuxPlayer.prev());
  $('nextBtn').addEventListener('click', () => ObiuxPlayer.next());
  $('shuffleBtn').addEventListener('click', () => ObiuxPlayer.toggleShuffle());
  $('repeatBtn').addEventListener('click', () => ObiuxPlayer.cycleRepeat());
  $('muteBtn').addEventListener('click', () => ObiuxPlayer.toggleMute());

  // Mini player controls
  $('miniPlayBtn').addEventListener('click', () => ObiuxPlayer.togglePlayPause());
  $('miniPrevBtn').addEventListener('click', () => ObiuxPlayer.prev());
  $('miniNextBtn').addEventListener('click', () => ObiuxPlayer.next());
  $('miniExpand').addEventListener('click', () => $('miniPlayer').classList.add('hidden'));
  $('miniPlayerBtn').addEventListener('click', () => $('miniPlayer').classList.toggle('hidden'));

  /* ─── Seek bar ────────────────────────────────── */
  const seekBar = $('seekBar');
  let seekDragging = false;

  const handleSeek = (e) => {
    const rect = seekBar.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    ObiuxPlayer.seekTo(Math.max(0, Math.min(1, x / rect.width)));
  };

  seekBar.addEventListener('mousedown', (e) => { seekDragging = true; handleSeek(e); });
  seekBar.addEventListener('touchstart', (e) => { seekDragging = true; handleSeek(e); }, { passive: true });
  document.addEventListener('mousemove', (e) => { if (seekDragging) handleSeek(e); });
  document.addEventListener('touchmove', (e) => { if (seekDragging) handleSeek(e); }, { passive: true });
  document.addEventListener('mouseup', () => { seekDragging = false; });
  document.addEventListener('touchend', () => { seekDragging = false; });

  seekBar.addEventListener('keydown', (e) => {
    const audio = $('audioPlayer');
    if (e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
    if (e.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
  });

  /* ─── Volume bar ──────────────────────────────── */
  const volBar = $('volBar');
  let volDragging = false;

  const handleVol = (e) => {
    const rect = volBar.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    ObiuxPlayer.setVolume(Math.max(0, Math.min(1, x / rect.width)));
  };

  volBar.addEventListener('mousedown', (e) => { volDragging = true; handleVol(e); });
  volBar.addEventListener('touchstart', (e) => { volDragging = true; handleVol(e); }, { passive: true });
  document.addEventListener('mousemove', (e) => { if (volDragging) handleVol(e); });
  document.addEventListener('touchmove', (e) => { if (volDragging) handleVol(e); }, { passive: true });
  document.addEventListener('mouseup', () => { volDragging = false; });
  document.addEventListener('touchend', () => { volDragging = false; });

  volBar.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowRight') ObiuxPlayer.setVolume(ObiuxPlayer.volume + 0.05);
    if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') ObiuxPlayer.setVolume(ObiuxPlayer.volume - 0.05);
  });

  /* ─── Speed ───────────────────────────────────── */
  const speedPopup = $('speedPopup');
  $('speedBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    speedPopup.classList.toggle('visible');
  });

  $$('.speed-opt').forEach(opt => {
    opt.addEventListener('click', () => {
      ObiuxPlayer.setSpeed(parseFloat(opt.dataset.speed));
      speedPopup.classList.remove('visible');
    });
  });

  document.addEventListener('click', () => speedPopup.classList.remove('visible'));

  /* ─── Track list clicks ───────────────────────── */
  const handleTrackClick = (e) => {
    const li = e.target.closest('.track-item');
    if (!li) return;

    const action = e.target.closest('[data-action]')?.dataset.action;

    if (action === 'delete') {
      e.stopPropagation();
      ObiuxStorage.deleteTrackData(li.dataset.id);
      ObiuxPlayer.removeTrack(li.dataset.id);
      ObiuxUI.toast('Track removed');
      return;
    }

    if (action === 'addtoplaylist') {
      e.stopPropagation();
      ObiuxUI.showAddToPlaylist(
        li.dataset.id,
        ObiuxPlaylists.getAll(),
        (playlistId, trackId) => {
          ObiuxPlaylists.addTrack(playlistId, trackId);
          ObiuxUI.toast('Added to playlist', 'success');
        },
        (trackId) => {
          openCreatePlaylistModal(() => {
            // After creation, add track to newly created playlist
            const newest = ObiuxPlaylists.getAll().slice(-1)[0];
            if (newest) {
              ObiuxPlaylists.addTrack(newest.id, trackId);
              ObiuxUI.toast('Track added to new playlist', 'success');
            }
          });
        }
      );
      return;
    }

    if (action === 'removefromplaylist') {
      e.stopPropagation();
      const playlistId = e.target.closest('[data-action]').dataset.playlist;
      ObiuxPlaylists.removeTrack(playlistId, li.dataset.id);
      refreshPlaylistDetail();
      ObiuxUI.toast('Removed from playlist');
      return;
    }

    // Play track
    if (!e.target.closest('.track-action-btn')) {
      const tracks = ObiuxPlayer.tracks;
      const idx = tracks.findIndex(t => t.id === li.dataset.id);
      if (idx !== -1) ObiuxPlayer.loadTrack(idx);
    }
  };

  $('trackList').addEventListener('click', handleTrackClick);
  $('playlistTrackList').addEventListener('click', handleTrackClick);

  $('historyList').addEventListener('click', (e) => {
    const li = e.target.closest('.track-item');
    if (!li || e.target.closest('.track-action-btn')) return;
    const idx = ObiuxPlayer.tracks.findIndex(t => t.id === li.dataset.id);
    if (idx !== -1) ObiuxPlayer.loadTrack(idx);
  });

  /* ═══════════════════════════════════════════════
     FILE IMPORT
  ═══════════════════════════════════════════════ */
  const fileInput = $('fileInput');

  const openFilePicker = () => fileInput.click();

  $('uploadBtn').addEventListener('click', openFilePicker);
  $('uploadBtnMobile').addEventListener('click', openFilePicker);

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length) importFiles(Array.from(fileInput.files));
    fileInput.value = '';
  });

  /* ─── Drag & Drop zone ────────────────────────── */
  const dropZone = $('dropZone');
  const mainEl = $('mainContent');

  mainEl.addEventListener('dragover', (e) => {
    e.preventDefault();
    $('dropZone').classList.add('visible', 'drag-over');
  });

  mainEl.addEventListener('dragleave', (e) => {
    if (!mainEl.contains(e.relatedTarget)) {
      dropZone.classList.remove('drag-over');
    }
  });

  mainEl.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    const files = Array.from(e.dataTransfer.files).filter(f => f.type.startsWith('audio/'));
    if (files.length) importFiles(files);
    else ObiuxUI.toast('No audio files found', 'error');
  });

  dropZone.addEventListener('click', openFilePicker);
  dropZone.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') openFilePicker(); });

  /* ─── Import logic ────────────────────────────── */
  const importFiles = async (files) => {
    ObiuxUI.toast(`Importing ${files.length} file${files.length !== 1 ? 's' : ''}…`);
    const newTracks = [];

    for (const file of files) {
      const track = await processAudioFile(file);
      if (track) newTracks.push(track);
    }

    if (newTracks.length) {
      ObiuxPlayer.addTracks(newTracks);
      ObiuxUI.toast(`Added ${newTracks.length} track${newTracks.length !== 1 ? 's' : ''}`, 'success');
      if (!ObiuxPlayer.getCurrentTrack()) ObiuxPlayer.loadTrack(0, false);
    }
  };

  const processAudioFile = async (file) => {
    const id = 'track_' + Date.now() + '_' + Math.random().toString(36).slice(2);
    const blobUrl = URL.createObjectURL(file);

    // Extract duration
    const duration = await getAudioDuration(blobUrl);

    // Extract metadata using browser's built-in (limited)
    let title = file.name.replace(/\.[^.]+$/, '');
    let artist = 'Unknown Artist';
    let album = '';
    let artwork = null;

    // Try jsmediatags-style extraction via AudioContext
    try {
      artwork = await extractArtwork(file);
    } catch(e) {}

    // Try basic ID3 parse
    try {
      const meta = await parseID3(file);
      if (meta.title) title = meta.title;
      if (meta.artist) artist = meta.artist;
      if (meta.album) album = meta.album;
      if (meta.artwork) artwork = meta.artwork;
    } catch(e) {}

    // Save blob to IDB
    await ObiuxStorage.saveTrackBlob(id, file);
    if (artwork) await ObiuxStorage.saveArtwork(id, artwork);

    return { id, title, artist, album, duration, artwork, blobUrl, addedAt: Date.now() };
  };

  const getAudioDuration = (url) => new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => resolve(audio.duration);
    audio.onerror = () => resolve(0);
    audio.src = url;
  });

  /* ─── Minimal ID3v2 parser ────────────────────── */
  const parseID3 = (file) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const buf = e.target.result;
      const view = new DataView(buf);
      const result = {};

      try {
        // ID3v2 header check
        if (String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2)) !== 'ID3') {
          resolve(result); return;
        }

        const version = view.getUint8(3);
        const headerSize = (view.getUint8(6) & 0x7f) * 2097152
          + (view.getUint8(7) & 0x7f) * 16384
          + (view.getUint8(8) & 0x7f) * 128
          + (view.getUint8(9) & 0x7f);

        let pos = 10;

        const readString = (start, len) => {
          let str = '';
          for (let i = start; i < start + len && i < buf.byteLength; i++) {
            const c = view.getUint8(i);
            if (c === 0) break;
            str += String.fromCharCode(c);
          }
          return str.trim();
        };

        while (pos < headerSize + 10 && pos + 10 < buf.byteLength) {
          const frameId = readString(pos, 4);
          if (!frameId || frameId === '\0\0\0\0') break;

          const frameSize = version === 4
            ? (view.getUint8(pos+4)&0x7f)*2097152+(view.getUint8(pos+5)&0x7f)*16384+(view.getUint8(pos+6)&0x7f)*128+(view.getUint8(pos+7)&0x7f)
            : view.getUint32(pos + 4);

          const encoding = view.getUint8(pos + 10);
          const textStart = pos + 11;

          if (frameId === 'TIT2') result.title = readString(textStart, frameSize - 1);
          if (frameId === 'TPE1') result.artist = readString(textStart, frameSize - 1);
          if (frameId === 'TALB') result.album = readString(textStart, frameSize - 1);

          if (frameId === 'APIC') {
            try {
              // Skip encoding byte + mime type + null + picture type + description + null
              let offset = pos + 10;
              offset++; // encoding
              while (offset < buf.byteLength && view.getUint8(offset) !== 0) offset++;
              offset++; // null
              offset++; // picture type
              while (offset < buf.byteLength && view.getUint8(offset) !== 0) offset++;
              offset++; // null

              const imgBytes = new Uint8Array(buf, offset, (pos + 10 + frameSize) - offset);
              const mime = imgBytes[0] === 0xFF ? 'image/jpeg' : 'image/png';
              const blob = new Blob([imgBytes], { type: mime });
              result.artwork = URL.createObjectURL(blob);
              // Convert to data URL for persistence
              const fr = new FileReader();
              fr.onload = () => { result.artwork = fr.result; };
              fr.readAsDataURL(blob);
            } catch(e) {}
          }

          pos += 10 + frameSize;
        }
      } catch(e) {}

      setTimeout(() => resolve(result), 50);
    };
    reader.onerror = () => resolve({});
    reader.readAsArrayBuffer(file.slice(0, 256 * 1024)); // Read first 256KB for metadata
  });

  /* ─── Extract artwork via canvas (fallback) ─── */
  const extractArtwork = async (file) => {
    // We rely on ID3 parser above; this is a stub for future enhancement
    return null;
  };

  /* ═══════════════════════════════════════════════
     URL IMPORT
  ═══════════════════════════════════════════════ */
  $('urlImportBtn').addEventListener('click', () => ObiuxUI.openModal('urlModal'));

  $('urlImportConfirm').addEventListener('click', () => {
    const url = $('urlInput').value.trim();
    if (!url) { ObiuxUI.toast('Please enter a URL', 'error'); return; }

    const title = $('urlTitle').value.trim() || url.split('/').pop().replace(/\.[^.]+$/, '') || 'URL Track';
    const artist = $('urlArtist').value.trim() || 'Unknown';

    const track = {
      id: 'track_url_' + Date.now(),
      title,
      artist,
      album: '',
      duration: 0,
      url,
      artwork: null,
      addedAt: Date.now(),
    };

    ObiuxPlayer.addTrack(track);
    ObiuxUI.toast(`Imported: ${title}`, 'success');
    ObiuxUI.closeModal();

    $('urlInput').value = '';
    $('urlTitle').value = '';
    $('urlArtist').value = '';

    if (!ObiuxPlayer.getCurrentTrack()) ObiuxPlayer.loadTrack(ObiuxPlayer.tracks.length - 1, false);
  });

  /* ═══════════════════════════════════════════════
     PLAYLISTS
  ═══════════════════════════════════════════════ */
  let createPlaylistCallback = null;

  const openCreatePlaylistModal = (callback) => {
    createPlaylistCallback = callback;
    $('playlistNameInput').value = '';
    ObiuxUI.openModal('createPlaylistModal');
    setTimeout(() => $('playlistNameInput').focus(), 100);
  };

  [$('createPlaylistBtn'), $('createPlaylistBtn2')].forEach(btn => {
    btn.addEventListener('click', () => openCreatePlaylistModal(null));
  });

  $('createPlaylistConfirm').addEventListener('click', () => {
    const name = $('playlistNameInput').value.trim() || 'New Playlist';
    ObiuxPlaylists.create(name);
    ObiuxUI.closeModal();
    ObiuxUI.toast(`Playlist "${name}" created`, 'success');
    if (createPlaylistCallback) { createPlaylistCallback(); createPlaylistCallback = null; }
  });

  $('playlistNameInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') $('createPlaylistConfirm').click();
  });

  // Playlist grid clicks
  $('playlistGrid').addEventListener('click', (e) => {
    const card = e.target.closest('.playlist-card');
    if (!card) return;
    const id = card.dataset.id;
    showPlaylistDetail(id);
  });

  $('playlistGrid').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('.playlist-card');
      if (card) showPlaylistDetail(card.dataset.id);
    }
  });

  // Sidebar playlist nav
  $('playlistNav').addEventListener('click', (e) => {
    const btn = e.target.closest('.playlist-nav-item');
    if (!btn) return;
    ObiuxUI.switchView('playlists');
    showPlaylistDetail(btn.dataset.id);
  });

  const showPlaylistDetail = (id) => {
    ObiuxPlaylists.currentPlaylistId = id;
    const pl = ObiuxPlaylists.getById(id);
    if (!pl) return;

    const tracks = ObiuxPlaylists.getTracksFor(id, ObiuxPlayer.tracks);
    $('playlistGrid').classList.add('hidden');
    $('playlistsEmpty').style.display = 'none';
    $('playlistDetail').classList.remove('hidden');
    ObiuxUI.renderPlaylistDetail(pl, tracks);
    setupPlaylistDragDrop();
  };

  const refreshPlaylistDetail = () => {
    if (ObiuxPlaylists.currentPlaylistId) {
      const pl = ObiuxPlaylists.getById(ObiuxPlaylists.currentPlaylistId);
      if (pl) {
        const tracks = ObiuxPlaylists.getTracksFor(ObiuxPlaylists.currentPlaylistId, ObiuxPlayer.tracks);
        ObiuxUI.renderPlaylistDetail(pl, tracks);
        setupPlaylistDragDrop();
      }
    }
  };

  $('backToPlaylists').addEventListener('click', () => {
    ObiuxPlaylists.currentPlaylistId = null;
    $('playlistDetail').classList.add('hidden');
    $('playlistGrid').classList.remove('hidden');
    ObiuxUI.renderPlaylistGrid(ObiuxPlaylists.getAll(), ObiuxPlayer.tracks);
  });

  $('playPlaylistBtn').addEventListener('click', () => {
    const id = ObiuxPlaylists.currentPlaylistId;
    if (!id) return;
    const pl = ObiuxPlaylists.getById(id);
    if (!pl || !pl.trackIds.length) return;
    const tracks = ObiuxPlaylists.getTracksFor(id, ObiuxPlayer.tracks);
    if (!tracks.length) return;
    ObiuxPlayer.setTracks(tracks);
    ObiuxPlayer.loadTrack(0);
  });

  $('shufflePlaylistBtn').addEventListener('click', () => {
    const id = ObiuxPlaylists.currentPlaylistId;
    if (!id) return;
    const tracks = ObiuxPlaylists.getTracksFor(id, ObiuxPlayer.tracks);
    if (!tracks.length) return;
    if (!ObiuxPlayer.shuffle) ObiuxPlayer.toggleShuffle();
    ObiuxPlayer.setTracks(tracks);
    ObiuxPlayer.loadTrack(Math.floor(Math.random() * tracks.length));
  });

  $('deletePlaylistBtn').addEventListener('click', () => {
    const id = ObiuxPlaylists.currentPlaylistId;
    if (!id) return;
    const pl = ObiuxPlaylists.getById(id);
    if (confirm(`Delete playlist "${pl?.name}"?`)) {
      ObiuxPlaylists.delete(id);
      $('backToPlaylists').click();
      ObiuxUI.toast('Playlist deleted');
    }
  });

  // Rename playlist on blur
  $('playlistDetailName').addEventListener('blur', () => {
    const id = ObiuxPlaylists.currentPlaylistId;
    if (!id) return;
    const newName = $('playlistDetailName').textContent.trim();
    ObiuxPlaylists.rename(id, newName);
    ObiuxUI.renderSidebarPlaylists(ObiuxPlaylists.getAll(), id);
  });

  $('playlistDetailName').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); $('playlistDetailName').blur(); }
  });

  /* ─── Playlist drag-and-drop ──────────────────── */
  const setupPlaylistDragDrop = () => {
    const list = $('playlistTrackList');
    let dragFrom = null;

    list.querySelectorAll('[draggable]').forEach(item => {
      item.addEventListener('dragstart', (e) => {
        dragFrom = parseInt(item.dataset.index);
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });

      item.addEventListener('dragend', () => item.classList.remove('dragging'));

      item.addEventListener('dragover', (e) => {
        e.preventDefault();
        item.classList.add('drag-over');
      });

      item.addEventListener('dragleave', () => item.classList.remove('drag-over'));

      item.addEventListener('drop', (e) => {
        e.preventDefault();
        item.classList.remove('drag-over');
        const dragTo = parseInt(item.dataset.index);
        if (dragFrom !== null && dragFrom !== dragTo) {
          ObiuxPlaylists.reorderTrack(ObiuxPlaylists.currentPlaylistId, dragFrom, dragTo);
          refreshPlaylistDetail();
        }
        dragFrom = null;
      });
    });
  };

  /* ═══════════════════════════════════════════════
     SEARCH
  ═══════════════════════════════════════════════ */
  let currentSearch = '';

  $('searchInput').addEventListener('input', (e) => {
    currentSearch = e.target.value;
    $('searchClear').style.display = currentSearch ? '' : 'none';
    ObiuxUI.renderLibrary(ObiuxPlayer.tracks, ObiuxPlayer.getCurrentTrack()?.id, currentSearch);
    ObiuxUI.switchView('library');
  });

  $('searchClear').addEventListener('click', () => {
    $('searchInput').value = '';
    currentSearch = '';
    $('searchClear').style.display = 'none';
    ObiuxUI.renderLibrary(ObiuxPlayer.tracks, ObiuxPlayer.getCurrentTrack()?.id, '');
  });

  /* ═══════════════════════════════════════════════
     SORT
  ═══════════════════════════════════════════════ */
  $('sortSelect').addEventListener('change', (e) => {
    const sortBy = e.target.value;
    const tracks = [...ObiuxPlayer.tracks];

    const sorted = tracks.sort((a, b) => {
      switch (sortBy) {
        case 'title':    return (a.title || '').localeCompare(b.title || '');
        case 'artist':   return (a.artist || '').localeCompare(b.artist || '');
        case 'duration': return (a.duration || 0) - (b.duration || 0);
        default:         return (a.addedAt || 0) - (b.addedAt || 0);
      }
    });

    ObiuxPlayer.setTracks(sorted);
    const prefs = ObiuxStorage.getPrefs();
    prefs.sortBy = sortBy;
    ObiuxStorage.savePrefs(prefs);
  });

  /* ═══════════════════════════════════════════════
     EQUALIZER
  ═══════════════════════════════════════════════ */
  $('eqToggleBtn').addEventListener('click', () => {
    const panel = $('eqPanel');
    panel.style.display = panel.style.display === 'none' ? '' : 'none';
  });

  $('eqPreset').addEventListener('change', (e) => {
    ObiuxEQ.applyPreset(e.target.value);
    ObiuxEQ.updateSliders();
    const prefs = ObiuxStorage.getPrefs();
    prefs.eqPreset = e.target.value;
    ObiuxStorage.savePrefs(prefs);
  });

  /* ═══════════════════════════════════════════════
     LIKES
  ═══════════════════════════════════════════════ */
  const toggleLike = () => {
    const track = ObiuxPlayer.getCurrentTrack();
    if (!track) return;
    const likes = ObiuxStorage.getLikes();
    const idx = likes.indexOf(track.id);
    if (idx === -1) { likes.push(track.id); ObiuxUI.toast('Added to likes', 'success'); }
    else { likes.splice(idx, 1); ObiuxUI.toast('Removed from likes'); }
    ObiuxStorage.saveLikes(likes);
    ObiuxUI.updateLikeUI(track.id, likes);
  };

  $('likeBtn').addEventListener('click', toggleLike);
  $('likeBtnMini').addEventListener('click', toggleLike);

  /* ═══════════════════════════════════════════════
     SLEEP TIMER
  ═══════════════════════════════════════════════ */
  $('sleepBtn').addEventListener('click', () => ObiuxUI.openModal('sleepModal'));

  $$('.sleep-opt[data-mins]').forEach(btn => {
    btn.addEventListener('click', () => {
      ObiuxPlayer.setSleepTimer(parseInt(btn.dataset.mins));
      ObiuxUI.closeModal();
    });
  });

  $('cancelSleep').addEventListener('click', () => ObiuxPlayer.clearSleepTimer());

  /* ═══════════════════════════════════════════════
     HISTORY
  ═══════════════════════════════════════════════ */
  $('clearHistoryBtn').addEventListener('click', () => {
    ObiuxStorage.saveHistory([]);
    ObiuxUI.renderHistory([]);
    ObiuxUI.toast('History cleared');
  });

  /* ═══════════════════════════════════════════════
     THEME TOGGLE
  ═══════════════════════════════════════════════ */
  $('themeToggle').addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    const prefs = ObiuxStorage.getPrefs();
    prefs.theme = next;
    ObiuxStorage.savePrefs(prefs);
  });

  /* ═══════════════════════════════════════════════
     NAV VIEWS
  ═══════════════════════════════════════════════ */
  $$('.nav-item[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      ObiuxUI.switchView(btn.dataset.view);
      if (window.innerWidth <= 700) closeSidebar();
    });
  });

  /* ═══════════════════════════════════════════════
     MOBILE SIDEBAR
  ═══════════════════════════════════════════════ */
  // Create overlay
  const overlay = document.createElement('div');
  overlay.className = 'sidebar-overlay';
  document.body.appendChild(overlay);

  const openSidebar = () => {
    $('sidebar').classList.add('open');
    overlay.classList.add('visible');
  };

  const closeSidebar = () => {
    $('sidebar').classList.remove('open');
    overlay.classList.remove('visible');
  };

  $('menuToggle').addEventListener('click', openSidebar);
  $('sidebarClose').addEventListener('click', closeSidebar);
  overlay.addEventListener('click', closeSidebar);

  /* ═══════════════════════════════════════════════
     MODAL DISMISS
  ═══════════════════════════════════════════════ */
  $$('[data-modal]').forEach(btn => {
    btn.addEventListener('click', ObiuxUI.closeModal);
  });

  $('modalOverlay').addEventListener('click', (e) => {
    if (e.target === $('modalOverlay')) ObiuxUI.closeModal();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') ObiuxUI.closeModal();
  });

  /* ═══════════════════════════════════════════════
     KEYBOARD SHORTCUTS
  ═══════════════════════════════════════════════ */
  document.addEventListener('keydown', (e) => {
    const tag = e.target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || e.target.contentEditable === 'true') return;

    switch(e.key) {
      case ' ':
        e.preventDefault();
        ObiuxPlayer.togglePlayPause();
        break;
      case 'ArrowLeft':
        if (e.shiftKey) { ObiuxPlayer.prev(); }
        else { $('audioPlayer').currentTime = Math.max(0, $('audioPlayer').currentTime - 5); }
        break;
      case 'ArrowRight':
        if (e.shiftKey) { ObiuxPlayer.next(); }
        else { $('audioPlayer').currentTime = Math.min($('audioPlayer').duration || 0, $('audioPlayer').currentTime + 5); }
        break;
      case 'ArrowUp':
        e.preventDefault();
        ObiuxPlayer.setVolume(ObiuxPlayer.volume + 0.05);
        break;
      case 'ArrowDown':
        e.preventDefault();
        ObiuxPlayer.setVolume(ObiuxPlayer.volume - 0.05);
        break;
      case 'm': case 'M':
        ObiuxPlayer.toggleMute();
        break;
      case 's': case 'S':
        ObiuxPlayer.toggleShuffle();
        break;
      case 'r': case 'R':
        ObiuxPlayer.cycleRepeat();
        break;
      case 'l': case 'L':
        toggleLike();
        break;
      case 'f': case 'F':
        $('miniPlayerBtn').click();
        break;
    }
  });

  /* ═══════════════════════════════════════════════
     GESTURE SUPPORT (mobile swipe on seek bar)
  ═══════════════════════════════════════════════ */
  let touchStartX = 0;
  const playerBar = $('playerBar');

  playerBar.addEventListener('touchstart', (e) => {
    touchStartX = e.touches[0].clientX;
  }, { passive: true });

  /* ═══════════════════════════════════════════════
     PREFS SAVE HELPER
  ═══════════════════════════════════════════════ */
  const savePrefs = () => {
    ObiuxStorage.savePrefs({
      volume: ObiuxPlayer.volume,
      speed: ObiuxPlayer.speed,
      shuffle: ObiuxPlayer.shuffle,
      repeat: ObiuxPlayer.repeatMode,
      theme: document.documentElement.getAttribute('data-theme'),
      eqPreset: ObiuxEQ.currentPreset,
      eqBands: ObiuxEQ.getBands?.() || null,
      sortBy: $('sortSelect').value,
    });
  };

  /* ═══════════════════════════════════════════════
     PWA — SERVICE WORKER
  ═══════════════════════════════════════════════ */
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  /* ═══════════════════════════════════════════════
     RESUME LAST SESSION
  ═══════════════════════════════════════════════ */
  const session = ObiuxStorage.getSession();
  if (session?.trackId && ObiuxPlayer.tracks.length) {
    const idx = ObiuxPlayer.tracks.findIndex(t => t.id === session.trackId);
    if (idx !== -1) {
      ObiuxPlayer.loadTrack(idx, false);
      if (session.position > 0) {
        $('audioPlayer').addEventListener('loadedmetadata', () => {
          $('audioPlayer').currentTime = session.position;
        }, { once: true });
      }
    }
  }

})();
