/**
 * OBIUX Equalizer Module
 * Multi-band parametric EQ using Web Audio API BiquadFilterNode
 */

const ObiuxEQ = (() => {
  const BANDS = [
    { freq: 60,   label: '60',   type: 'lowshelf'  },
    { freq: 170,  label: '170',  type: 'peaking'   },
    { freq: 310,  label: '310',  type: 'peaking'   },
    { freq: 600,  label: '600',  type: 'peaking'   },
    { freq: 1000, label: '1K',   type: 'peaking'   },
    { freq: 3000, label: '3K',   type: 'peaking'   },
    { freq: 6000, label: '6K',   type: 'peaking'   },
    { freq: 12000,label: '12K',  type: 'peaking'   },
    { freq: 16000,label: '16K',  type: 'highshelf' },
  ];

  const PRESETS = {
    flat:       [  0,  0,  0,  0,  0,  0,  0,  0,  0 ],
    bass:       [  8,  6,  4,  1,  0,  0, -1, -2, -2 ],
    vocal:      [ -2, -1,  0,  3,  5,  4,  2,  0, -1 ],
    treble:     [ -2, -2, -1,  0,  1,  3,  5,  7,  8 ],
    classical:  [  4,  3,  2,  0, -1, -1,  0,  2,  3 ],
    electronic: [  5,  4,  1, -1, -2,  2,  4,  4,  5 ],
    rock:       [  4,  2,  0, -2, -1,  1,  3,  4,  4 ],
    jazz:       [  3,  2,  0,  1,  2,  1,  0,  1,  2 ],
  };

  let filters = [];
  let connected = false;
  let currentPreset = 'flat';

  /* ─── Setup ──────────────────────────────────────── */
  const setup = (audioCtx, sourceNode, destinationNode) => {
    if (connected) return;

    // Create filter chain
    filters = BANDS.map(band => {
      const filter = audioCtx.createBiquadFilter();
      filter.type = band.type;
      filter.frequency.value = band.freq;
      filter.Q.value = 1.2;
      filter.gain.value = 0;
      return filter;
    });

    // Chain: source → filter1 → filter2 → ... → destination
    let prev = sourceNode;
    filters.forEach(f => { prev.disconnect(); prev.connect(f); prev = f; });
    filters[filters.length - 1].connect(destinationNode);

    connected = true;

    // Load saved EQ state
    const prefs = ObiuxStorage.getPrefs();
    if (prefs.eqBands) {
      applyBands(prefs.eqBands);
    }
    if (prefs.eqPreset) {
      currentPreset = prefs.eqPreset;
    }
  };

  /* ─── Band control ───────────────────────────────── */
  const setBand = (index, gain) => {
    if (!filters[index]) return;
    filters[index].gain.value = gain;
    saveBands();
  };

  const getBands = () => filters.map(f => f.gain.value);

  const applyBands = (gains) => {
    gains.forEach((g, i) => { if (filters[i]) filters[i].gain.value = g; });
  };

  const applyPreset = (name) => {
    const gains = PRESETS[name] || PRESETS.flat;
    applyBands(gains);
    currentPreset = name;
    saveBands();
  };

  const saveBands = () => {
    const prefs = ObiuxStorage.getPrefs();
    prefs.eqBands = getBands();
    prefs.eqPreset = currentPreset;
    ObiuxStorage.savePrefs(prefs);
  };

  /* ─── UI builder ─────────────────────────────────── */
  const buildUI = (container) => {
    container.innerHTML = '';
    BANDS.forEach((band, i) => {
      const wrapper = document.createElement('div');
      wrapper.className = 'eq-band';

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.className = 'eq-band__slider';
      slider.min = -12;
      slider.max = 12;
      slider.step = 0.5;
      slider.value = filters[i] ? filters[i].gain.value : 0;
      slider.setAttribute('aria-label', `${band.label} Hz`);
      slider.addEventListener('input', () => {
        setBand(i, parseFloat(slider.value));
        document.getElementById('eqPreset').value = 'flat';
        currentPreset = 'flat';
      });

      const label = document.createElement('span');
      label.className = 'eq-band__label';
      label.textContent = band.label;

      wrapper.appendChild(slider);
      wrapper.appendChild(label);
      container.appendChild(wrapper);
    });
  };

  const updateSliders = () => {
    const sliders = document.querySelectorAll('.eq-band__slider');
    sliders.forEach((sl, i) => {
      if (filters[i]) sl.value = filters[i].gain.value;
    });
  };

  return {
    setup,
    setBand,
    getBands,
    applyPreset,
    buildUI,
    updateSliders,
    get presets() { return Object.keys(PRESETS); },
    get currentPreset() { return currentPreset; },
    BANDS,
  };
})();
