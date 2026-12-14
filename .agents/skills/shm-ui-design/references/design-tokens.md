# Design Tokens Specification (`shm-ui-design`)

All UI, Chart.js, and Three.js colors MUST originate from `tokens.css` (`:root` for Dark Mode and `[data-theme="light"]` for Publication Light Mode).

## 1. Surface & Contrast Hierarchy (WCAG 2.1 AA >= 4.5:1)

| Role | Dark Mode | Light Mode | Usage |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#0b0e14` | `#f4f6f9` | App background behind panels |
| `--bg-surface` | `#121722` | `#ffffff` | Cards, inspector, header, scrubber |
| `--bg-elevated` | `#19202e` | `#eef2f6` | Buttons, table headers, secondary surfaces |
| `--bg-input` | `#0e131d` | `#f8fafc` | Inputs, selects, alert feed wells |
| `--border-subtle` | `#242d3d` | `#d8e0ea` | Default panel & control borders |
| `--border-strong` | `#374359` | `#b6c2d2` | Hover borders, tracks, tooltips |
| `--text-primary` | `#f1f5f9` | `#0f172a` | Headings, KPI values, active controls |
| `--text-secondary` | `#cbd5e1` | `#334155` | Body copy, axis titles, legends |
| `--text-muted` | `#94a3b8` | `#475569` | Captions, metadata, hints |

## 2. Semantic HMI Status Colors

- `--status-ok`: `#10b981` (dark) / `#059669` (light) — Operational / healthy (`>= 99.5%` stiffness).
- `--status-warn`: `#f59e0b` (dark) / `#d97706` (light) — Pre-alarm warning (`>= 80%` of limit) and structural support bearings.
- `--status-critical`: `#ef4444` (dark) / `#dc2626` (light) — Limit exceeded (`> 100%` of limit).
- `--accent-primary`: `#38bdf8` (dark) / `#0284c7` (light) — Primary interactive focus, active selections, live DT curve.

## 3. Data Visualization & 3D Series Tokens

- `--series-dt`: `#38bdf8` / `#0284c7` (Calculated Digital Twin)
- `--series-paper-dt`: `#f472b6` / `#db2777` (Reference Paper DT)
- `--series-paper-fe`: `#a78bfa` / `#7c3aed` (Reference Paper FE)
- `--series-stiffness`: `#10b981` / `#059669` (Stiffness Retention % — never red when healthy)
- `--three-tension`: `#ef4444` / `#dc2626`, `--three-compression`: `#3b82f6` / `#2563eb`, `--three-support`: `#f59e0b` / `#d97706`

## 4. Typography & Numeric Discipline

- **UI Sans:** `'Inter', system-ui, sans-serif`
- **Telemetry Mono:** `'JetBrains Mono', ui-monospace, monospace`
- **Minimum Size Floor:** `12px` (`--fs-xs`). Never use `9px`, `10px`, or `11px` in CSS for readable text.
- **Numeric Alignment:** Always set `font-variant-numeric: tabular-nums` on KPIs, timestamps, load coordinates, tables, and axis ticks.
