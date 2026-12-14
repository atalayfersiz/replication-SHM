# SHM & Engineering HMI Standards (`shm-ui-design`)

## 1. ISA-101 High-Performance HMI Rules

1. **Calm Normal State:** Keep normal/healthy backgrounds muted slate/zinc so alarms stand out immediately without visual fatigue.
2. **Strict Color Semantics:** Never paint healthy metrics (such as 100% concrete stiffness retention) in alarm red. Reserve red for critical limit violations and amber for approaching warnings (`>= 80%` of limit) or passive support markers.
3. **Configurable Thresholds:** Allow engineers to adjust Moment and Deflection limits at runtime and reflect those limits immediately on KPI cards, alert evaluators, and chart threshold lines.
4. **Non-Intrusive Audio:** Default audio alarms to **muted** with an explicit header toggle; trigger tones only on upward transitions into `critical` state.

## 2. Synchronized 2D Charts & 3D Digital Twin

1. **Physical Context on Span Plots:** Always mark fixed structural supports (e.g., midspan pier) and live load position (`x_load`) on span-wise charts.
2. **Benchmark Honesty:** When overlaying static reference curves captured at a specific load step (e.g., `14.00 m`), label them clearly and fade their opacity when the live load is elsewhere.
3. **Bi-Directional 3D↔2D Selection:**
   - Hovering a 3D sensor node must surface live strain, moment, deflection, and stiffness in a HUD tooltip.
   - Clicking a 3D sensor node must select that coordinate/array in the time-series chart and move a 3D selection ring around it.
4. **Visible Exaggerated Deformation:** Provide an adjustable deflection scale slider (`100×`–`5000×`, default `~1500×`) and enforce zero deflection at physical supports (`x = 0`, pier, end support) on the 3D deflection ribbon.
5. **1:1 Legend Parity:** Every swatch in 3D and chart legends must match the exact rendered CSS/Canvas/Three.js color.

## 3. Performance & Accessibility Checklist

- [ ] Large telemetry JSON fetched with streaming progress bar and retryable error card (no `alert()`).
- [ ] Zero per-frame Three.js geometry/material allocations inside update functions (use pre-allocated mesh pools).
- [ ] Never call full dashboard/chart redraws at 60fps when playback is paused; pulse only exceeded 3D spheres.
- [ ] All math expressions rendered cleanly in HTML (`<em>x</em> = 8.95 m`), never raw `$...$` LaTeX strings.
- [ ] `preserveDrawingBuffer: true` on WebGLRenderer when 3D PNG export is supported.
- [ ] Keyboard shortcuts (`Space`, `ArrowLeft`/`ArrowRight`, `Escape`) + `:focus-visible` + `prefers-reduced-motion`.
