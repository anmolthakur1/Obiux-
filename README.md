# OBIUX — Premium Audio Player
### by Obi Enterprises

> *Premium Audio. Reimagined.*

---

## Overview

Obiux is a production-grade web audio player built with pure HTML5, CSS3, and vanilla JavaScript. It delivers a fast, elegant, and powerful music listening experience — directly in your browser, with zero dependencies and no installation required.

---

## Features

### Core Playback
- **Multi-format support**: MP3, WAV, FLAC, OGG, AAC, M4A
- **Full playback controls**: Play, pause, next, previous, seek, stop
- **Volume control** with mute toggle and drag bar
- **Playback speed**: 0.5× to 2× adjustable
- **Repeat modes**: None, Repeat All, Repeat One
- **Shuffle playback** with history-aware back navigation

### Audio Processing (Web Audio API)
- **9-band parametric equalizer** with vertical sliders
- **8 EQ presets**: Flat, Bass Boost, Vocal, Treble, Classical, Electronic, Rock, Jazz
- **Real-time visualizer**: Spectrum bars, waveform, circular animation

### Library & Playlists
- **Drag-and-drop file import** (MP3, WAV, FLAC, OGG, AAC)
- **Multi-file batch import** 
- **URL streaming** — import any direct audio URL
- **ID3 metadata extraction**: Title, artist, album, artwork
- **Playlist creation, renaming, deletion**
- **Drag-and-drop playlist reordering**
- **Track sorting**: Date Added, Title, Artist, Duration
- **Fast search** across title, artist, and album

### Productivity
- **Sleep timer**: 5, 10, 15, 30, 45, 60 minutes
- **Mini player** mode — compact floating UI
- **Play history** — last 100 played tracks
- **Like/favourite** tracks
- **Session resume** — picks up where you left off

### Platform Integration
- **Media Session API**: Lock-screen controls, media notifications
- **Progressive Web App**: Install on desktop or mobile
- **Service Worker**: Offline support for app shell
- **IndexedDB**: Stores audio blobs persistently
- **LocalStorage**: Preferences, playlists, history

### Design & UX
- **Dark and Light themes** with smooth transitions
- **Fully responsive**: Desktop, tablet, mobile
- **Keyboard navigation** with full shortcut support
- **ARIA labels** and screen-reader accessibility
- **Animated splash screen** with branded logo
- **Cormorant Garamond + Syne** typography pair

---

## Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `Space` | Play / Pause |
| `←` | Seek back 5s |
| `→` | Seek forward 5s |
| `Shift + ←` | Previous track |
| `Shift + →` | Next track |
| `↑` | Volume up |
| `↓` | Volume down |
| `M` | Mute toggle |
| `S` | Shuffle toggle |
| `R` | Cycle repeat mode |
| `L` | Like/unlike track |
| `F` | Mini player toggle |
| `Esc` | Close modal |

---

## File Structure

```
obiux/
├── index.html          # Main HTML — app shell + all views
├── manifest.json       # PWA manifest
├── sw.js               # Service worker (offline caching)
├── css/
│   └── style.css       # Complete stylesheet with CSS variables
└── js/
    ├── storage.js      # LocalStorage + IndexedDB persistence
    ├── player.js       # HTML5 Audio + Web Audio API engine
    ├── equalizer.js    # Multi-band EQ module
    ├── visualizer.js   # Real-time audio visualizer
    ├── playlist.js     # Playlist CRUD & management
    ├── ui.js           # DOM rendering & UI state
    └── app.js          # Main orchestrator & event wiring
```

---

## Running Locally

Obiux requires a web server due to service worker and IndexedDB requirements.

### Option 1 — Python (built-in)
```bash
cd obiux
python3 -m http.server 8080
# Open http://localhost:8080
```

### Option 2 — Node.js (npx)
```bash
cd obiux
npx serve .
# or
npx http-server . -p 8080
```

### Option 3 — VS Code Live Server
Install the "Live Server" extension, right-click `index.html` → Open with Live Server.

---

## Deployment

Obiux is a static web app — deploy to any static hosting provider:

- **Netlify**: Drag the `obiux/` folder into [netlify.com/drop](https://app.netlify.com/drop)
- **Vercel**: `npx vercel obiux/`
- **GitHub Pages**: Push to a repo, enable Pages in settings
- **Cloudflare Pages**: Connect repo or use `wrangler pages publish obiux/`

For HTTPS (required for PWA install + service worker):
- All major hosting providers above provide free HTTPS automatically.

---

## Browser Support

| Browser | Status |
|---------|--------|
| Chrome 88+ | ✅ Full support |
| Edge 88+ | ✅ Full support |
| Firefox 85+ | ✅ Full support |
| Safari 14+ | ✅ Full support |
| iOS Safari 14+ | ✅ Full support |

> **Note**: FLAC playback availability depends on browser codec support.

---

## Audio Format Support

| Format | Chrome | Firefox | Safari | Edge |
|--------|--------|---------|--------|------|
| MP3 | ✅ | ✅ | ✅ | ✅ |
| WAV | ✅ | ✅ | ✅ | ✅ |
| OGG | ✅ | ✅ | ❌ | ✅ |
| AAC/M4A | ✅ | ⚠️ | ✅ | ✅ |
| FLAC | ✅ | ✅ | ✅ | ✅ |

---

## Privacy

Obiux processes all audio entirely within your browser. No audio data is ever uploaded or transmitted to any server. Metadata and preferences are stored locally on your device using IndexedDB and LocalStorage.

---

## License

© 2024 Obi Enterprises. All rights reserved.

Obiux is proprietary software developed by Obi Enterprises.
