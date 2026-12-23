/**
 * Solar System Simulation Entry Point
 * Orchestrates SolarScene, SolarControls, and SolarUI with a delta-clamped animation loop.
 */

(function () {
  function init() {
    const container = document.getElementById('canvas-container');
    if (!container || typeof THREE === 'undefined') {
      console.error('Three.js or canvas container unavailable.');
      return;
    }

    const solarScene = new window.SolarScene(container);
    const controls = new window.SolarControls(solarScene.camera, solarScene.renderer.domElement);

    const state = {
      paused: false,
      timeScale: 10, // simulation days per real second at 10x
      tourActive: false,
      tourTimer: 0,
      tourIndex: 0,
      simDate: new Date(Date.UTC(2026, 11, 19)),
      lastFrameTime: performance.now(),
      fpsAccum: 0,
      fpsFrames: 0,
      fpsDisplay: 60,
    };

    const ui = new window.SolarUI(solarScene, controls, {
      onTogglePause: () => {
        state.paused = !state.paused;
        ui.setPausedUI(state.paused);
      },
      onSpeedChange: (speed) => {
        state.timeScale = speed;
        ui.setSpeedUI(speed);
      },
      onToggleTour: () => {
        state.tourActive = !state.tourActive;
        if (state.tourActive) {
          state.tourTimer = 0;
          state.tourIndex = 0;
          const first = solarScene.bodies[0];
          if (first) ui.selectBody(first.data.id);
        }
        return state.tourActive;
      },
      onStopTour: () => {
        state.tourActive = false;
        ui.setTourUI(false);
      },
    });

    ui.setSpeedUI(state.timeScale);
    ui.setPausedUI(state.paused);

    // Click raycasting (distinguished from orbit drag)
    solarScene.renderer.domElement.addEventListener('pointerup', (e) => {
      if (controls.hasMoved) return;
      const picked = solarScene.pickBody(e.clientX, e.clientY);
      if (picked) {
        ui.selectBody(picked.data.id);
      }
    });

    // Double-click background to reset overview
    solarScene.renderer.domElement.addEventListener('dblclick', () => {
      ui.clearSelection();
      controls.resetView();
    });

    // Responsive resize
    window.addEventListener('resize', () => {
      solarScene.resize();
    });

    // Hide loader gracefully once first frame builds
    const loader = document.getElementById('loader');
    if (loader) {
      setTimeout(() => loader.classList.add('hidden'), 280);
    }

    // Fade interaction hint after a few seconds
    const hint = document.getElementById('hint-toast');
    if (hint) {
      setTimeout(() => {
        hint.style.opacity = '0';
      }, 6500);
    }

    // Main animation loop
    function animate(now) {
      requestAnimationFrame(animate);
      const dtReal = Math.min((now - state.lastFrameTime) / 1000, 0.05);
      state.lastFrameTime = now;

      // FPS sampling
      state.fpsAccum += dtReal;
      state.fpsFrames += 1;
      if (state.fpsAccum >= 0.45) {
        state.fpsDisplay = state.fpsFrames / state.fpsAccum;
        state.fpsAccum = 0;
        state.fpsFrames = 0;
      }

      const dtSimDays = state.paused ? 0 : dtReal * state.timeScale;
      if (dtSimDays > 0) {
        state.simDate = new Date(state.simDate.getTime() + dtSimDays * 86400000);
      }

      // Smooth cinematic fly-through tour
      if (state.tourActive && !controls._isDragging) {
        state.tourTimer += dtReal;
        controls.desired.theta += dtReal * 0.22;
        if (state.tourTimer >= 6.5) {
          state.tourTimer = 0;
          state.tourIndex = (state.tourIndex + 1) % solarScene.bodies.length;
          const targetBody = solarScene.bodies[state.tourIndex];
          if (targetBody) ui.selectBody(targetBody.data.id);
        }
      } else if (state.tourActive && controls._isDragging) {
        state.tourActive = false;
        ui.setTourUI(false);
      }

      solarScene.update(dtSimDays, now * 0.001);
      controls.update(false);
      solarScene.render();
      ui.updateLabels();
      ui.updateTelemetry(state.simDate, state.fpsDisplay);
    }

    requestAnimationFrame(animate);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
