/**
 * Interactive HUD & Controls UI Manager
 * Connects DOM controls (play/pause, time acceleration slider, presets, toggles,
 * planet rail, info drawer, and floating 3D labels) to the simulation state.
 */

window.SolarUI = class SolarUI {
  constructor(solarScene, solarControls, callbacks) {
    this.scene = solarScene;
    this.controls = solarControls;
    this.callbacks = callbacks;

    this.labelsLayer = document.getElementById('labels-layer');
    this.planetRail = document.getElementById('planet-rail');
    this.infoPanel = document.getElementById('info-panel');
    this.playBtn = document.getElementById('btn-play-pause');
    this.speedSlider = document.getElementById('speed-slider');
    this.speedValue = document.getElementById('speed-value');
    this.simDateEl = document.getElementById('sim-date');
    this.fpsEl = document.getElementById('fps-value');
    this.focusStatusEl = document.getElementById('focus-status');
    this.tourBtn = document.getElementById('toggle-tour');

    this.labelElements = new Map();
    this.railButtons = new Map();
    this.labelsVisible = true;
    this.selectedId = null;

    this._buildLabelsAndRail();
    this._bindControls();
  }

  _buildLabelsAndRail() {
    this.scene.bodies.forEach((body) => {
      const d = body.data;

      // Floating 3D-projected label
      const label = document.createElement('button');
      label.type = 'button';
      label.className = 'planet-label';
      label.innerHTML = `<span class="dot" style="background:${d.swatch}"></span>${d.name}`;
      label.addEventListener('click', (e) => {
        e.stopPropagation();
        this.selectBody(d.id);
      });
      this.labelsLayer.appendChild(label);
      this.labelElements.set(d.id, label);

      // Left quick-select rail button
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rail-btn';
      btn.innerHTML = `<span class="rail-swatch" style="background:${d.swatch}; color:${d.swatch}"></span><span>${d.name}</span>`;
      btn.addEventListener('click', () => this.selectBody(d.id));
      this.planetRail.appendChild(btn);
      this.railButtons.set(d.id, btn);
    });
  }

  _bindControls() {
    // Play / Pause
    this.playBtn.addEventListener('click', () => {
      this.callbacks.onTogglePause();
    });

    // Speed slider (logarithmic feel mapped 0 -> 100)
    this.speedSlider.addEventListener('input', () => {
      const val = parseFloat(this.speedSlider.value);
      const speed = this._sliderToSpeed(val);
      this.callbacks.onSpeedChange(speed);
      this._updatePresetActive(speed);
    });

    // Preset speed pills
    document.querySelectorAll('[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const speed = parseFloat(btn.dataset.speed);
        this.setSpeedUI(speed);
        this.callbacks.onSpeedChange(speed);
      });
    });

    // Toggle Orbits
    const orbitsBtn = document.getElementById('toggle-orbits');
    orbitsBtn.addEventListener('click', () => {
      const active = orbitsBtn.classList.toggle('active');
      this.scene.setOrbitsVisible(active);
    });

    // Toggle Labels
    const labelsBtn = document.getElementById('toggle-labels');
    labelsBtn.addEventListener('click', () => {
      this.labelsVisible = labelsBtn.classList.toggle('active');
      this.labelsLayer.style.display = this.labelsVisible ? 'block' : 'none';
    });

    // Toggle Asteroid Belt
    const beltBtn = document.getElementById('toggle-belt');
    beltBtn.addEventListener('click', () => {
      const active = beltBtn.classList.toggle('active');
      this.scene.setAsteroidsVisible(active);
    });

    // Cinematic Tour toggle
    if (this.tourBtn) {
      this.tourBtn.addEventListener('click', () => {
        const active = this.callbacks.onToggleTour();
        this.setTourUI(active);
      });
    }

    // Reset Camera
    document.getElementById('btn-reset-view').addEventListener('click', () => {
      if (this.callbacks.onStopTour) this.callbacks.onStopTour();
      this.clearSelection();
      this.controls.resetView();
    });

    // Info Drawer actions
    document.getElementById('btn-close-info').addEventListener('click', () => {
      this.infoPanel.classList.remove('open');
    });

    document.getElementById('btn-prev-planet').addEventListener('click', () => {
      this._stepSelection(-1);
    });

    document.getElementById('btn-next-planet').addEventListener('click', () => {
      this._stepSelection(1);
    });

    document.getElementById('btn-overview').addEventListener('click', () => {
      this.clearSelection();
      this.controls.resetView();
    });

    // Keyboard shortcuts
    window.addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        this.callbacks.onTogglePause();
      } else if (e.key === 'r' || e.key === 'R') {
        this.clearSelection();
        this.controls.resetView();
      } else if (e.key === 'Escape') {
        this.infoPanel.classList.remove('open');
      } else if (e.key === 'ArrowRight') {
        this._stepSelection(1);
      } else if (e.key === 'ArrowLeft') {
        this._stepSelection(-1);
      } else if (e.key === 't' || e.key === 'T') {
        const active = this.callbacks.onToggleTour();
        this.setTourUI(active);
      }
    });
  }

  _sliderToSpeed(sliderVal) {
    // 0..100 mapped smoothly to 0.1x .. 300x days/sec scale
    const minLog = Math.log10(0.1);
    const maxLog = Math.log10(300);
    const t = sliderVal / 100;
    return Math.pow(10, minLog + t * (maxLog - minLog));
  }

  _speedToSlider(speed) {
    const minLog = Math.log10(0.1);
    const maxLog = Math.log10(300);
    const clamped = Math.max(0.1, Math.min(300, speed));
    return ((Math.log10(clamped) - minLog) / (maxLog - minLog)) * 100;
  }

  setSpeedUI(speed) {
    this.speedSlider.value = this._speedToSlider(speed).toFixed(1);
    this.speedValue.textContent = speed < 10 ? `${speed.toFixed(1)}×` : `${Math.round(speed)}×`;
    this._updatePresetActive(speed);
  }

  _updatePresetActive(speed) {
    document.querySelectorAll('[data-speed]').forEach((btn) => {
      const target = parseFloat(btn.dataset.speed);
      btn.classList.toggle('active', Math.abs(speed - target) / target < 0.08);
    });
  }

  setTourUI(active) {
    if (this.tourBtn) this.tourBtn.classList.toggle('active', active);
  }

  setPausedUI(paused) {
    this.playBtn.setAttribute('aria-label', paused ? 'Resume simulation' : 'Pause simulation');
    this.playBtn.title = paused ? 'Resume (Space)' : 'Pause (Space)';
    this.playBtn.innerHTML = paused
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>';
  }

  selectBody(id) {
    const body = this.scene.getBodyById(id);
    if (!body) return;
    this.selectedId = id;

    const d = body.data;
    const focusDist =
      d.id === 'sun'
        ? d.visualRadius * 3.8
        : d.rings
          ? d.rings.outerRadius * 2.5
          : Math.max(d.visualRadius * 4.2, 6.2);

    this.controls.focusOn(body.planetGroup, focusDist);
    this._populateInfoPanel(d);
    this.infoPanel.classList.add('open');

    this.railButtons.forEach((btn, key) => btn.classList.toggle('active', key === id));
    this.labelElements.forEach((el, key) => el.classList.toggle('active', key === id));
    if (this.focusStatusEl) this.focusStatusEl.textContent = d.name;
  }

  clearSelection() {
    this.selectedId = null;
    this.infoPanel.classList.remove('open');
    this.railButtons.forEach((btn) => btn.classList.remove('active'));
    this.labelElements.forEach((el) => el.classList.remove('active'));
    if (this.focusStatusEl) this.focusStatusEl.textContent = 'System';
  }

  _stepSelection(delta) {
    const list = this.scene.bodies;
    const curIdx = this.selectedId ? list.findIndex((b) => b.data.id === this.selectedId) : -1;
    const nextIdx = (curIdx + delta + list.length) % list.length;
    this.selectBody(list[nextIdx].data.id);
  }

  _populateInfoPanel(d) {
    document.getElementById('info-class').textContent = d.classification;
    document.getElementById('info-swatch').style.background = d.swatch;
    document.getElementById('info-name').textContent = d.name;
    document.getElementById('info-distance').textContent = d.distanceLabel;
    document.getElementById('info-description').textContent = d.description;
    document.getElementById('info-highlight').textContent = d.highlight;

    const metrics = [
      { label: 'Diameter', value: d.diameter },
      { label: 'Orbital Period', value: d.orbitalPeriod },
      { label: 'Rotation Period', value: d.rotationPeriod },
      { label: 'Orbital Speed', value: d.velocity },
      { label: 'Surface Gravity', value: d.gravity },
      { label: 'Temperature', value: d.temperature },
      { label: 'Axial Tilt', value: `${d.axialTiltDeg}°` },
      { label: 'Moons', value: d.moons },
    ];

    const grid = document.getElementById('info-metrics');
    grid.innerHTML = metrics
      .map(
        (m) => `
      <div class="metric-box">
        <div class="metric-label">${m.label}</div>
        <div class="metric-value">${m.value}</div>
      </div>`
      )
      .join('');
  }

  updateLabels() {
    if (!this.labelsVisible) return;
    this.scene.bodies.forEach((body) => {
      const el = this.labelElements.get(body.data.id);
      if (!el) return;
      const p = this.scene.projectBodyToScreen(body);
      if (!p.visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
      } else {
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -140%)`;
      }
    });
  }

  updateTelemetry(simDate, fps) {
    if (this.simDateEl) {
      this.simDateEl.textContent = simDate.toISOString().slice(0, 10);
    }
    if (this.fpsEl && fps > 0) {
      this.fpsEl.textContent = `${Math.round(fps)}`;
    }
  }
};
