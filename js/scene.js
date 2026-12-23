/**
 * Three.js Cinematic Solar System Scene Builder (Enhanced Edition)
 * Features:
 * - Animated GLSL Sun photosphere + pulsing corona + arching solar flare prominences
 * - Twinkling spectral-colored starfield shader + Milky Way band + deep-space nebula clouds
 * - Dynamic central solar PointLight with soft shadows (PCFSoftShadowMap)
 * - Earth custom Day/Night shader with golden night-side city lights & ocean specular glint
 * - Saturn rings custom GLSL shader casting Saturn's real-time shadow across the rings
 * - Sun-scattering Fresnel atmospheric rim halos on planets
 * - Fading luminous orbital motion trails behind every moving planet
 * - 2 periodic Comets with dynamic ion & dust tails pointing away from the Sun
 * - GPU-friendly InstancedMesh Asteroid Belt (2,400 rocky bodies)
 */

window.SolarScene = class SolarScene {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02040a');

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.2, 2400);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    if (THREE.sRGBEncoding) {
      this.renderer.outputEncoding = THREE.sRGBEncoding;
    }
    container.appendChild(this.renderer.domElement);

    this.bodies = [];
    this.hitTargets = [];
    this.orbitLines = [];
    this.trailMeshes = [];
    this.comets = [];
    this.solarFlares = [];
    this.asteroidBelt = null;

    this.sunUniforms = null;
    this.starUniforms = null;
    this.innerGlowSprite = null;
    this.outerGlowSprite = null;
    this.saturnRingUniforms = null;
    this.earthUniforms = null;

    this._raycaster = new THREE.Raycaster();
    this._pointer = new THREE.Vector2();
    this._projVec = new THREE.Vector3();
    this._worldPos = new THREE.Vector3();
    this._sunDir = new THREE.Vector3();

    this._setupLighting();
    this._buildStarfieldAndNebula();
    this._buildSun();
    this._buildPlanets();
    this._buildAsteroidBelt();
    this._buildComets();
  }

  _setupLighting() {
    const sunLight = new THREE.PointLight(0xfff4e0, 3.0, 950, 0.2);
    sunLight.position.set(0, 0, 0);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 6;
    sunLight.shadow.camera.far = 280;
    sunLight.shadow.bias = -0.0006;
    this.scene.add(sunLight);

    const hemi = new THREE.HemisphereLight(0x3a5a8c, 0x0b0e18, 0.25);
    this.scene.add(hemi);
    const ambient = new THREE.AmbientLight(0x1e293b, 0.18);
    this.scene.add(ambient);
  }

  _buildStarfieldAndNebula() {
    // Twinkling spectral-colored starfield shader
    const starCount = 5800;
    const positions = new Float32Array(starCount * 3);
    const colors = new Float32Array(starCount * 3);
    const sizes = new Float32Array(starCount);
    const phases = new Float32Array(starCount);

    const spectralPalette = [
      new THREE.Color('#dbeafe'),
      new THREE.Color('#f8fafc'),
      new THREE.Color('#fef3c7'),
      new THREE.Color('#fed7aa'),
      new THREE.Color('#93c5fd'),
    ];

    for (let i = 0; i < starCount; i++) {
      const r = 420 + Math.random() * 760;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const c = spectralPalette[Math.floor(Math.random() * spectralPalette.length)];
      const brightness = 0.5 + Math.random() * 0.5;
      colors[i * 3] = c.r * brightness;
      colors[i * 3 + 1] = c.g * brightness;
      colors[i * 3 + 2] = c.b * brightness;

      sizes[i] = 1.4 + Math.pow(Math.random(), 2.8) * 3.8;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    this.starUniforms = { uTime: { value: 0 } };
    const starMat = new THREE.ShaderMaterial({
      uniforms: this.starUniforms,
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        attribute vec3 color;
        uniform float uTime;
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          vColor = color;
          vTwinkle = 0.65 + 0.35 * sin(uTime * (0.9 + fract(aPhase) * 2.1) + aPhase * 6.2831);
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * vTwinkle * (420.0 / -mvPos.z);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vTwinkle;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5));
          if (d > 0.5) discard;
          float glow = pow(1.0 - d * 2.0, 1.8);
          gl_FragColor = vec4(vColor, glow * vTwinkle);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.scene.add(new THREE.Points(starGeo, starMat));

    // Milky Way tilted galactic band
    const mwCount = 3800;
    const mwPos = new Float32Array(mwCount * 3);
    const mwCol = new Float32Array(mwCount * 3);
    for (let i = 0; i < mwCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spread = (Math.random() - 0.5 + (Math.random() - 0.5)) * 130;
      const radius = 580 + (Math.random() - 0.5) * 190;
      mwPos[i * 3] = Math.cos(angle) * radius;
      mwPos[i * 3 + 1] = spread;
      mwPos[i * 3 + 2] = Math.sin(angle) * radius;

      const tint = Math.random();
      const b = 0.25 + Math.random() * 0.45;
      mwCol[i * 3] = (0.64 + tint * 0.28) * b;
      mwCol[i * 3 + 1] = (0.72 + tint * 0.16) * b;
      mwCol[i * 3 + 2] = 0.98 * b;
    }
    const mwGeo = new THREE.BufferGeometry();
    mwGeo.setAttribute('position', new THREE.BufferAttribute(mwPos, 3));
    mwGeo.setAttribute('color', new THREE.BufferAttribute(mwCol, 3));
    const mwPoints = new THREE.Points(
      mwGeo,
      new THREE.PointsMaterial({
        size: 1.8,
        vertexColors: true,
        transparent: true,
        opacity: 0.48,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    mwPoints.rotation.z = THREE.MathUtils.degToRad(32);
    mwPoints.rotation.x = THREE.MathUtils.degToRad(14);
    this.scene.add(mwPoints);

    // Subtle deep-space volumetric nebula sprites along the galactic plane
    const nebulaConfigs = [
      { pos: [-380, 120, -480], scale: 420, color: [52, 86, 178], opacity: 0.16, seed: 901 },
      { pos: [410, -90, -420], scale: 380, color: [108, 54, 152], opacity: 0.14, seed: 902 },
      { pos: [260, 140, 490], scale: 460, color: [28, 112, 158], opacity: 0.12, seed: 903 },
      { pos: [-440, -110, 340], scale: 400, color: [152, 74, 98], opacity: 0.09, seed: 904 },
    ];
    nebulaConfigs.forEach((nc) => {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: window.SolarTextures.nebulaSprite(nc.color[0], nc.color[1], nc.color[2], nc.seed),
          transparent: true,
          opacity: nc.opacity,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sprite.position.set(nc.pos[0], nc.pos[1], nc.pos[2]);
      sprite.scale.set(nc.scale, nc.scale * 0.72, 1);
      this.scene.add(sprite);
    });
  }

  _buildSun() {
    const data = window.SolarData.SUN;
    const sunGeo = new THREE.SphereGeometry(data.visualRadius, 64, 64);

    this.sunUniforms = { uTime: { value: 0 } };
    const sunMat = new THREE.ShaderMaterial({
      uniforms: this.sunUniforms,
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vViewDir;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vPos = position;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vViewDir;

        float hash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }

        float noise(vec3 x) {
          vec3 i = floor(x);
          vec3 f = fract(x);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z
          );
        }

        float fbm(vec3 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 5; i++) {
            v += a * noise(p);
            p = p * 2.08 + vec3(0.18, -0.12, 0.24);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec3 p = vPos * 0.26;
          float warp = fbm(p + vec3(uTime * 0.05, -uTime * 0.04, 0.0));
          float n1 = fbm(p * 1.4 + warp * 0.9 + vec3(uTime * 0.09, uTime * 0.06, 0.0));
          float n2 = fbm(p * 2.8 - vec3(uTime * 0.07, -uTime * 0.05, uTime * 0.06));
          float plasma = clamp(n1 * 0.62 + n2 * 0.44, 0.0, 1.0);

          float rim = 1.0 - max(dot(vNormal, vViewDir), 0.0);
          vec3 sunspot = vec3(0.42, 0.08, 0.01);
          vec3 deepOrange = vec3(0.95, 0.28, 0.02);
          vec3 brightGold = vec3(1.0, 0.74, 0.18);
          vec3 whiteHot = vec3(1.0, 0.97, 0.82);

          vec3 col = mix(sunspot, deepOrange, smoothstep(0.12, 0.34, plasma));
          col = mix(col, brightGold, smoothstep(0.32, 0.70, plasma));
          col = mix(col, whiteHot, smoothstep(0.68, 0.96, plasma));
          col += vec3(1.0, 0.52, 0.14) * pow(rim, 2.0) * 0.95;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    sunMesh.userData.bodyId = data.id;
    this.scene.add(sunMesh);

    // Animated arching solar flare prominences around the Sun's limb
    const flareCount = 6;
    for (let i = 0; i < flareCount; i++) {
      const r = data.visualRadius;
      const spreadAngle = 0.22 + (i % 3) * 0.08;
      const arcHeight = r * (1.16 + (i % 2) * 0.12);
      const curve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(Math.cos(-spreadAngle) * r * 0.96, Math.sin(-spreadAngle) * r * 0.96, 0),
        new THREE.Vector3(arcHeight, 0, (i % 2 === 0 ? 1 : -1) * 1.1),
        new THREE.Vector3(Math.cos(spreadAngle) * r * 0.96, Math.sin(spreadAngle) * r * 0.96, 0)
      );
      const tubeGeo = new THREE.TubeGeometry(curve, 24, 0.28 + (i % 2) * 0.14, 8, false);
      const flareMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xff7b29 : 0xffb347,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flareMesh = new THREE.Mesh(tubeGeo, flareMat);
      const holder = new THREE.Group();
      holder.rotation.set(i * 0.82, i * 1.18, i * 0.65);
      holder.add(flareMesh);
      this.scene.add(holder);
      this.solarFlares.push({ mesh: flareMesh, holder, phase: i * 1.37 });
    }

    // Pulsing layered additive corona glow sprites
    this.innerGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: window.SolarTextures.glowSprite(
          'rgba(255, 248, 214, 0.98)',
          'rgba(251, 165, 42, 0.5)',
          'rgba(234, 88, 12, 0.14)'
        ),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    this.innerGlowSprite.scale.set(data.visualRadius * 3.9, data.visualRadius * 3.9, 1);
    this.scene.add(this.innerGlowSprite);

    this.outerGlowSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: window.SolarTextures.glowSprite(
          'rgba(255, 210, 125, 0.36)',
          'rgba(249, 115, 22, 0.15)',
          'rgba(180, 60, 10, 0.02)'
        ),
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      })
    );
    this.outerGlowSprite.scale.set(data.visualRadius * 7.2, data.visualRadius * 7.2, 1);
    this.scene.add(this.outerGlowSprite);

    this.hitTargets.push(sunMesh);
    this.bodies.push({
      data,
      mesh: sunMesh,
      hitMesh: sunMesh,
      planetGroup: sunMesh,
      orbitGroup: null,
      angle: 0,
    });
  }

  _createAtmosphereMesh(radius, colorHex, opacity) {
    const geo = new THREE.SphereGeometry(radius * 1.055, 40, 40);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(colorHex) },
        uOpacity: { value: opacity },
        uSunPos: { value: new THREE.Vector3(0, 0, 0) },
      },
      vertexShader: `
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(normalMatrix * normal);
          vec4 mvPos = viewMatrix * wp;
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uOpacity;
        uniform vec3 uSunPos;
        varying vec3 vWorldNormal;
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vec3 sunDir = normalize(uSunPos - vWorldPos);
          float sunFacing = smoothstep(-0.35, 0.65, dot(vWorldNormal, sunDir));
          float rim = pow(1.0 - max(dot(vNormal, vViewDir), 0.0), 2.8);
          gl_FragColor = vec4(uColor, rim * uOpacity * (0.28 + 0.95 * sunFacing));
        }
      `,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.FrontSide,
      depthWrite: false,
    });
    return new THREE.Mesh(geo, mat);
  }

  _createRingMesh(ringConfig, texture, planetRadius) {
    const geo = new THREE.RingGeometry(ringConfig.innerRadius, ringConfig.outerRadius, 128, 1);
    const pos = geo.attributes.position;
    const uv = geo.attributes.uv;
    const span = ringConfig.outerRadius - ringConfig.innerRadius;
    for (let i = 0; i < pos.count; i++) {
      const r = Math.hypot(pos.getX(i), pos.getY(i));
      uv.setXY(i, (r - ringConfig.innerRadius) / span, 0.5);
    }

    if (ringConfig.type === 'saturn') {
      // Custom GLSL ring shader with real-time cylindrical shadow cast by Saturn
      this.saturnRingUniforms = {
        uMap: { value: texture },
        uPlanetPos: { value: new THREE.Vector3() },
        uPlanetRadius: { value: planetRadius * 0.985 },
      };
      const mat = new THREE.ShaderMaterial({
        uniforms: this.saturnRingUniforms,
        vertexShader: `
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vUv = uv;
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform vec3 uPlanetPos;
          uniform float uPlanetRadius;
          varying vec2 vUv;
          varying vec3 vWorldPos;
          void main() {
            vec4 tex = texture2D(uMap, vUv);
            if (tex.a < 0.02) discard;

            // Shadow ray from ring fragment toward the Sun at (0,0,0)
            vec3 toSun = normalize(-vWorldPos);
            vec3 rel = vWorldPos - uPlanetPos;
            float proj = dot(rel, toSun);
            float shadow = 1.0;
            if (proj < 0.0) {
              vec3 closest = rel - toSun * proj;
              float dist = length(closest);
              shadow = smoothstep(uPlanetRadius * 0.92, uPlanetRadius * 1.06, dist);
              shadow = mix(0.14, 1.0, shadow);
            }

            vec3 lit = tex.rgb * shadow * 1.1;
            gl_FragColor = vec4(lit, tex.a * 0.95);
          }
        `,
        transparent: true,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(geo, mat);
      ring.rotation.x = Math.PI / 2;
      return ring;
    }

    const mat = new THREE.MeshStandardMaterial({
      map: texture,
      transparent: true,
      opacity: 0.72,
      roughness: 0.75,
      metalness: 0.05,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(geo, mat);
    ring.rotation.x = Math.PI / 2;
    ring.receiveShadow = true;
    return ring;
  }

  _buildPlanetTrail(p) {
    const segs = 36;
    const positions = new Float32Array(segs * 3);
    const colors = new Float32Array(segs * 3);
    const baseCol = new THREE.Color(p.swatch);

    for (let i = 0; i < segs; i++) {
      const t = i / (segs - 1); // 0 = faint tail, 1 = bright head at planet
      const fade = Math.pow(t, 2.2) * 0.75;
      colors[i * 3] = baseCol.r * fade;
      colors[i * 3 + 1] = baseCol.g * fade;
      colors[i * 3 + 2] = baseCol.b * fade;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.Line(geo, mat);
  }

  _updatePlanetTrail(body) {
    if (!body.trailLine) return;
    const pos = body.trailLine.geometry.attributes.position;
    const segs = pos.count;
    const arcLen = Math.min(0.85, 0.28 + 18 / body.a);
    for (let i = 0; i < segs; i++) {
      const t = i / (segs - 1);
      const ang = body.angle - (1 - t) * arcLen;
      pos.setXYZ(i, Math.cos(ang) * body.a - body.cOffset, 0, Math.sin(ang) * body.b);
    }
    pos.needsUpdate = true;
  }

  _buildPlanets() {
    window.SolarData.PLANETS.forEach((p) => {
      const orbitGroup = new THREE.Group();
      orbitGroup.rotation.z = THREE.MathUtils.degToRad(p.inclinationDeg);
      this.scene.add(orbitGroup);

      // Base orbital guide line
      const a = p.orbitRadius;
      const b = a * Math.sqrt(1 - p.eccentricity * p.eccentricity);
      const cOffset = a * p.eccentricity;
      const segments = 160;
      const pts = [];
      for (let i = 0; i <= segments; i++) {
        const theta = (i / segments) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(theta) * a - cOffset, 0, Math.sin(theta) * b));
      }
      const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0x475569,
        transparent: true,
        opacity: 0.28,
      });
      const orbitLine = new THREE.Line(lineGeo, lineMat);
      orbitGroup.add(orbitLine);
      this.orbitLines.push(orbitLine);

      // Luminous kinetic motion trail right behind each planet
      const trailLine = this._buildPlanetTrail(p);
      orbitGroup.add(trailLine);
      this.trailMeshes.push(trailLine);

      const planetGroup = new THREE.Group();
      orbitGroup.add(planetGroup);

      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = THREE.MathUtils.degToRad(p.axialTiltDeg);
      planetGroup.add(tiltGroup);

      const texPack = window.SolarTextures[p.id]();
      const sphereGeo = new THREE.SphereGeometry(p.visualRadius, 52, 52);

      let mesh;
      if (p.id === 'earth' && texPack.nightMap) {
        // Custom Earth shader blending day map, ocean glint, and golden night-side city lights
        this.earthUniforms = {
          uDayMap: { value: texPack.map },
          uNightMap: { value: texPack.nightMap },
          uSunPos: { value: new THREE.Vector3(0, 0, 0) },
        };
        const earthMat = new THREE.ShaderMaterial({
          uniforms: this.earthUniforms,
          vertexShader: `
            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
              vUv = uv;
              vWorldNormal = normalize(mat3(modelMatrix) * normal);
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldPos = wp.xyz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `,
          fragmentShader: `
            uniform sampler2D uDayMap;
            uniform sampler2D uNightMap;
            uniform vec3 uSunPos;
            varying vec2 vUv;
            varying vec3 vWorldNormal;
            varying vec3 vWorldPos;
            void main() {
              vec3 N = normalize(vWorldNormal);
              vec3 L = normalize(uSunPos - vWorldPos);
              vec3 V = normalize(cameraPosition - vWorldPos);
              vec3 H = normalize(L + V);

              float ndl = dot(N, L);
              float dayFactor = smoothstep(-0.18, 0.28, ndl);
              vec3 dayCol = texture2D(uDayMap, vUv).rgb;
              vec3 nightLights = texture2D(uNightMap, vUv).rgb;

              // Ocean specular glint strictly where blue channel dominates red
              float isOcean = smoothstep(0.08, 0.26, dayCol.b - dayCol.r);
              float spec = pow(max(dot(N, H), 0.0), 42.0) * isOcean * max(ndl, 0.0) * 0.65;

              // Warm sunset terminator tint
              float twilight = exp(-pow(ndl * 4.5, 2.0)) * 0.22;
              vec3 terminator = vec3(1.0, 0.42, 0.16) * twilight;

              vec3 lit = dayCol * (0.08 + 1.15 * max(ndl, 0.0)) + vec3(spec) + terminator;
              vec3 night = nightLights * (1.0 - dayFactor) * 1.45;
              gl_FragColor = vec4(lit + night, 1.0);
            }
          `,
        });
        mesh = new THREE.Mesh(sphereGeo, earthMat);
      } else {
        const sphereMat = new THREE.MeshStandardMaterial({
          map: texPack.map,
          bumpMap: texPack.bumpMap || null,
          bumpScale: texPack.bumpMap ? 0.045 : 0,
          roughness: 0.82,
          metalness: 0.02,
        });
        mesh = new THREE.Mesh(sphereGeo, sphereMat);
      }

      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.bodyId = p.id;
      tiltGroup.add(mesh);

      const hitRadius = Math.max(p.visualRadius * 1.5, 2.9);
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(hitRadius, 16, 16),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData.bodyId = p.id;
      planetGroup.add(hitMesh);
      this.hitTargets.push(hitMesh);

      let cloudMesh = null;
      if (p.hasClouds && texPack.cloudMap) {
        cloudMesh = new THREE.Mesh(
          new THREE.SphereGeometry(p.visualRadius * 1.02, 42, 42),
          new THREE.MeshStandardMaterial({
            map: texPack.cloudMap,
            transparent: true,
            opacity: 0.68,
            depthWrite: false,
            roughness: 0.9,
          })
        );
        tiltGroup.add(cloudMesh);
      }

      if (p.atmosphereColor) {
        tiltGroup.add(
          this._createAtmosphereMesh(p.visualRadius, p.atmosphereColor, p.atmosphereOpacity || 0.25)
        );
      }

      if (p.rings) {
        const ringTex =
          p.rings.type === 'saturn'
            ? window.SolarTextures.saturnRings()
            : window.SolarTextures.uranusRings();
        tiltGroup.add(this._createRingMesh(p.rings, ringTex, p.visualRadius));
      }

      let moonPivot = null;
      if (p.hasMoon) {
        moonPivot = new THREE.Group();
        planetGroup.add(moonPivot);
        const moonTex = window.SolarTextures.moon();
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry(0.46, 24, 24),
          new THREE.MeshStandardMaterial({ map: moonTex.map, roughness: 0.92 })
        );
        moon.position.set(p.visualRadius + 1.85, 0.25, 0);
        moon.castShadow = true;
        moon.receiveShadow = true;
        moonPivot.add(moon);
      }

      const bodyEntry = {
        data: p,
        orbitGroup,
        planetGroup,
        mesh,
        hitMesh,
        orbitLine,
        trailLine,
        cloudMesh,
        moonPivot,
        angle: p.initialAngle,
        a,
        b,
        cOffset,
      };
      this._updateBodyPosition(bodyEntry);
      this._updatePlanetTrail(bodyEntry);
      this.bodies.push(bodyEntry);
    });
  }

  _buildAsteroidBelt() {
    const cfg = window.SolarData.ASTEROID_BELT;
    const geo = new THREE.IcosahedronGeometry(0.18, 0);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const s = 0.76 + Math.random() * 0.48;
      pos.setXYZ(i, pos.getX(i) * s, pos.getY(i) * s, pos.getZ(i) * s);
    }
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      color: 0xa1a1aa,
      roughness: 0.92,
      metalness: 0.08,
    });

    const mesh = new THREE.InstancedMesh(geo, mat, cfg.count);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    for (let i = 0; i < cfg.count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = cfg.innerRadius + Math.random() * (cfg.outerRadius - cfg.innerRadius);
      const y = (Math.random() - 0.5 + (Math.random() - 0.5)) * cfg.verticalSpread;

      dummy.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
      dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      const scale = 0.42 + Math.pow(Math.random(), 2.2) * 1.95;
      dummy.scale.set(scale, scale * (0.7 + Math.random() * 0.5), scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      const shade = 0.45 + Math.random() * 0.4;
      color.setRGB(shade * 1.04, shade * 0.98, shade * 0.9);
      mesh.setColorAt(i, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    this.asteroidBelt = mesh;
    this.scene.add(mesh);
  }

  _buildComets() {
    const configs = [
      { a: 112, b: 46, cOffset: 82, incDeg: 18, speed: 0.0085, angle: 1.1, tailLen: 18, color: 0x7dd3fc },
      { a: 145, b: 64, cOffset: 96, incDeg: -24, speed: 0.0058, angle: 4.3, tailLen: 22, color: 0xa5f3fc },
    ];

    const tailTex = window.SolarTextures.glowSprite(
      'rgba(224, 247, 255, 0.95)',
      'rgba(103, 232, 249, 0.38)',
      'rgba(56, 189, 248, 0.0)'
    );

    configs.forEach((cfg) => {
      const orbitGroup = new THREE.Group();
      orbitGroup.rotation.z = THREE.MathUtils.degToRad(cfg.incDeg);
      orbitGroup.rotation.y = THREE.MathUtils.degToRad(cfg.incDeg * 1.8);
      this.scene.add(orbitGroup);

      const headGroup = new THREE.Group();
      orbitGroup.add(headGroup);

      const nucleus = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 16, 16),
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe })
      );
      headGroup.add(nucleus);

      const coma = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tailTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
        })
      );
      coma.scale.set(4.2, 4.2, 1);
      headGroup.add(coma);

      // Glowing ion tail pointing dynamically away from the Sun
      const tailGeo = new THREE.ConeGeometry(1.15, cfg.tailLen, 16, 1, true);
      tailGeo.translate(0, cfg.tailLen * 0.5, 0);
      tailGeo.rotateX(Math.PI / 2);
      const tailMat = new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0.24,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const tailMesh = new THREE.Mesh(tailGeo, tailMat);
      headGroup.add(tailMesh);

      this.comets.push({ cfg, headGroup, tailMesh, angle: cfg.angle });
    });
  }

  _updateBodyPosition(body) {
    if (!body.orbitGroup) return;
    body.planetGroup.position.set(
      Math.cos(body.angle) * body.a - body.cOffset,
      0,
      Math.sin(body.angle) * body.b
    );
  }

  update(dtSimDays, elapsedRealSec) {
    if (this.sunUniforms) {
      this.sunUniforms.uTime.value = elapsedRealSec;
    }
    if (this.starUniforms) {
      this.starUniforms.uTime.value = elapsedRealSec;
    }

    // Subtle solar corona breathing & flare prominence pulsing
    const pulse = 1 + Math.sin(elapsedRealSec * 1.4) * 0.045;
    if (this.innerGlowSprite) {
      const base = window.SolarData.SUN.visualRadius * 3.9;
      this.innerGlowSprite.scale.set(base * pulse, base * pulse, 1);
    }
    if (this.outerGlowSprite) {
      const base = window.SolarData.SUN.visualRadius * 7.2;
      const slowPulse = 1 + Math.cos(elapsedRealSec * 0.75) * 0.06;
      this.outerGlowSprite.scale.set(base * slowPulse, base * slowPulse, 1);
    }
    for (let i = 0; i < this.solarFlares.length; i++) {
      const f = this.solarFlares[i];
      const wave = 0.24 + 0.34 * (0.5 + 0.5 * Math.sin(elapsedRealSec * 1.3 + f.phase));
      f.mesh.material.opacity = wave;
      f.holder.rotation.y += 0.0007 * (i % 2 === 0 ? 1 : -1);
    }

    for (let i = 0; i < this.bodies.length; i++) {
      const body = this.bodies[i];
      if (!body.orbitGroup) {
        body.mesh.rotation.y += dtSimDays * 0.015;
        continue;
      }

      const angularSpeed = (Math.PI * 2) / body.data.orbitalPeriodDays;
      body.angle += angularSpeed * dtSimDays;
      this._updateBodyPosition(body);
      this._updatePlanetTrail(body);

      // Update Saturn's real-time planet position for ring shadow shader
      if (body.data.id === 'saturn' && this.saturnRingUniforms) {
        body.planetGroup.getWorldPosition(this._worldPos);
        this.saturnRingUniforms.uPlanetPos.value.copy(this._worldPos);
      }

      const spinDir = body.data.rotationPeriodHrs < 0 ? -1 : 1;
      const spinMag = Math.min(2.4, 24 / Math.abs(body.data.rotationPeriodHrs));
      body.mesh.rotation.y += spinDir * spinMag * dtSimDays * 0.28;

      if (body.cloudMesh) {
        body.cloudMesh.rotation.y += dtSimDays * 0.34;
      }
      if (body.moonPivot) {
        body.moonPivot.rotation.y += ((Math.PI * 2) / 27.3) * dtSimDays;
      }
    }

    if (this.asteroidBelt) {
      this.asteroidBelt.rotation.y += dtSimDays * 0.0045;
    }

    // Animate periodic comets with dynamic Sun-away ion tails
    for (let i = 0; i < this.comets.length; i++) {
      const c = this.comets[i];
      c.angle += c.cfg.speed * (dtSimDays === 0 ? 0 : Math.max(0.3, Math.min(dtSimDays, 2.5)));
      c.headGroup.position.set(
        Math.cos(c.angle) * c.cfg.a - c.cfg.cOffset,
        0,
        Math.sin(c.angle) * c.cfg.b
      );
      c.headGroup.getWorldPosition(this._worldPos);
      const dist = this._worldPos.length();
      // Tail points strictly away from Sun and intensifies near perihelion
      this._sunDir.copy(this._worldPos).normalize();
      c.tailMesh.lookAt(
        this._worldPos.x + this._sunDir.x * 10,
        this._worldPos.y + this._sunDir.y * 10,
        this._worldPos.z + this._sunDir.z * 10
      );
      const prox = Math.max(0.15, Math.min(1.0, 1.35 - dist / 145));
      c.tailMesh.material.opacity = prox * 0.32;
      c.tailMesh.scale.set(1, 1, 0.55 + prox * 0.9);
    }
  }

  pickBody(clientX, clientY) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this._pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this._pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this._raycaster.setFromCamera(this._pointer, this.camera);
    const hits = this._raycaster.intersectObjects(this.hitTargets, false);
    if (hits.length > 0) {
      const id = hits[0].object.userData.bodyId;
      return this.bodies.find((b) => b.data.id === id) || null;
    }
    return null;
  }

  getBodyById(id) {
    return this.bodies.find((b) => b.data.id === id) || null;
  }

  setOrbitsVisible(visible) {
    this.orbitLines.forEach((line) => (line.visible = visible));
    this.trailMeshes.forEach((line) => (line.visible = visible));
  }

  setAsteroidsVisible(visible) {
    if (this.asteroidBelt) this.asteroidBelt.visible = visible;
  }

  projectBodyToScreen(body) {
    body.planetGroup.getWorldPosition(this._projVec);
    this._projVec.y += body.data.visualRadius * 1.15;
    this._projVec.project(this.camera);

    const w = this.renderer.domElement.clientWidth;
    const h = this.renderer.domElement.clientHeight;
    return {
      x: (this._projVec.x * 0.5 + 0.5) * w,
      y: (-this._projVec.y * 0.5 + 0.5) * h,
      visible: this._projVec.z >= -1 && this._projVec.z <= 1,
    };
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
};
