/**
 * OBIUX Player Module
 * Core audio engine using HTML5 Audio + Web Audio API
 */

const ObiuxPlayer = (() => {
  /* ─── State ──────────────────────────────────────── */
  let audioEl = null;
  let audioCtx = null;
  let sourceNode = null;
  let gainNode = null;

  let tracks = [];
  let currentIndex = -1;
  let isPlaying = false;
  let shuffle = false;
  let repeatMode = 'none'; // 'none' | 'one' | 'all'
  let volume = 0.8;
  let isMuted = false;
  let speed = 1;
  let shuffleHistory = [];
  let sleepTimer = null;
  let sleepEnd = null;

  const listeners = {};

  /* ─── Event system ───────────────────────────────── */
  const emit = (event, data) => {
    (listeners[event] || []).forEach(fn => fn(data));
  };

  const on = (event, fn) => {
    if (!listeners[event]) listeners[event] = [];
    listeners[event].push(fn);
  };

  /* ─── Init ───────────────────────────────────────── */
  const init = (audioElement) => {
    audioEl = audioElement;

    // Wire up audio element events
    audioEl.addEventListener('timeupdate', onTimeUpdate);
    audioEl.addEventListener('ended', onEnded);
    audioEl.addEventListener('loadedmetadata', onMetadata);
    audioEl.addEventListener('error', onError);
    audioEl.addEventListener('waiting', () => emit('buffering', true));
    audioEl.addEventListener('canplay', () => emit('buffering', false));
    audioEl.addEventListener('play', () => { isPlaying = true; emit('statechange', getState()); });
    audioEl.addEventListener('pause', () => { isPlaying = false; emit('statechange', getState()); });

    // Set initial volume
    audioEl.volume = volume;
  };

  /* ─── Web Audio API setup ─────────────────────────── */
  const ensureAudioContext = () => {
    if (audioCtx) return;
    try {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      sourceNode = audioCtx.createMediaElementSource(audioEl);
      gainNode = audioCtx.createGain();
      gainNode.gain.value = 1;
      sourceNode.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      emit('audioContextReady', { audioCtx, sourceNode, gainNode });
    } catch(e) {
      console.warn('Web Audio API not available:', e);
    }
  };

  const resumeContext = () => {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  };

  /* ─── Track management ────────────────────────────── */
  const setTracks = (newTracks) => {
    tracks = newTracks;
    emit('tracksChanged', tracks);
  };

  const addTrack = (track) => {
    tracks.push(track);
    emit('tracksChanged', tracks);
    emit('trackAdded', track);
  };

  const addTracks = (newTracks) => {
    tracks.push(...newTracks);
    emit('tracksChanged', tracks);
    emit('tracksAdded', newTracks);
  };

  const removeTrack = (id) => {
    const idx = tracks.findIndex(t => t.id === id);
    if (idx === -1) return;

    // Revoke blob URL if local
    if (tracks[idx].blobUrl) {
      URL.revokeObjectURL(tracks[idx].blobUrl);
    }

    if (currentIndex === idx) {
      pause();
      audioEl.src = '';
      currentIndex = -1;
      emit('trackChange', null);
    } else if (currentIndex > idx) {
      currentIndex--;
    }

    tracks.splice(idx, 1);
    emit('tracksChanged', tracks);
  };

  /* ─── Playback ────────────────────────────────────── */
  const loadTrack = async (index, autoPlay = true) => {
    if (index < 0 || index >= tracks.length) return;

    ensureAudioContext();
    resumeContext();

    currentIndex = index;
    const track = tracks[index];

    // Resolve URL
    let src = track.url || track.blobUrl;

    // If local file, try to get from IDB
    if (!src && track.id) {
      const blob = await ObiuxStorage.getTrackBlob(track.id);
      if (blob) {
        src = URL.createObjectURL(blob);
        track.blobUrl = src;
      }
    }

    if (!src) {
      emit('error', 'Cannot load track — source not found.');
      return;
    }

    audioEl.src = src;
    audioEl.playbackRate = speed;
    audioEl.load();

    // Load artwork
    let artwork = track.artwork;
    if (!artwork && track.id) {
      artwork = await ObiuxStorage.getArtwork(track.id);
      if (artwork) track.artwork = artwork;
    }

    emit('trackChange', { ...track, resolvedArt: artwork });
    updateMediaSession(track, artwork);

    if (autoPlay) {
      const playPromise = audioEl.play();
      if (playPromise) playPromise.catch(() => {});
    }

    // Save session
    ObiuxStorage.saveSession({ trackId: track.id, position: 0, playlistId: null });
  };

  const play = () => {
    if (!audioEl.src) {
      if (tracks.length) loadTrack(0);
      return;
    }
    ensureAudioContext();
    resumeContext();
    const p = audioEl.play();
    if (p) p.catch(() => {});
  };

  const pause = () => {
    audioEl.pause();
  };

  const togglePlayPause = () => {
    if (isPlaying) pause(); else play();
  };

  const stop = () => {
    pause();
    audioEl.currentTime = 0;
    isPlaying = false;
    emit('statechange', getState());
  };

  const next = () => {
    if (!tracks.length) return;

    if (shuffle) {
      let nextIdx;
      do { nextIdx = Math.floor(Math.random() * tracks.length); }
      while (tracks.length > 1 && nextIdx === currentIndex);
      shuffleHistory.push(currentIndex);
      loadTrack(nextIdx);
    } else {
      const nextIdx = currentIndex + 1;
      if (nextIdx >= tracks.length) {
        if (repeatMode === 'all') loadTrack(0);
        else { stop(); emit('queueEnd', null); }
      } else {
        loadTrack(nextIdx);
      }
    }
  };

  const prev = () => {
    if (!tracks.length) return;

    // If more than 3s in, restart current
    if (audioEl.currentTime > 3) {
      audioEl.currentTime = 0;
      return;
    }

    if (shuffle && shuffleHistory.length) {
      loadTrack(shuffleHistory.pop());
    } else {
      const prevIdx = currentIndex - 1;
      if (prevIdx < 0) {
        if (repeatMode === 'all') loadTrack(tracks.length - 1);
        else audioEl.currentTime = 0;
      } else {
        loadTrack(prevIdx);
      }
    }
  };

  const seekTo = (ratio) => {
    if (!audioEl.duration) return;
    audioEl.currentTime = ratio * audioEl.duration;
  };

  const setVolume = (val) => {
    volume = Math.max(0, Math.min(1, val));
    audioEl.volume = isMuted ? 0 : volume;
    emit('volumeChange', { volume, muted: isMuted });
  };

  const toggleMute = () => {
    isMuted = !isMuted;
    audioEl.volume = isMuted ? 0 : volume;
    emit('volumeChange', { volume, muted: isMuted });
  };

  const setSpeed = (val) => {
    speed = val;
    audioEl.playbackRate = val;
    emit('speedChange', val);
  };

  const toggleShuffle = () => {
    shuffle = !shuffle;
    shuffleHistory = [];
    emit('shuffleChange', shuffle);
  };

  const cycleRepeat = () => {
    const modes = ['none', 'all', 'one'];
    repeatMode = modes[(modes.indexOf(repeatMode) + 1) % modes.length];
    emit('repeatChange', repeatMode);
  };

  /* ─── Audio events ────────────────────────────────── */
  const onTimeUpdate = () => {
    const current = audioEl.currentTime;
    const duration = audioEl.duration || 0;
    emit('timeupdate', { current, duration, ratio: duration ? current / duration : 0 });

    // Save session periodically
    if (Math.floor(current) % 10 === 0 && tracks[currentIndex]) {
      ObiuxStorage.saveSession({ trackId: tracks[currentIndex].id, position: current });
    }
  };

  const onEnded = () => {
    if (repeatMode === 'one') {
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {});
    } else {
      next();
    }

    // Add to history
    if (tracks[currentIndex]) addToHistory(tracks[currentIndex]);
  };

  const onMetadata = () => {
    emit('durationChange', audioEl.duration);
  };

  const onError = () => {
    emit('error', 'Playback error. The file may be unsupported or unavailable.');
  };

  /* ─── Sleep Timer ─────────────────────────────────── */
  const setSleepTimer = (minutes) => {
    clearSleepTimer();
    sleepEnd = Date.now() + minutes * 60 * 1000;
    sleepTimer = setInterval(() => {
      const remaining = sleepEnd - Date.now();
      emit('sleepTick', remaining);
      if (remaining <= 0) {
        pause();
        clearSleepTimer();
        emit('sleepDone', null);
      }
    }, 1000);
    emit('sleepSet', { minutes, end: sleepEnd });
  };

  const clearSleepTimer = () => {
    if (sleepTimer) { clearInterval(sleepTimer); sleepTimer = null; }
    sleepEnd = null;
    emit('sleepCleared', null);
  };

  /* ─── History ─────────────────────────────────────── */
  const addToHistory = (track) => {
    const history = ObiuxStorage.getHistory();
    const entry = { id: track.id, title: track.title, artist: track.artist, artwork: track.artwork, playedAt: Date.now() };
    const existing = history.findIndex(h => h.id === track.id);
    if (existing !== -1) history.splice(existing, 1);
    history.unshift(entry);
    ObiuxStorage.saveHistory(history.slice(0, 100));
    emit('historyUpdated', ObiuxStorage.getHistory());
  };

  /* ─── Media Session API ───────────────────────────── */
  const updateMediaSession = (track, artwork) => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title || 'Unknown',
      artist: track.artist || 'Unknown Artist',
      album: track.album || '',
      artwork: artwork ? [{ src: artwork, sizes: '512x512', type: 'image/jpeg' }] : []
    });
    navigator.mediaSession.setActionHandler('play', play);
    navigator.mediaSession.setActionHandler('pause', pause);
    navigator.mediaSession.setActionHandler('nexttrack', next);
    navigator.mediaSession.setActionHandler('previoustrack', prev);
    navigator.mediaSession.setActionHandler('seekto', (d) => { if (d.seekTime) audioEl.currentTime = d.seekTime; });
  };

  /* ─── State ───────────────────────────────────────── */
  const getState = () => ({
    isPlaying,
    currentIndex,
    track: tracks[currentIndex] || null,
    shuffle,
    repeatMode,
    volume,
    isMuted,
    speed,
    tracks,
  });

  const getCurrentTrack = () => tracks[currentIndex] || null;

  /* ─── Public API ──────────────────────────────────── */
  return {
    init,
    on,
    setTracks,
    addTrack,
    addTracks,
    removeTrack,
    loadTrack,
    play,
    pause,
    togglePlayPause,
    stop,
    next,
    prev,
    seekTo,
    setVolume,
    toggleMute,
    setSpeed,
    toggleShuffle,
    cycleRepeat,
    setSleepTimer,
    clearSleepTimer,
    getState,
    getCurrentTrack,
    getAudioContext: () => audioCtx,
    getGainNode: () => gainNode,
    get currentIndex() { return currentIndex; },
    get tracks() { return tracks; },
    get isPlaying() { return isPlaying; },
    get shuffle() { return shuffle; },
    get repeatMode() { return repeatMode; },
    get volume() { return volume; },
    get isMuted() { return isMuted; },
    get speed() { return speed; },
  };
})();
