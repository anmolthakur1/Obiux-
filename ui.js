/**
 * OBIUX UI Module
 * All DOM rendering, track rendering, and UI state management
 */

const ObiuxUI = (() => {
  /* ─── DOM references ─────────────────────────────── */
  const $ = (id) => document.getElementById(id);
  const $$ = (sel) => document.querySelectorAll(sel);

  /* ─── Toast system ────────────────────────────────── */
  const toast = (message, type = '', duration = 2800) => {
    const container = $('toastContainer');
    const el = document.createElement('div');
    el.className = `toast${type ? ' ' + type : ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => {
      el.classList.add('out');
      setTimeout(() => el.remove(), 350);
    }, duration);
  };

  /* ─── Modal system ────────────────────────────────── */
  const openModal = (id) => {
    $('modalOverlay').classList.remove('hidden');
    $$('.modal').forEach(m => m.classList.add('hidden'));
    const target = $(id);
    if (target) target.classList.remove('hidden');
    $('modalOverlay').setAttribute('aria-hidden', 'false');
  };

  const closeModal = () => {
    $('modalOverlay').classList.add('hidden');
    $$('.modal').forEach(m => m.classList.add('hidden'));
    $('modalOverlay').setAttribute('aria-hidden', 'true');
  };

  /* ─── Format helpers ─────────────────────────────── */
  const formatTime = (secs) => {
    if (!isFinite(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const formatDuration = formatTime;

  /* ─── Track item rendering ───────────────────────── */
  const createTrackItem = (track, index, options = {}) => {
    const { showNum = true, draggable: isDraggable = false, playlist = null } = options;

    const li = document.createElement('li');
    li.className = 'track-item';
    li.dataset.id = track.id;
    li.dataset.index = index;
    li.setAttribute('role', 'listitem');
    li.setAttribute('tabindex', '0');
    if (isDraggable) li.setAttribute('draggable', 'true');

    const artSrc = track.artwork || '';

    li.innerHTML = `
      <div class="track-item__num">
        <span class="track-item__num-txt">${showNum ? index + 1 : ''}</span>
        <span class="track-item__play-icon">
          <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14"><polygon points="5 3 19 12 5 21 5 3"/></svg>
        </span>
      </div>
      <div class="track-item__main">
        <div class="track-thumb">
          ${artSrc
            ? `<img src="${artSrc}" alt="" loading="lazy" onerror="this.style.display='none'" />`
            : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`}
        </div>
        <div class="track-info">
          <p class="track-title-text">${escHtml(track.title || 'Unknown Title')}</p>
          <p class="track-album-text">${escHtml(track.album || '')}</p>
        </div>
      </div>
      <span class="track-artist-text">${escHtml(track.artist || '—')}</span>
      <span class="track-album-col">${escHtml(track.album || '—')}</span>
      <span class="track-duration">${formatDuration(track.duration || 0)}</span>
      <div class="track-actions" role="group" aria-label="Track actions">
        <button class="track-action-btn" data-action="addtoplaylist" aria-label="Add to playlist">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        ${playlist ? `
        <button class="track-action-btn" data-action="removefromplaylist" data-playlist="${playlist}" aria-label="Remove from playlist">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
        </button>` : `
        <button class="track-action-btn" data-action="delete" aria-label="Delete track">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>
        </button>`}
      </div>
    `;
    return li;
  };

  const escHtml = (str) => String(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  /* ─── Library rendering ──────────────────────────── */
  const renderLibrary = (tracks, currentTrackId, searchQuery = '') => {
    const list = $('trackList');
    const empty = $('libraryEmpty');
    const dropZone = $('dropZone');
    const countEl = $('libraryCount');

    const filtered = searchQuery
      ? tracks.filter(t =>
          (t.title || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          (t.artist || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
          (t.album || '').toLowerCase().includes(searchQuery.toLowerCase())
        )
      : tracks;

    countEl.textContent = `${filtered.length} track${filtered.length !== 1 ? 's' : ''}`;
    list.innerHTML = '';

    if (!filtered.length) {
      empty.style.display = '';
      if (!tracks.length) dropZone.classList.add('visible');
    } else {
      empty.style.display = 'none';
      dropZone.classList.remove('visible');

      filtered.forEach((track, i) => {
        const li = createTrackItem(track, i);
        if (track.id === currentTrackId) {
          li.classList.add('playing');
          li.querySelector('.track-item__num-txt').innerHTML = `
            <div class="playing-bars" aria-label="Now playing">
              <span></span><span></span><span></span>
            </div>`;
        }
        list.appendChild(li);
      });
    }
  };

  /* ─── Now Playing panel ──────────────────────────── */
  const updateNowPlaying = (track, artwork) => {
    const title = $('npTitle');
    const artist = $('npArtist');
    const artImg = $('artImage');
    const artPlaceholder = $('artPlaceholder');
    const miniTitle = $('miniTitle');
    const miniArtist = $('miniArtist');
    const miniArtImg = $('miniArtImg');
    const miniPlayerTitle = $('miniPlayerTitle');
    const miniPlayerArtist = $('miniPlayerArtist');
    const miniPlayerArt = $('miniPlayerArt');

    if (!track) {
      title.textContent = 'No track playing';
      artist.textContent = 'Select a song to begin';
      artImg.style.display = 'none';
      artPlaceholder.style.display = '';
      miniTitle.textContent = 'No track selected';
      miniArtist.textContent = '—';
      return;
    }

    title.textContent = track.title || 'Unknown Title';
    artist.textContent = [track.artist, track.album].filter(Boolean).join(' · ') || 'Unknown Artist';
    miniTitle.textContent = track.title || 'Unknown';
    miniArtist.textContent = track.artist || '—';
    miniPlayerTitle.textContent = track.title || 'Unknown';
    miniPlayerArtist.textContent = track.artist || '—';

    const art = artwork || track.artwork;
    if (art) {
      artImg.src = art;
      artImg.style.display = '';
      artPlaceholder.style.display = 'none';
      miniArtImg.src = art;
      miniArtImg.style.display = '';
      miniPlayerArt.src = art;
      miniPlayerArt.style.display = '';
    } else {
      artImg.style.display = 'none';
      artPlaceholder.style.display = '';
      miniArtImg.style.display = 'none';
      miniPlayerArt.style.display = 'none';
    }

    // Update document title
    document.title = track.title
      ? `${track.title}${track.artist ? ' · ' + track.artist : ''} — Obiux`
      : 'Obiux — Premium Audio Player';
  };

  /* ─── Player bar state ───────────────────────────── */
  const updatePlayState = (playing) => {
    const playBtn = $('playPauseBtn');
    const miniPlayBtn = $('miniPlayBtn');

    [$('playPauseBtn'), $('miniPlayBtn'), $('miniPlayerBtn')].forEach(() => {});

    [playBtn, miniPlayBtn].forEach(btn => {
      if (!btn) return;
      const iconPlay = btn.querySelector('.icon-play');
      const iconPause = btn.querySelector('.icon-pause');
      if (iconPlay) iconPlay.classList.toggle('hidden', playing);
      if (iconPause) iconPause.classList.toggle('hidden', !playing);
      btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    });

    // Spinning art disc
    const artWrap = document.querySelector('.now-playing__art-wrap');
    if (artWrap) artWrap.classList.toggle('playing', playing);

    // Play button pulse
    playBtn.classList.toggle('playing', playing);
  };

  const updateProgress = (current, duration, ratio) => {
    const seekFill = $('seekFill');
    const seekThumb = $('seekThumb');
    const timeCurrent = $('timeCurrent');
    const timeTotal = $('timeTotal');
    const seekBar = $('seekBar');

    const pct = (ratio * 100).toFixed(2) + '%';
    seekFill.style.width = pct;
    seekThumb.style.left = pct;
    timeCurrent.textContent = formatTime(current);
    timeTotal.textContent = formatTime(duration);
    seekBar.setAttribute('aria-valuenow', Math.round(ratio * 100));
  };

  const updateVolume = (volume, muted) => {
    const pct = (muted ? 0 : volume) * 100;
    $('volFill').style.width = pct + '%';
    document.querySelector('.vol-bar__thumb').style.left = pct + '%';
    $('volBar').setAttribute('aria-valuenow', Math.round(pct));

    const iconVol = $('muteBtn').querySelector('.icon-vol');
    const iconMute = $('muteBtn').querySelector('.icon-mute');
    iconVol.classList.toggle('hidden', muted || volume === 0);
    iconMute.classList.toggle('hidden', !muted && volume > 0);
    $('muteBtn').setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  };

  const updateShuffle = (active) => {
    $('shuffleBtn').classList.toggle('active', active);
    $('shuffleBtn').setAttribute('aria-pressed', active);
  };

  const updateRepeat = (mode) => {
    const btn = $('repeatBtn');
    const badge = btn.querySelector('.repeat-one-badge');
    btn.classList.toggle('active', mode !== 'none');
    badge.classList.toggle('hidden', mode !== 'one');
    btn.setAttribute('aria-label', `Repeat: ${mode}`);
    btn.dataset.mode = mode;
  };

  const updateSpeed = (speed) => {
    $('speedLabel').textContent = speed + '×';
    $$('.speed-opt').forEach(opt => {
      opt.classList.toggle('active', parseFloat(opt.dataset.speed) === speed);
    });
  };

  /* ─── Playlists rendering ────────────────────────── */
  const renderPlaylistGrid = (playlists, allTracks) => {
    const grid = $('playlistGrid');
    const empty = $('playlistsEmpty');
    grid.innerHTML = '';

    if (!playlists.length) {
      empty.style.display = '';
      return;
    }
    empty.style.display = 'none';

    playlists.forEach(pl => {
      const tracks = pl.trackIds.map(id => allTracks.find(t => t.id === id)).filter(Boolean);
      const artTrack = tracks.find(t => t.artwork);

      const card = document.createElement('div');
      card.className = 'playlist-card';
      card.dataset.id = pl.id;
      card.setAttribute('tabindex', '0');
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Playlist: ${pl.name}`);

      card.innerHTML = `
        <div class="playlist-card__art">
          <div class="playlist-card__art-inner">
            ${artTrack
              ? `<img src="${artTrack.artwork}" alt="" />`
              : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`}
          </div>
        </div>
        <div class="playlist-card__body">
          <p class="playlist-card__name">${escHtml(pl.name)}</p>
          <p class="playlist-card__count">${pl.trackIds.length} track${pl.trackIds.length !== 1 ? 's' : ''}</p>
        </div>
      `;

      grid.appendChild(card);
    });
  };

  const renderSidebarPlaylists = (playlists, currentId) => {
    const nav = $('playlistNav');
    nav.innerHTML = '';

    playlists.forEach(pl => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.className = `playlist-nav-item${pl.id === currentId ? ' active' : ''}`;
      btn.dataset.id = pl.id;
      btn.setAttribute('aria-label', `Playlist: ${pl.name}`);
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        ${escHtml(pl.name)}
      `;
      li.appendChild(btn);
      nav.appendChild(li);
    });
  };

  const renderPlaylistDetail = (pl, tracks) => {
    $('playlistDetailName').textContent = pl.name;
    $('playlistDetailCount').textContent = `${tracks.length} track${tracks.length !== 1 ? 's' : ''}`;

    const artTrack = tracks.find(t => t.artwork);
    const artEl = $('playlistDetailArt');
    if (artTrack) {
      artEl.innerHTML = `<img src="${artTrack.artwork}" alt="" />`;
    } else {
      artEl.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`;
    }

    const list = $('playlistTrackList');
    list.innerHTML = '';
    tracks.forEach((track, i) => {
      const li = createTrackItem(track, i, { playlist: pl.id, draggable: true });
      list.appendChild(li);
    });
  };

  /* ─── History rendering ──────────────────────────── */
  const renderHistory = (history) => {
    const list = $('historyList');
    const empty = $('historyEmpty');
    list.innerHTML = '';

    if (!history.length) { empty.style.display = ''; return; }
    empty.style.display = 'none';

    history.forEach((entry, i) => {
      const li = document.createElement('li');
      li.className = 'track-item';
      li.dataset.id = entry.id;
      const time = new Date(entry.playedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      li.innerHTML = `
        <div class="track-item__num"><span class="track-item__num-txt">${i + 1}</span></div>
        <div class="track-item__main">
          <div class="track-thumb">
            ${entry.artwork
              ? `<img src="${entry.artwork}" alt="" loading="lazy" />`
              : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`}
          </div>
          <div class="track-info">
            <p class="track-title-text">${escHtml(entry.title || 'Unknown')}</p>
            <p class="track-album-text">${escHtml(entry.artist || '—')}</p>
          </div>
        </div>
        <span class="track-artist-text">${escHtml(entry.artist || '—')}</span>
        <span class="track-album-col">${time}</span>
        <span class="track-duration"></span>
      `;
      list.appendChild(li);
    });
  };

  /* ─── Add to playlist modal ──────────────────────── */
  const showAddToPlaylist = (trackId, playlists, onAdd, onCreate) => {
    const list = $('playlistPickList');
    list.innerHTML = '';

    playlists.forEach(pl => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.className = 'playlist-pick-item';
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        ${escHtml(pl.name)}
        <span style="margin-left:auto;font-size:0.72rem;color:var(--text-muted)">${pl.trackIds.length} tracks</span>
      `;
      btn.addEventListener('click', () => { onAdd(pl.id, trackId); closeModal(); });
      li.appendChild(btn);
      list.appendChild(li);
    });

    $('createFromAdd').onclick = () => { closeModal(); onCreate(trackId); };
    openModal('addToPlaylistModal');
  };

  /* ─── View switching ─────────────────────────────── */
  const switchView = (viewName) => {
    $$('.view').forEach(v => v.classList.add('hidden'));
    $$('.nav-item').forEach(n => n.classList.remove('active'));

    const target = document.getElementById(`view-${viewName}`);
    const navBtn = document.querySelector(`[data-view="${viewName}"]`);

    if (target) target.classList.remove('hidden');
    if (navBtn) navBtn.classList.add('active');

    const titles = { library: 'Library', playlists: 'Playlists', history: 'History', about: 'About' };
    const topbarTitle = $('topbarTitle');
    if (topbarTitle) topbarTitle.textContent = titles[viewName] || viewName;
  };

  /* ─── Likes ───────────────────────────────────────── */
  const updateLikeUI = (trackId, likes) => {
    const isLiked = likes.includes(trackId);
    [$('likeBtn'), $('likeBtnMini')].forEach(btn => {
      if (!btn) return;
      btn.classList.toggle('liked', isLiked);
      btn.setAttribute('aria-pressed', isLiked);
    });
  };

  return {
    toast,
    openModal,
    closeModal,
    formatTime,
    formatDuration,
    createTrackItem,
    renderLibrary,
    updateNowPlaying,
    updatePlayState,
    updateProgress,
    updateVolume,
    updateShuffle,
    updateRepeat,
    updateSpeed,
    renderPlaylistGrid,
    renderSidebarPlaylists,
    renderPlaylistDetail,
    renderHistory,
    showAddToPlaylist,
    switchView,
    updateLikeUI,
    escHtml,
    $,
    $$,
  };
})();
