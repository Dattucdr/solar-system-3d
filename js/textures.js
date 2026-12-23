/**
 * Procedural Canvas Texture Generators
 * Produces rich, high-resolution equirectangular planetary maps, bump maps,
 * cloud layers, and radial ring textures with zero external image dependencies.
 */

window.SolarTextures = (function () {
  // Deterministic PRNG for reproducible planetary surfaces
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Smooth value noise for organic continents, clouds, and gas bands
  function createNoise2D(seed) {
    const rand = mulberry32(seed);
    const size = 64;
    const grid = new Float32Array(size * size);
    for (let i = 0; i < grid.length; i++) grid[i] = rand();

    function fade(t) {
      return t * t * (3 - 2 * t);
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    return function noise(x, y) {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const xf = fade(x - xi);
      const yf = fade(y - yi);

      const x0 = ((xi % size) + size) % size;
      const x1 = (x0 + 1) % size;
      const y0 = ((yi % size) + size) % size;
      const y1 = (y0 + 1) % size;

      const aa = grid[y0 * size + x0];
      const ba = grid[y0 * size + x1];
      const ab = grid[y1 * size + x0];
      const bb = grid[y1 * size + x1];

      return lerp(lerp(aa, ba, xf), lerp(ab, bb, xf), yf);
    };
  }

  function fbm(noise, x, y, octaves) {
    let value = 0;
    let amp = 0.5;
    let freq = 1;
    let norm = 0;
    for (let i = 0; i < octaves; i++) {
      value += amp * noise(x * freq, y * freq);
      norm += amp;
      amp *= 0.5;
      freq *= 2.0;
    }
    return value / norm;
  }

  function makeCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  function configureTexture(canvas, isColor = true) {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 4;
    if (isColor && THREE.sRGBEncoding) {
      tex.encoding = THREE.sRGBEncoding;
    }
    return tex;
  }

  function createMercury() {
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const noise = createNoise2D(101);
    const img = ctx.createImageData(w, h);
    const d = img.data;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = x / w, v = y / h;
        const n = fbm(noise, u * 10, v * 5, 5);
        const shade = Math.floor(110 + n * 85);
        const idx = (y * w + x) * 4;
        d[idx] = shade + 6;
        d[idx + 1] = shade;
        d[idx + 2] = shade - 8;
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle impact craters
    const rand = mulberry32(102);
    for (let i = 0; i < 160; i++) {
      const cx = rand() * w;
      const cy = rand() * h;
      const r = 1.5 + rand() * 8;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(60, 56, 54, ${0.18 + rand() * 0.25})`;
      ctx.fill();
      ctx.lineWidth = 0.8;
      ctx.strokeStyle = `rgba(215, 210, 200, ${0.22 + rand() * 0.22})`;
      ctx.stroke();
    }
    return { map: configureTexture(c, true), bumpMap: configureTexture(c, false) };
  }

  function createVenus() {
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const noise = createNoise2D(202);
    const img = ctx.createImageData(w, h);
    const d = img.data;

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const swirl = fbm(noise, u * 5 + Math.sin(v * Math.PI * 4) * 0.35, v * 8, 5);
        const band = 0.5 + 0.5 * Math.sin((v * 9 + swirl * 1.4) * Math.PI);
        const idx = (y * w + x) * 4;
        d[idx] = Math.floor(195 + swirl * 42 + band * 16);
        d[idx + 1] = Math.floor(155 + swirl * 40 + band * 18);
        d[idx + 2] = Math.floor(92 + swirl * 30 + band * 14);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return { map: configureTexture(c, true) };
  }

  function createEarth() {
    const w = 1024, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const bumpC = makeCanvas(w, h);
    const bCtx = bumpC.getContext('2d');
    const noise = createNoise2D(303);
    const moisture = createNoise2D(304);

    const img = ctx.createImageData(w, h);
    const bImg = bCtx.createImageData(w, h);
    const d = img.data;
    const bd = bImg.data;

    for (let y = 0; y < h; y++) {
      const v = y / h;
      const lat = Math.abs(v - 0.5) * 2;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const elev = fbm(noise, u * 8, v * 4, 6);
        const moist = fbm(moisture, u * 10 + 11, v * 5 + 3, 4);
        const idx = (y * w + x) * 4;

        let r, g, b, bv;
        if (lat > 0.84 + (elev - 0.5) * 0.14) {
          // Polar ice caps
          r = 228; g = 238; b = 248; bv = 140;
        } else if (elev < 0.51) {
          // Ocean depth gradient
          const depth = elev / 0.51;
          r = Math.floor(12 + depth * 28);
          g = Math.floor(42 + depth * 74);
          b = Math.floor(108 + depth * 92);
          bv = 25;
        } else if (elev < 0.545) {
          // Coastal sandy shelf
          r = 194; g = 178; b = 128; bv = 85;
        } else {
          // Land biomes
          const hNorm = (elev - 0.545) / 0.455;
          if (hNorm > 0.6) {
            // Mountain peaks
            r = Math.floor(135 + hNorm * 70);
            g = Math.floor(130 + hNorm * 70);
            b = Math.floor(126 + hNorm * 70);
          } else if (moist < 0.42 && lat < 0.48) {
            // Arid deserts
            r = Math.floor(194 + elev * 30);
            g = Math.floor(164 + elev * 20);
            b = 104;
          } else {
            // Forests & plains
            r = Math.floor(42 + hNorm * 58);
            g = Math.floor(108 + moist * 44 - hNorm * 14);
            b = Math.floor(48 + hNorm * 22);
          }
          bv = Math.floor(100 + hNorm * 155);
        }

        d[idx] = r; d[idx + 1] = g; d[idx + 2] = b; d[idx + 3] = 255;
        bd[idx] = bv; bd[idx + 1] = bv; bd[idx + 2] = bv; bd[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    bCtx.putImageData(bImg, 0, 0);

    // Cloud layer
    const cc = makeCanvas(512, 256);
    const cCtx = cc.getContext('2d');
    const cNoise = createNoise2D(309);
    const cImg = cCtx.createImageData(512, 256);
    const cd = cImg.data;
    for (let y = 0; y < 256; y++) {
      for (let x = 0; x < 512; x++) {
        const n = fbm(cNoise, (x / 512) * 9, (y / 256) * 4.5, 5);
        const alpha = n > 0.5 ? Math.min(255, Math.floor((n - 0.5) * 580)) : 0;
        const idx = (y * 512 + x) * 4;
        cd[idx] = 250; cd[idx + 1] = 252; cd[idx + 2] = 255; cd[idx + 3] = alpha;
      }
    }
    cCtx.putImageData(cImg, 0, 0);

    // Night-side golden city lights aligned with populated continental lowlands
    const nc = makeCanvas(512, 256);
    const nCtx = nc.getContext('2d');
    nCtx.fillStyle = '#000';
    nCtx.fillRect(0, 0, 512, 256);
    const cityRand = mulberry32(315);
    for (let i = 0; i < 650; i++) {
      const u = cityRand();
      const v = 0.18 + cityRand() * 0.64; // temperate/tropical belt
      const elev = fbm(noise, u * 8, v * 4, 6);
      const moist = fbm(moisture, u * 10 + 11, v * 5 + 3, 4);
      if (elev > 0.515 && elev < 0.72 && moist > 0.34) {
        const cx = u * 512;
        const cy = v * 256;
        const cluster = 1 + Math.floor(cityRand() * 4);
        for (let k = 0; k < cluster; k++) {
          const r = 0.8 + cityRand() * 2.2;
          const ox = (cityRand() - 0.5) * 6;
          const oy = (cityRand() - 0.5) * 4;
          const g = nCtx.createRadialGradient(cx + ox, cy + oy, 0, cx + ox, cy + oy, r * 2);
          g.addColorStop(0, `rgba(255, 224, 150, ${0.7 + cityRand() * 0.3})`);
          g.addColorStop(0.5, 'rgba(255, 168, 64, 0.32)');
          g.addColorStop(1, 'rgba(255, 140, 40, 0)');
          nCtx.fillStyle = g;
          nCtx.beginPath();
          nCtx.arc(cx + ox, cy + oy, r * 2, 0, Math.PI * 2);
          nCtx.fill();
        }
      }
    }

    return {
      map: configureTexture(c, true),
      bumpMap: configureTexture(bumpC, false),
      cloudMap: configureTexture(cc, true),
      nightMap: configureTexture(nc, true),
    };
  }

  function createMoon() {
    const w = 256, h = 128;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const noise = createNoise2D(350);
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = fbm(noise, (x / w) * 8, (y / h) * 4, 4);
        const val = Math.floor(110 + n * 105);
        const idx = (y * w + x) * 4;
        d[idx] = val; d[idx + 1] = val; d[idx + 2] = val - 4; d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const rand = mulberry32(351);
    for (let i = 0; i < 60; i++) {
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 1 + rand() * 5, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(70, 70, 76, ${0.25 + rand() * 0.3})`;
      ctx.fill();
    }
    return { map: configureTexture(c, true) };
  }

  function createMars() {
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const noise = createNoise2D(404);
    const img = ctx.createImageData(w, h);
    const d = img.data;

    for (let y = 0; y < h; y++) {
      const v = y / h;
      const lat = Math.abs(v - 0.5) * 2;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n = fbm(noise, u * 9, v * 4.5, 5);
        const idx = (y * w + x) * 4;
        if (lat > 0.89 + (n - 0.5) * 0.1) {
          d[idx] = 232; d[idx + 1] = 224; d[idx + 2] = 216; d[idx + 3] = 255;
        } else {
          d[idx] = Math.floor(142 + n * 86);
          d[idx + 1] = Math.floor(68 + n * 52);
          d[idx + 2] = Math.floor(42 + n * 34);
          d[idx + 3] = 255;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
    return { map: configureTexture(c, true), bumpMap: configureTexture(c, false) };
  }

  function createJupiter() {
    const w = 1024, h = 512;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const noise = createNoise2D(505);
    const img = ctx.createImageData(w, h);
    const d = img.data;

    const palette = [
      [216, 198, 174],
      [188, 146, 108],
      [228, 214, 190],
      [164, 114, 82],
      [204, 168, 132],
      [148, 108, 86],
      [222, 200, 172],
    ];

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const turb = fbm(noise, u * 10, v * 12, 4) * 0.08;
        const bandPos = ((v * 14 + turb * 3.5) % palette.length + palette.length) % palette.length;
        const i0 = Math.floor(bandPos);
        const i1 = (i0 + 1) % palette.length;
        const f = bandPos - i0;
        const shimmer = (fbm(noise, u * 24, v * 8, 3) - 0.5) * 24;
        const idx = (y * w + x) * 4;

        d[idx] = Math.max(0, Math.min(255, palette[i0][0] * (1 - f) + palette[i1][0] * f + shimmer));
        d[idx + 1] = Math.max(0, Math.min(255, palette[i0][1] * (1 - f) + palette[i1][1] * f + shimmer));
        d[idx + 2] = Math.max(0, Math.min(255, palette[i0][2] * (1 - f) + palette[i1][2] * f + shimmer));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Great Red Spot
    ctx.save();
    ctx.translate(w * 0.62, h * 0.64);
    ctx.scale(1.8, 1.0);
    const grs = ctx.createRadialGradient(0, 0, 2, 0, 0, 26);
    grs.addColorStop(0, 'rgba(182, 74, 48, 0.95)');
    grs.addColorStop(0.55, 'rgba(206, 108, 72, 0.85)');
    grs.addColorStop(0.85, 'rgba(220, 170, 134, 0.45)');
    grs.addColorStop(1, 'rgba(220, 170, 134, 0)');
    ctx.fillStyle = grs;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    return { map: configureTexture(c, true) };
  }

  function createSaturn() {
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const noise = createNoise2D(606);
    const img = ctx.createImageData(w, h);
    const d = img.data;

    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n = fbm(noise, u * 6, v * 16, 3);
        const band = Math.sin(v * 28 + n * 1.1) * 14;
        const polarDark = Math.abs(v - 0.5) * 2 > 0.72 ? -18 : 0;
        const idx = (y * w + x) * 4;
        d[idx] = Math.max(0, Math.min(255, 212 + band + n * 18 + polarDark));
        d[idx + 1] = Math.max(0, Math.min(255, 192 + band * 0.9 + n * 14 + polarDark));
        d[idx + 2] = Math.max(0, Math.min(255, 142 + band * 0.7 + n * 12 + polarDark));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return { map: configureTexture(c, true) };
  }

  function createSaturnRings() {
    const size = 512;
    const c = makeCanvas(size, 64);
    const ctx = c.getContext('2d');
    const rand = mulberry32(607);

    for (let x = 0; x < size; x++) {
      const t = x / size; // 0 = inner, 1 = outer
      let alpha = 0;
      let r = 216, g = 200, b = 166;

      if (t < 0.06) {
        alpha = 0;
      } else if (t < 0.22) {
        // C Ring (faint translucent)
        alpha = 0.18 + Math.sin(t * 240) * 0.08;
        r = 168; g = 156; b = 136;
      } else if (t < 0.58) {
        // B Ring (bright dense)
        alpha = 0.72 + Math.sin(t * 320) * 0.16 + (rand() - 0.5) * 0.08;
        r = 228 + Math.sin(t * 150) * 16;
        g = 212 + Math.sin(t * 150) * 14;
        b = 178 + Math.sin(t * 150) * 12;
      } else if (t < 0.65) {
        // Cassini Division (prominent dark gap)
        alpha = 0.05;
      } else if (t < 0.91) {
        // A Ring
        alpha = 0.56 + Math.sin(t * 260) * 0.12;
        if (t > 0.84 && t < 0.86) alpha = 0.08; // Encke Gap
        r = 208; g = 196; b = 168;
      } else if (t < 0.94) {
        alpha = 0.04;
      } else if (t < 0.96) {
        // Narrow F Ring
        alpha = 0.36;
      }

      ctx.fillStyle = `rgba(${Math.floor(r)}, ${Math.floor(g)}, ${Math.floor(b)}, ${Math.max(0, Math.min(1, alpha))})`;
      ctx.fillRect(x, 0, 1, 64);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    if (THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
    return tex;
  }

  function createUranus() {
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      const band = Math.sin(v * 14) * 8;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        d[idx] = Math.floor(148 + band);
        d[idx + 1] = Math.floor(216 + band * 0.8);
        d[idx + 2] = Math.floor(228 + band * 0.5);
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return { map: configureTexture(c, true) };
  }

  function createUranusRings() {
    const c = makeCanvas(256, 16);
    const ctx = c.getContext('2d');
    for (let x = 0; x < 256; x++) {
      const t = x / 256;
      let alpha = 0;
      if (t > 0.12 && t < 0.92) {
        alpha = (Math.sin(t * 95) > 0.4 ? 0.24 : 0.05) * Math.sin(t * Math.PI);
      }
      ctx.fillStyle = `rgba(182, 226, 240, ${alpha})`;
      ctx.fillRect(x, 0, 1, 16);
    }
    return new THREE.CanvasTexture(c);
  }

  function createNeptune() {
    const w = 512, h = 256;
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d');
    const noise = createNoise2D(808);
    const img = ctx.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h;
      for (let x = 0; x < w; x++) {
        const u = x / w;
        const n = fbm(noise, u * 8, v * 10, 4);
        const band = Math.sin(v * 20 + n * 1.4) * 16;
        const idx = (y * w + x) * 4;
        d[idx] = Math.max(0, Math.min(255, 36 + band * 0.5 + n * 18));
        d[idx + 1] = Math.max(0, Math.min(255, 86 + band * 0.9 + n * 28));
        d[idx + 2] = Math.max(0, Math.min(255, 206 + band + n * 30));
        d[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);

    // Subtle wispy methane streaks
    ctx.strokeStyle = 'rgba(180, 222, 255, 0.24)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      const y = 40 + i * 32;
      ctx.moveTo(40 + i * 50, y);
      ctx.quadraticCurveTo(180 + i * 35, y + 6, 320 + i * 24, y - 3);
      ctx.stroke();
    }
    return { map: configureTexture(c, true) };
  }

  function createGlowSprite(innerColor, midColor, outerColor) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, innerColor);
    g.addColorStop(0.28, midColor);
    g.addColorStop(0.62, outerColor);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return new THREE.CanvasTexture(c);
  }

  function createNebulaSprite(r, g, b, seed) {
    const size = 256;
    const c = makeCanvas(size, size);
    const ctx = c.getContext('2d');
    const noise = createNoise2D(seed || 901);
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = (x / size - 0.5) * 2;
        const dy = (y / size - 0.5) * 2;
        const radial = Math.max(0, 1 - Math.hypot(dx, dy));
        const n = fbm(noise, (x / size) * 4.5, (y / size) * 4.5, 4);
        const alpha = Math.pow(radial, 1.8) * Math.pow(n, 1.2) * 210;
        const idx = (y * size + x) * 4;
        d[idx] = r;
        d[idx + 1] = g;
        d[idx + 2] = b;
        d[idx + 3] = Math.min(255, Math.floor(alpha));
      }
    }
    ctx.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
  }

  return {
    mercury: createMercury,
    venus: createVenus,
    earth: createEarth,
    moon: createMoon,
    mars: createMars,
    jupiter: createJupiter,
    saturn: createSaturn,
    saturnRings: createSaturnRings,
    uranus: createUranus,
    uranusRings: createUranusRings,
    neptune: createNeptune,
    glowSprite: createGlowSprite,
    nebulaSprite: createNebulaSprite,
  };
})();
