---
name: shm-ui-design
description: >-
  Guides the graphic design, visual architecture, and HMI implementation of Structural
  Health Monitoring (SHM), Civil Digital Twin, and scientific telemetry web dashboards.
  Use when designing, auditing, or refactoring engineering dashboards, 3D structural
  viewports, synchronized Chart.js/Three.js visualizations, or Dark/Light publication UIs.
---

# SHM & Digital Twin UI Design Skill

Use this workflow whenever building or improving an engineering, SHM, or Digital Twin web interface so every UI decision follows ISA-101 High-Performance HMI principles, WCAG 2.1 AA accessibility, and synchronized 3D/2D visualization standards.

## Workflow

1. **Audit Before Styling**
   - Identify P0 visual/UX defects first: mismatched CSS vs. 3D/Chart legends, alarm colors used on healthy metrics (e.g., red on 100% stiffness retention), unrendered raw LaTeX (`$...$`), blocking multi-megabyte loads without progress UI, or 60fps chart/DOM redraws while paused.
   - Check every text element against a strict `12px` minimum floor and verify `tabular-nums` on live telemetry.

2. **Establish Single-Source-of-Truth Design Tokens**
   - Define all colors, surfaces, semantic HMI states, chart series, and 3D scene materials in `tokens.css` (see [references/design-tokens.md](./references/design-tokens.md) and [examples/tokens.css](./examples/tokens.css)).
   - Never hardcode palette hex values inside `style.css` or `app.js`—read CSS custom properties via `getComputedStyle(document.documentElement)` so Dark Mode and Light (Publication) Mode stay 100% synchronized across DOM, Chart.js, and Three.js.

3. **Apply SHM / HMI & 3D↔2D Standards**
   - Follow [references/shm-hmi-standards.md](./references/shm-hmi-standards.md):
     - **ISA-101 Alarm Discipline:** Reserve red/amber strictly for Critical/Warning states; healthy telemetry stays cool/neutral or emerald.
     - **Engineering Chart Context:** Overlay physical references (pier/support coordinates, live moving load marker, and configurable warning/critical threshold lines) directly onto span plots. Dim static benchmarks when the live simulation is far from the benchmark load step.
     - **3D↔2D Linking:** Provide camera presets, layer toggles (Sensors, Ribbon, X-Ray Deck), a deflection exaggeration slider, a continuous color scale bar, hover tooltips, and click-to-select raycasting synced with time-series plots.
     - **Ergonomic Shell:** Place simulation playback/scrubbing in a docked bottom bar and organize controls, ML benchmarks, and clickable alert logs inside a collapsible tabbed inspector.

4. **Enforce Runtime Performance & Accessibility**
   - Stream large JSON payloads with a visible progress bar and inline retryable error state (never `alert()`).
   - Pool Three.js geometries/materials (zero per-frame allocations) and isolate alert pulsing to 3D sensor meshes instead of redrawing charts at 60fps.
   - Ensure keyboard navigation (`Space`, `ArrowLeft`/`ArrowRight`, `Escape`), `:focus-visible` rings, `aria-live` status pills, and `prefers-reduced-motion` support.

5. **Visual Browser QA**
   - Serve the app locally and inspect rendered screenshots in a live browser across Dark Mode, Light Mode, active alarm states, modals, and 3D camera presets before finishing.
