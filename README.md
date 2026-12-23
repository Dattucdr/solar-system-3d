# 3D Solar System Simulation

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Netlify-00C7B7?style=flat-square&logo=netlify&logoColor=white)](https://solarsystem-dattatreya.netlify.app)
[![Built with Antigravity](https://img.shields.io/badge/Built%20with-Google%20Antigravity-4285F4?style=flat-square)](https://github.com/Dattucdr/solar-system-3d)
[![Three.js](https://img.shields.io/badge/Three.js-r128-000000?style=flat-square&logo=three.js&logoColor=white)](https://threejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow?style=flat-square)](LICENSE)

An interactive, modular 3D Solar System simulation built with **Three.js r128**, procedural PBR-style canvas textures, custom GLSL shaders, soft dynamic shadows, an `InstancedMesh` asteroid belt, and grounded NASA Planetary Fact Sheet metrics.

> **Live Demo:** https://solarsystem-dattatreya.netlify.app

## Built with Google Antigravity

I built this project using **Google Antigravity** (agentic AI development workflow) — covering the interactive 3D architecture, procedural textures, HUD controls, Netlify deployment, and repository setup.

## Features

- **Real-time 3D Orrery:** Smooth orbital and rotational simulation with delta-clamped animation loop and retrograde Venus rotation.
- **Procedural Textures & Shaders:** Canvas-generated planetary surfaces, cloud layers, rings, starfield, and custom GLSL shaders — zero external texture assets required.
- **Instanced Asteroid Belt:** High-performance `InstancedMesh` asteroid belt with visibility toggle.
- **Grounded NASA Metrics:** Slide-in info drawer populated from NASA Planetary Fact Sheet data (diameter, distance, orbital/rotation periods, velocity, gravity, temperature, moons, inclination, and eccentricity).
- **Interactive Camera & HUD:** Smooth damped spherical orbit, pan, zoom, planet tracking, floating 3D-projected labels, quick-select rail, live sim date, and FPS counter.
- **Time Controls & Tour Mode:** Pause/resume, logarithmic speed slider (`0.1×`–`300×` sim days/sec) with quick presets (`1×`, `10×`, `50×`, `200×`), and a hands-free cinematic fly-through tour.
- **Zero Build Step:** Pure static HTML, CSS, and modular JavaScript.

## Tech Stack

- **3D Engine:** Three.js `r128` (loaded via cdnjs)
- **Frontend:** Vanilla HTML5, CSS3 (glassmorphic responsive HUD), ES6+ JavaScript
- **Hosting:** Netlify (`publish = "."` via `netlify.toml`)
- **CI:** GitHub Actions static file & JS syntax check (`node --check`)

## Project Structure

```text
solar-system-3d/
├── .github/
│   ├── ISSUE_TEMPLATE/
│   │   ├── bug_report.md
│   │   └── feature_request.md
│   ├── PULL_REQUEST_TEMPLATE.md
│   └── workflows/
│       └── ci.yml
├── css/
│   └── styles.css          # Responsive glassmorphic space UI
├── js/
│   ├── data.js             # NASA planetary fact sheet data & visual scale config
│   ├── textures.js         # Procedural canvas texture generators (planets, clouds, rings)
│   ├── controls.js         # Smooth damped spherical orbit, pan, zoom & tracking controls
│   ├── scene.js            # Three.js scene, shaders, starfield, rings, InstancedMesh belt
│   ├── ui.js               # Controls dock, info drawer, quick-select rail & 3D labels
│   └── main.js             # Entry point, animation loop, raycasting & resize handler
├── .editorconfig
├── .gitattributes
├── .gitignore
├── CONTRIBUTING.md
├── LICENSE
├── SECURITY.md
├── index.html              # Main HTML entry & HUD markup
└── netlify.toml            # Netlify static deployment configuration
```

## Getting Started

No installation or build step is required. Serve the directory with any local static server (recommended) or open `index.html` directly in a modern browser:

```bash
git clone https://github.com/Dattucdr/solar-system-3d.git
cd solar-system-3d
python -m http.server 8080
```

Then visit `http://localhost:8080`.

*(On macOS/Linux you may need `python3 -m http.server 8080`, or use `npx serve .`.)*

## Controls & Shortcuts

| Input | Action |
| :--- | :--- |
| Left-drag / 1-finger drag | Orbit camera around current target |
| Scroll wheel / 2-finger pinch | Zoom in / out |
| Right-drag or `Shift` + drag | Pan camera freely |
| Click any planet, rail item, or label | Focus & open its NASA metrics drawer |
| Double-click background / `R` | Reset to system overview |
| `Space` | Pause / resume simulation |
| `←` / `→` | Cycle previous / next celestial body |
| `T` | Toggle cinematic fly-through tour |
| `Esc` | Close the information panel |

## Deployment

This project is deployed on **Netlify** using [netlify.toml](netlify.toml) (`publish = "."`):

- Production URL: https://solarsystem-dattatreya.netlify.app

To deploy your own copy, connect this repository in Netlify with no build command and publish directory `.`.

## Contributing

Contributions, bug reports, and feature ideas are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request.

## Security

Please see [SECURITY.md](SECURITY.md) for how to report security issues.

## License

Licensed under the [MIT License](LICENSE). Copyright (c) 2026 Dattatreya.
