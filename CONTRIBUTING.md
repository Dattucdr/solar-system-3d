# Contributing

Thank you for your interest in improving **3D Solar System Simulation**!

## Development Workflow

1. Fork the repository and clone it locally.
2. Create a feature branch from `main`:
   ```bash
   git checkout -b feat/your-feature-name
   ```
3. Run a local static server to test your changes:
   ```bash
   python -m http.server 8080
   ```
4. Verify JavaScript syntax across all modules (requires Node.js):
   ```bash
   node --check js/data.js js/textures.js js/controls.js js/scene.js js/ui.js js/main.js
   ```
5. Commit your changes with clear, descriptive messages and open a pull request using the PR template.

## Guidelines

- Keep modules focused (`data.js`, `textures.js`, `controls.js`, `scene.js`, `ui.js`, `main.js`).
- Preserve relative asset paths so the project runs both at domain root and from a local static server.
- Keep planetary facts grounded in NASA Planetary Fact Sheet sources and document any visual scale approximations.
- Check both desktop and mobile viewport layouts before submitting UI changes.
