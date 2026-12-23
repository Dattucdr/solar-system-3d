/**
 * Smooth Damped Spherical Orbit Camera Controls
 * Supports mouse drag orbit, scroll zoom, Shift/right-drag pan, touch pinch/orbit,
 * smooth animated focus fly-to, and live tracking of orbiting celestial bodies.
 */

window.SolarControls = class SolarControls {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.target = new THREE.Vector3(0, 0, 0);
    this.desiredTarget = new THREE.Vector3(0, 0, 0);

    // Spherical coordinates around target
    this.spherical = { radius: 220, theta: 0.52, phi: 1.00 };
    this.desired = { radius: 220, theta: 0.52, phi: 1.00 };

    this.minRadius = 4;
    this.maxRadius = 420;
    this.minPhi = 0.08;
    this.maxPhi = Math.PI - 0.08;
    this.damping = 0.085;

    this.followObject = null;
    this.hasMoved = false;
    this._isDragging = false;
    this._dragMode = 'orbit';
    this._lastX = 0;
    this._lastY = 0;
    this._pinchDist = 0;
    this._tempVec = new THREE.Vector3();
    this._panRight = new THREE.Vector3();
    this._panUp = new THREE.Vector3();

    this._bindEvents();
    this.update(true);
  }

  _bindEvents() {
    const el = this.domElement;

    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      this._isDragging = true;
      this.hasMoved = false;
      this._dragMode = e.button === 2 || e.shiftKey ? 'pan' : 'orbit';
      this._lastX = e.clientX;
      this._lastY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!this._isDragging || e.pointerType === 'touch') return;
      const dx = e.clientX - this._lastX;
      const dy = e.clientY - this._lastY;
      this._lastX = e.clientX;
      this._lastY = e.clientY;

      if (Math.abs(dx) > 1.5 || Math.abs(dy) > 1.5) this.hasMoved = true;

      if (this._dragMode === 'orbit') {
        this.desired.theta -= dx * 0.0055;
        this.desired.phi = Math.max(this.minPhi, Math.min(this.maxPhi, this.desired.phi - dy * 0.0055));
      } else {
        this._pan(dx, dy);
      }
    });

    window.addEventListener('pointerup', () => {
      this._isDragging = false;
    });

    el.addEventListener('contextmenu', (e) => e.preventDefault());

    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const factor = Math.exp(e.deltaY * 0.0012);
        this.desired.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.desired.radius * factor));
      },
      { passive: false }
    );

    // Touch controls (1-finger orbit, 2-finger pinch zoom)
    el.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 1) {
          this._isDragging = true;
          this.hasMoved = false;
          this._lastX = e.touches[0].clientX;
          this._lastY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
          this._isDragging = false;
          this._pinchDist = this._getTouchDist(e.touches);
        }
      },
      { passive: true }
    );

    el.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length === 1 && this._isDragging) {
          const dx = e.touches[0].clientX - this._lastX;
          const dy = e.touches[0].clientY - this._lastY;
          this._lastX = e.touches[0].clientX;
          this._lastY = e.touches[0].clientY;
          if (Math.abs(dx) > 2 || Math.abs(dy) > 2) this.hasMoved = true;
          this.desired.theta -= dx * 0.0065;
          this.desired.phi = Math.max(this.minPhi, Math.min(this.maxPhi, this.desired.phi - dy * 0.0065));
        } else if (e.touches.length === 2) {
          e.preventDefault();
          const dist = this._getTouchDist(e.touches);
          if (this._pinchDist > 0) {
            const factor = this._pinchDist / dist;
            this.desired.radius = Math.max(this.minRadius, Math.min(this.maxRadius, this.desired.radius * factor));
          }
          this._pinchDist = dist;
        }
      },
      { passive: false }
    );

    el.addEventListener('touchend', () => {
      this._isDragging = false;
      this._pinchDist = 0;
    });
  }

  _getTouchDist(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  _pan(dx, dy) {
    this.followObject = null;
    const scale = this.desired.radius * 0.0014;
    this.camera.updateMatrix();
    this._panRight.setFromMatrixColumn(this.camera.matrix, 0).multiplyScalar(-dx * scale);
    this._panUp.setFromMatrixColumn(this.camera.matrix, 1).multiplyScalar(dy * scale);
    this.desiredTarget.add(this._panRight).add(this._panUp);
  }

  focusOn(object3D, distance) {
    this.followObject = object3D;
    object3D.getWorldPosition(this.desiredTarget);
    this.desired.radius = Math.max(this.minRadius, Math.min(this.maxRadius, distance));
    this.desired.phi = Math.min(1.22, Math.max(0.75, this.desired.phi));
  }

  resetView() {
    this.followObject = null;
    this.desiredTarget.set(0, 0, 0);
    this.desired.radius = 220;
    this.desired.theta = 0.52;
    this.desired.phi = 1.00;
  }

  update(immediate = false) {
    if (this.followObject) {
      this.followObject.getWorldPosition(this._tempVec);
      this.desiredTarget.copy(this._tempVec);
    }

    const alpha = immediate ? 1 : this.damping;
    this.target.lerp(this.desiredTarget, alpha);
    this.spherical.radius += (this.desired.radius - this.spherical.radius) * alpha;
    this.spherical.theta += (this.desired.theta - this.spherical.theta) * alpha;
    this.spherical.phi += (this.desired.phi - this.spherical.phi) * alpha;

    const sinPhi = Math.sin(this.spherical.phi);
    const x = this.target.x + this.spherical.radius * sinPhi * Math.sin(this.spherical.theta);
    const y = this.target.y + this.spherical.radius * Math.cos(this.spherical.phi);
    const z = this.target.z + this.spherical.radius * sinPhi * Math.cos(this.spherical.theta);

    this.camera.position.set(x, y, z);
    this.camera.lookAt(this.target);
  }
};
