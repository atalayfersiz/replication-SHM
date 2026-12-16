# CIVIL-DT (`replication-SHM`) UI & Visualization Rules

When modifying any frontend file (`index.html`, `tokens.css`, `style.css`, `app.js`):

1. **Single Source of Truth:** Define all colors, fonts, and spacing in `tokens.css`. Both `style.css` and `app.js` (Chart.js + Three.js via `getThemeTokens()`) must read from `tokens.css` so Dark and Light (Publication) modes stay synchronized. Never hardcode palette hex colors in `style.css` or `app.js`.
2. **ISA-101 Alarm Discipline:** Reserve `--status-critical` (red) and `--status-warn` (amber) strictly for limit violations and warnings. Never color healthy telemetry (e.g., 100% stiffness retention) red.
3. **Typography Floor:** Keep all UI text `>= 12px` (`--fs-xs`) and apply `font-variant-numeric: tabular-nums` (`class="mono"`) to all KPI values, timestamps, coordinates, and numeric tables.
4. **Legend & Math Accuracy:** Every 3D and chart legend swatch must match its rendered material/dataset color. Never leave raw `$...$` LaTeX syntax in HTML; use clean semantic HTML (`<em>x</em> = 8.95 m`).
5. **Zero-Jank Updates:** Never invoke `updateDashboard()` inside `animate()` while paused, and never allocate Three.js geometries or materials inside `updateDeflectionRibbon()`. Reuse the pre-allocated `ribbonSegmentPool`.
6. **Accessible Controls:** Keep `aria-label` on icon-only buttons, `role="dialog" aria-modal="true"` on modals, visible `:focus-visible` outlines, and support `prefers-reduced-motion`.

## Backups

Whenever the user asks to take a backup of this project, run:
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\civilsystems\Desktop\tubcloud\Atalay\WORK\DT_BRIDGE\replication-SHM_backups\backup.ps1"
```
Optionally pass `-Label "<short-name>"` when the user specifies a milestone label. Backups are saved with timestamps (`replication-SHM_YYYY-MM-DD_HH-mm.zip`, excluding `.git/`) in `C:\Users\civilsystems\Desktop\tubcloud\Atalay\WORK\DT_BRIDGE\replication-SHM_backups\` and recorded in `backup_log.md`.

## Git & GitHub Workflow

Always stage, commit with a clear message, and push verified changes in this project to `origin main` automatically after completing work—do not wait for a separate prompt to push to GitHub.
