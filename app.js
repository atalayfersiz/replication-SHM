// CIVIL-DT Dashboard Logic
// Structural Health Monitoring Digital Twin for Sydney Footbridge (Hielscher et al., 2023)

// ----------------------------------------------------
// GLOBAL STATE
// ----------------------------------------------------
let dtData = null;
let currentT = 0;
let isPlaying = false;
let playbackSpeed = 3;
let activeArray = 'A';
let activeModel = 'ANN';
let activeSensorPos = 14;
let activeDensity = 'Full';
let momentLimit = 5.0;
let deflectionLimit = 0.15;
let showBenchmarks = true;
let soundEnabled = false;
let reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let deflectionExaggeration = 1500; // 1 mm * 1500 / 1000 = 1.50 scene units

// Layer & UI state
let showSensorsLayer = true;
let showRibbonLayer = true;
let xrayDeck = false;
let activeCamPreset = 'iso';

// Alert state
let alertSeverity = 'ok'; // 'ok' | 'warn' | 'critical'
let prevAlertSeverity = 'ok';
let sessionAlertHistory = [];
let sessionAlertKeys = new Set();
let exceededSensors = []; // [{ mesh, baseColorHex, array, severity }]

// Three.js objects
let scene, camera, renderer, controls, raycaster, pointerVec;
let bridgeDeckMesh, columnSupportMesh, groundMesh, gridHelper, palletJackMesh, loadPointLight;
let supportBearings = [];
let railMeshes = [];
let sensorSpheres = [];
let sensorHitTargets = [];
let deflectionRibbonGroup;
let ribbonSegmentPool = [];
let ribbonMaterial;
let selectionRingMesh;

// Chart.js instances
let momentChart, deflectionChart, stiffnessChart, timeSeriesChart;

// ----------------------------------------------------
// DOM REFERENCES
// ----------------------------------------------------
const appShell = document.getElementById('app-shell');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingProgressWrap = document.getElementById('loading-progress-wrap');
const loadingBarFill = document.getElementById('loading-bar-fill');
const loadingStatus = document.getElementById('loading-status');
const loadingError = document.getElementById('loading-error');
const loadingErrorMsg = document.getElementById('loading-error-msg');
const btnRetryLoad = document.getElementById('btn-retry-load');

const modelSelect = document.getElementById('model-select');
const densitySelect = document.getElementById('density-select');
const btnArrA = document.getElementById('btn-arr-a');
const btnArrB = document.getElementById('btn-arr-b');
const limitMomentInput = document.getElementById('limit-moment');
const limitDeflectionInput = document.getElementById('limit-deflection');
const toggleBenchmarks = document.getElementById('toggle-benchmarks');
const toggleReducedMotion = document.getElementById('toggle-reduced-motion');

const btnToggleSidebar = document.getElementById('btn-toggle-sidebar');
const btnJump14m = document.getElementById('btn-jump-14m');
const btnScrubber14m = document.getElementById('btn-scrubber-14m');
const btnExportCsv = document.getElementById('btn-export-csv');
const btnExportAlerts = document.getElementById('btn-export-alerts');
const btnExport3d = document.getElementById('btn-export-3d');
const btnToggleSound = document.getElementById('btn-toggle-sound');
const iconSoundOff = document.getElementById('icon-sound-off');
const iconSoundOn = document.getElementById('icon-sound-on');
const btnToggleTheme = document.getElementById('btn-toggle-theme');
const iconThemeSun = document.getElementById('icon-theme-sun');
const iconThemeMoon = document.getElementById('icon-theme-moon');

const statusIndicator = document.getElementById('status-indicator');
const alertCountBadge = document.getElementById('alert-count-badge');
const alertLogContainer = document.getElementById('alert-log-container');
const modalAlertsContainer = document.getElementById('modal-alerts-container');

const btnPlay = document.getElementById('btn-play');
const playIcon = btnPlay.querySelector('.play-icon');
const pauseIcon = btnPlay.querySelector('.pause-icon');
const btnStepBack = document.getElementById('btn-step-back');
const btnStepFwd = document.getElementById('btn-step-fwd');
const timelineSlider = document.getElementById('timeline-slider');
const timeDisplay = document.getElementById('time-display');
const posDisplay = document.getElementById('pos-display');
const sensorSelect = document.getElementById('sensor-select');
const activeArrayPill = document.getElementById('active-array-pill');

const btnValidationInfo = document.getElementById('btn-validation-info');
const validationModal = document.getElementById('validation-modal');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnExpandAlerts = document.getElementById('btn-expand-alerts');
const alertsModal = document.getElementById('alerts-modal');
const btnCloseAlertsModal = document.getElementById('btn-close-alerts-modal');

const kpiLoadPos = document.getElementById('kpi-load-pos');
const kpiMaxStrain = document.getElementById('kpi-max-strain');
const kpiCardMoment = document.getElementById('kpi-card-moment');
const kpiMaxMoment = document.getElementById('kpi-max-moment');
const kpiMomentLimitSub = document.getElementById('kpi-moment-limit-sub');
const kpiCardDeflection = document.getElementById('kpi-card-deflection');
const kpiMaxDeflection = document.getElementById('kpi-max-deflection');
const kpiDeflLimitSub = document.getElementById('kpi-defl-limit-sub');
const kpiCardStiffness = document.getElementById('kpi-card-stiffness');
const kpiMinStiffness = document.getElementById('kpi-min-stiffness');

const benchMomentMae = document.getElementById('bench-moment-mae');
const benchDeflMae = document.getElementById('bench-defl-mae');

const exagSlider = document.getElementById('exag-slider');
const exagValue = document.getElementById('exag-value');
const layerSensorsBtn = document.getElementById('layer-sensors');
const layerRibbonBtn = document.getElementById('layer-ribbon');
const layerXrayBtn = document.getElementById('layer-xray');
const threeTooltip = document.getElementById('three-tooltip');

// ----------------------------------------------------
// THEME TOKEN HELPER (Single Source of Truth)
// ----------------------------------------------------
function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function withAlpha(colorStr, alpha) {
    if (!colorStr) return `rgba(56, 189, 248, ${alpha})`;
    if (colorStr.startsWith('#')) {
        const hex = colorStr.slice(1);
        const full = hex.length === 3 ? hex.split('').map(c => c + c).join('') : hex;
        const num = parseInt(full, 16);
        const r = (num >> 16) & 255;
        const g = (num >> 8) & 255;
        const b = num & 255;
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }
    return colorStr;
}

function getThemeTokens() {
    return {
        textPrimary: cssVar('--text-primary'),
        textSecondary: cssVar('--text-secondary'),
        textMuted: cssVar('--text-muted'),
        statusOk: cssVar('--status-ok'),
        statusWarn: cssVar('--status-warn'),
        statusCritical: cssVar('--status-critical'),
        seriesDt: cssVar('--series-dt'),
        seriesDtFill: cssVar('--series-dt-fill'),
        seriesPaperDt: cssVar('--series-paper-dt'),
        seriesPaperFe: cssVar('--series-paper-fe'),
        seriesStiffness: cssVar('--series-stiffness'),
        seriesStiffnessFill: cssVar('--series-stiffness-fill'),
        seriesStrainBot: cssVar('--series-strain-bot'),
        seriesStrainTop: cssVar('--series-strain-top'),
        seriesTemp: cssVar('--series-temp'),
        chartGrid: cssVar('--chart-grid'),
        chartTick: cssVar('--chart-tick'),
        chartPier: cssVar('--chart-pier'),
        chartLoad: cssVar('--chart-load'),
        chartCursor: cssVar('--chart-cursor'),
        threeBg: cssVar('--three-bg'),
        threeGround: cssVar('--three-ground'),
        threeGridMajor: cssVar('--three-grid-major'),
        threeGridMinor: cssVar('--three-grid-minor'),
        threeDeck: cssVar('--three-deck'),
        threePier: cssVar('--three-pier'),
        threeRail: cssVar('--three-rail'),
        threeSupport: cssVar('--three-support'),
        threeLoad: cssVar('--three-load'),
        threeTension: cssVar('--three-tension'),
        threeCompression: cssVar('--three-compression'),
        threeNeutral: cssVar('--three-neutral'),
        threeRibbon: cssVar('--three-ribbon'),
        threeHighlight: cssVar('--three-highlight')
    };
}

function initThemeFromStorage() {
    const saved = localStorage.getItem('civil_dt_theme') || 'dark';
    applyTheme(saved, false);
    toggleReducedMotion.checked = reducedMotion;
}

function applyTheme(themeName, refreshVisuals = true) {
    if (themeName === 'light') {
        document.documentElement.setAttribute('data-theme', 'light');
        iconThemeSun.classList.add('hidden');
        iconThemeMoon.classList.remove('hidden');
        btnToggleTheme.setAttribute('aria-label', 'Switch to Dark Theme');
    } else {
        document.documentElement.removeAttribute('data-theme');
        iconThemeSun.classList.remove('hidden');
        iconThemeMoon.classList.add('hidden');
        btnToggleTheme.setAttribute('aria-label', 'Switch to Light Publication Theme');
    }
    localStorage.setItem('civil_dt_theme', themeName);
    if (refreshVisuals && dtData) {
        applyTokensToThree();
        applyTokensToCharts();
        updateDashboard();
    }
}

// ----------------------------------------------------
// HELPER UTILITIES
// ----------------------------------------------------
function getActiveKey() {
    let suffix = '';
    if (activeDensity === 'Half') suffix = '_Half';
    else if (activeDensity === 'Sparse') suffix = '_Sparse';
    return `Array_${activeArray}${suffix}`;
}

function formatTime(t) {
    const m = Math.floor(t / 60);
    const s = t % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function getPaperBenchmark() {
    const isA = activeArray === 'A';
    return {
        momentsDT: isA ? dtData.Paper_DT_A.bending_moments : dtData.Paper_DT_B.bending_moments,
        momentsFE: isA ? dtData.Paper_FE_A.bending_moments : dtData.Paper_FE_B.bending_moments,
        deflectionsDT: isA ? dtData.Paper_DT_A.deflections : dtData.Paper_DT_B.deflections,
        deflectionsFE: isA ? dtData.Paper_FE_A.deflections : dtData.Paper_FE_B.deflections
    };
}

// Branson's Equation: effective flexural stiffness retention (%)
function computeStiffnessRetention(moments) {
    const Mcr = 5.0;
    const Ig = 1.0;
    const Icr = 0.35;
    const ratios = new Array(moments.length);
    for (let i = 0; i < moments.length; i++) {
        const absM = Math.abs(moments[i]);
        if (absM > Mcr) {
            const ratio = Math.pow(Mcr / absM, 3);
            const ieff = Math.max(0.35, Math.min(1.0, ratio * Ig + (1.0 - ratio) * Icr));
            ratios[i] = ieff * 100.0;
        } else {
            ratios[i] = 100.0;
        }
    }
    return ratios;
}

// Schema v2 / legacy v1 data accessors
function getFrameMetrics(model, key, t) {
    const entry = dtData.models[model][key];
    if (dtData.schema_version === 2) {
        const bending_moments = entry.m[t];
        const deflections = entry.w[t];
        return {
            bending_moments,
            deflections,
            stiffness_ratios: computeStiffnessRetention(bending_moments)
        };
    }
    return entry[t];
}

function getDeltaStrains(model, arrayName, t) {
    if (dtData.schema_version === 2) {
        const rawTop = dtData.raw[arrayName].top[t];
        const rawBot = dtData.raw[arrayName].bot[t];
        const baseTop = dtData.base[model][arrayName].top[t];
        const baseBot = dtData.base[model][arrayName].bot[t];
        const top = new Array(rawTop.length);
        const bot = new Array(rawBot.length);
        for (let i = 0; i < rawTop.length; i++) {
            top[i] = rawTop[i] - baseTop[i];
            bot[i] = rawBot[i] - baseBot[i];
        }
        return { top, bot };
    }
    const legacy = dtData.models[model][`Array_${arrayName}`][t];
    return { top: legacy.strains_top, bot: legacy.strains_bot };
}

function getSensorTimeSeries(model, arrayName, sensorIdx) {
    if (dtData.schema_version === 2) {
        const rawTopFrames = dtData.raw[arrayName].top;
        const rawBotFrames = dtData.raw[arrayName].bot;
        const baseTopFrames = dtData.base[model][arrayName].top;
        const baseBotFrames = dtData.base[model][arrayName].bot;
        const count = rawTopFrames.length;
        const rawTop = new Array(count);
        const rawBot = new Array(count);
        const baseTop = new Array(count);
        const baseBot = new Array(count);
        for (let t = 0; t < count; t++) {
            rawTop[t] = rawTopFrames[t][sensorIdx];
            rawBot[t] = rawBotFrames[t][sensorIdx];
            baseTop[t] = baseTopFrames[t][sensorIdx];
            baseBot[t] = baseBotFrames[t][sensorIdx];
        }
        return { rawTop, rawBot, baseTop, baseBot };
    }
    const dataset = dtData.models[model][`Array_${arrayName}`];
    return {
        rawBot: dataset.map(item => item.raw_bot[sensorIdx]),
        baseBot: dataset.map(item => item.base_bot[sensorIdx]),
        rawTop: dataset.map(item => item.raw_top[sensorIdx]),
        baseTop: dataset.map(item => item.base_top[sensorIdx])
    };
}

// ----------------------------------------------------
// INITIALIZATION & STREAMING DATA FETCH
// ----------------------------------------------------
lucide.createIcons();
initThemeFromStorage();
setupEventListeners();
loadFrontendData();

function fetchJsonTextWithProgress(url, onProgress) {
    return new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'text';

        xhr.onprogress = (e) => {
            if (e.lengthComputable && e.total > 0) {
                const pct = Math.min(95, Math.round((e.loaded / e.total) * 95));
                onProgress(pct);
            } else {
                onProgress(null);
            }
        };

        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                resolve(xhr.responseText);
            } else {
                reject(new Error(`HTTP ${xhr.status} while loading ${url}`));
            }
        };

        xhr.onerror = () => {
            reject(new Error(`Network error while loading ${url}`));
        };

        xhr.send();
    });
}

async function loadFrontendData() {
    loadingError.classList.add('hidden');
    loadingProgressWrap.classList.remove('hidden');
    loadingBarFill.style.width = '0%';
    loadingStatus.textContent = 'Initializing Digital Twin...';

    try {
        const textData = await fetchJsonTextWithProgress('backend/frontend_data.json', (pct) => {
            if (pct !== null) {
                loadingBarFill.style.width = `${pct}%`;
                loadingStatus.textContent = `Loading Digital Twin... ${pct}%`;
            } else {
                loadingStatus.textContent = 'Loading Digital Twin...';
            }
        });

        loadingBarFill.style.width = '98%';
        loadingStatus.textContent = 'Preparing visualization...';
        await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));

        dtData = JSON.parse(textData);

        loadingBarFill.style.width = '100%';
        initCharts();
        initThree();
        updateBenchmarkStats();
        updateDashboard();
        animate();

        loadingOverlay.classList.add('hidden');
    } catch (error) {
        console.error('Failed to load frontend data:', error);
        loadingProgressWrap.classList.add('hidden');
        loadingError.classList.remove('hidden');
        loadingErrorMsg.textContent = `Load error: ${error.message}`;
    }
}

// ----------------------------------------------------
// EVENT LISTENERS & NAVIGATION
// ----------------------------------------------------
function setupEventListeners() {
    btnRetryLoad.addEventListener('click', loadFrontendData);

    // Sidebar collapse
    btnToggleSidebar.addEventListener('click', () => {
        const collapsed = appShell.classList.toggle('sidebar-collapsed');
        btnToggleSidebar.setAttribute('aria-expanded', String(!collapsed));
        setTimeout(onWindowResize, 50);
    });

    // Inspector Tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => switchInspectorTab(btn.dataset.tab));
    });

    // Playback transport
    btnPlay.addEventListener('click', togglePlayback);
    btnStepBack.addEventListener('click', () => stepTimeline(-1));
    btnStepFwd.addEventListener('click', () => stepTimeline(1));

    timelineSlider.addEventListener('input', (e) => {
        currentT = parseInt(e.target.value, 10);
        updateDashboard();
    });

    document.querySelectorAll('.speed-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            playbackSpeed = parseInt(btn.dataset.speed, 10);
            document.querySelectorAll('.speed-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    // Jump to 14m paper benchmark (t = 768)
    const jumpTo14m = () => {
        setPlaying(false);
        currentT = 768;
        updateDashboard();
    };
    btnJump14m.addEventListener('click', jumpTo14m);
    btnScrubber14m.addEventListener('click', jumpTo14m);

    // Model, Density, Sensor selectors
    modelSelect.addEventListener('change', (e) => selectModel(e.target.value));

    document.querySelectorAll('.metrics-table tbody tr[data-model]').forEach(row => {
        row.addEventListener('click', () => selectModel(row.dataset.model));
        row.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                selectModel(row.dataset.model);
            }
        });
    });

    densitySelect.addEventListener('change', (e) => {
        activeDensity = e.target.value;
        updateBenchmarkStats();
        updateChartsStaticData();
        updateDashboard();
    });

    sensorSelect.addEventListener('change', (e) => {
        activeSensorPos = parseInt(e.target.value, 10);
        updateTimeSeriesChart();
        updateSelectionRing();
    });

    // Alarm threshold controls
    const onThresholdChange = () => {
        const mVal = parseFloat(limitMomentInput.value);
        const dVal = parseFloat(limitDeflectionInput.value);
        if (!Number.isNaN(mVal) && mVal > 0) momentLimit = mVal;
        if (!Number.isNaN(dVal) && dVal > 0) deflectionLimit = dVal;
        kpiMomentLimitSub.textContent = `Limit ±${momentLimit.toFixed(2)} kNm`;
        kpiDeflLimitSub.textContent = `Limit ±${deflectionLimit.toFixed(2)} mm`;
        updateDashboard();
    };
    limitMomentInput.addEventListener('input', onThresholdChange);
    limitDeflectionInput.addEventListener('input', onThresholdChange);

    // Display options
    toggleBenchmarks.addEventListener('change', (e) => {
        showBenchmarks = e.target.checked;
        if (momentChart && deflectionChart) {
            momentChart.data.datasets[1].hidden = !showBenchmarks;
            momentChart.data.datasets[2].hidden = !showBenchmarks;
            deflectionChart.data.datasets[1].hidden = !showBenchmarks;
            deflectionChart.data.datasets[2].hidden = !showBenchmarks;
            momentChart.update('none');
            deflectionChart.update('none');
        }
    });

    toggleReducedMotion.addEventListener('change', (e) => {
        reducedMotion = e.target.checked;
        if (reducedMotion && dtData) updateDashboard();
    });

    // Sound & Theme toggles
    btnToggleSound.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        btnToggleSound.setAttribute('aria-pressed', String(soundEnabled));
        btnToggleSound.title = soundEnabled ? 'Alert Audio: On' : 'Alert Audio: Muted';
        btnToggleSound.setAttribute('aria-label', soundEnabled ? 'Mute alert audio' : 'Unmute alert audio');
        iconSoundOff.classList.toggle('hidden', soundEnabled);
        iconSoundOn.classList.toggle('hidden', !soundEnabled);
    });

    btnToggleTheme.addEventListener('click', () => {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        applyTheme(isLight ? 'dark' : 'light', true);
    });

    // Camera Presets & 3D Layers
    document.getElementById('cam-iso').addEventListener('click', () => setCameraPreset('iso'));
    document.getElementById('cam-side').addEventListener('click', () => setCameraPreset('side'));
    document.getElementById('cam-top').addEventListener('click', () => setCameraPreset('top'));
    document.getElementById('cam-pier').addEventListener('click', () => setCameraPreset('pier'));
    document.getElementById('btn-reset-cam').addEventListener('click', () => setCameraPreset(activeCamPreset));

    layerSensorsBtn.addEventListener('click', () => {
        showSensorsLayer = !showSensorsLayer;
        layerSensorsBtn.classList.toggle('active', showSensorsLayer);
        layerSensorsBtn.setAttribute('aria-pressed', String(showSensorsLayer));
        sensorSpheres.forEach(s => {
            s.A.top.visible = showSensorsLayer;
            s.A.bot.visible = showSensorsLayer;
            s.B.top.visible = showSensorsLayer;
            s.B.bot.visible = showSensorsLayer;
        });
        if (selectionRingMesh) selectionRingMesh.visible = showSensorsLayer;
    });

    layerRibbonBtn.addEventListener('click', () => {
        showRibbonLayer = !showRibbonLayer;
        layerRibbonBtn.classList.toggle('active', showRibbonLayer);
        layerRibbonBtn.setAttribute('aria-pressed', String(showRibbonLayer));
        if (deflectionRibbonGroup) deflectionRibbonGroup.visible = showRibbonLayer;
    });

    layerXrayBtn.addEventListener('click', () => {
        xrayDeck = !xrayDeck;
        layerXrayBtn.classList.toggle('active', xrayDeck);
        layerXrayBtn.setAttribute('aria-pressed', String(xrayDeck));
        if (bridgeDeckMesh) {
            bridgeDeckMesh.material.transparent = xrayDeck;
            bridgeDeckMesh.material.opacity = xrayDeck ? 0.28 : 1.0;
            bridgeDeckMesh.material.depthWrite = !xrayDeck;
            bridgeDeckMesh.material.needsUpdate = true;
        }
    });

    exagSlider.addEventListener('input', (e) => {
        deflectionExaggeration = parseInt(e.target.value, 10);
        exagValue.textContent = `${deflectionExaggeration}×`;
        if (dtData) updateDashboard();
    });

    // Exports
    btnExportCsv.addEventListener('click', exportFrameCSV);
    btnExportAlerts.addEventListener('click', exportAlertsCSV);
    btnExport3d.addEventListener('click', exportThreePNG);
    document.querySelectorAll('.btn-export-chart').forEach(btn => {
        btn.addEventListener('click', () => exportChartPNG(btn.dataset.chart));
    });

    // Modals
    btnValidationInfo.addEventListener('click', () => validationModal.classList.remove('hidden'));
    btnCloseModal.addEventListener('click', () => validationModal.classList.add('hidden'));
    validationModal.addEventListener('click', (e) => {
        if (e.target === validationModal) validationModal.classList.add('hidden');
    });

    btnExpandAlerts.addEventListener('click', () => {
        alertsModal.classList.remove('hidden');
        updateModalAlertsView();
    });
    btnCloseAlertsModal.addEventListener('click', () => alertsModal.classList.add('hidden'));
    alertsModal.addEventListener('click', (e) => {
        if (e.target === alertsModal) alertsModal.classList.add('hidden');
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
        if (e.key === 'Escape') {
            validationModal.classList.add('hidden');
            alertsModal.classList.add('hidden');
            return;
        }
        if (tag === 'input' || tag === 'select' || tag === 'textarea') return;

        if (e.code === 'Space') {
            e.preventDefault();
            togglePlayback();
        } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            stepTimeline(e.shiftKey ? -10 : -1);
        } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            stepTimeline(e.shiftKey ? 10 : 1);
        } else if (e.key === 't' || e.key === 'T') {
            const isLight = document.documentElement.getAttribute('data-theme') === 'light';
            applyTheme(isLight ? 'dark' : 'light', true);
        }
    });
}

function switchInspectorTab(tabId) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
        const active = btn.dataset.tab === tabId;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-selected', String(active));
    });
    document.querySelectorAll('.tab-panel').forEach(panel => {
        const active = panel.id === `tab-${tabId}`;
        panel.classList.toggle('active', active);
        panel.hidden = !active;
    });
}

function setPlaying(nextPlaying) {
    isPlaying = nextPlaying;
    playIcon.classList.toggle('hidden', isPlaying);
    pauseIcon.classList.toggle('hidden', !isPlaying);
}

function togglePlayback() {
    if (!dtData) return;
    setPlaying(!isPlaying);
}

function stepTimeline(delta) {
    if (!dtData) return;
    setPlaying(false);
    currentT = (currentT + delta + 960) % 960;
    updateDashboard();
}

function selectModel(modelName) {
    activeModel = modelName;
    modelSelect.value = modelName;
    document.querySelectorAll('.metrics-table tbody tr').forEach(tr => tr.classList.remove('highlight-row'));
    const row = document.getElementById(`row-${modelName.toLowerCase()}`);
    if (row) row.classList.add('highlight-row');
    if (dtData) {
        updateBenchmarkStats();
        updateChartsStaticData();
        updateDashboard();
    }
}

function setArray(arr) {
    activeArray = arr;
    btnArrA.classList.toggle('active', arr === 'A');
    btnArrB.classList.toggle('active', arr === 'B');
    activeArrayPill.textContent = `Array ${arr}`;
    if (dtData) {
        updateBenchmarkStats();
        updateChartsStaticData();
        updateDashboard();
        updateSelectionRing();
    }
}
window.setArray = setArray;

function updateBenchmarkStats() {
    if (!dtData) return;
    const key = getActiveKey();
    const frame14m = getFrameMetrics(activeModel, key, 768);
    const bench = getPaperBenchmark();

    let sumM = 0;
    let sumD = 0;
    for (let i = 0; i < 16; i++) {
        sumM += Math.abs(frame14m.bending_moments[i] - bench.momentsDT[i]);
        sumD += Math.abs(frame14m.deflections[i] - bench.deflectionsDT[i]);
    }
    benchMomentMae.textContent = `${(sumM / 16).toFixed(2)} kNm`;
    benchDeflMae.textContent = `${(sumD / 16).toFixed(3)} mm`;
}

// ----------------------------------------------------
// THREE.JS BRIDGE DIGITAL TWIN
// ----------------------------------------------------
function initThree() {
    const container = document.getElementById('three-canvas-container');
    const width = container.clientWidth || 800;
    const height = container.clientHeight || 310;
    const tokens = getThemeTokens();

    scene = new THREE.Scene();
    scene.background = new THREE.Color(tokens.threeBg);
    scene.fog = new THREE.FogExp2(tokens.threeBg, 0.028);

    camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(9.0, 4.2, 10.5);

    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 3;
    controls.maxDistance = 28;
    controls.target.set(8.95, -0.2, 0);
    controls.update();

    raycaster = new THREE.Raycaster();
    pointerVec = new THREE.Vector2();

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
    dirLight.position.set(9, 15, 6);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    dirLight.shadow.bias = -0.001;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0x94a3b8, 0.35);
    fillLight.position.set(-6, 5, -5);
    scene.add(fillLight);

    // Ground & Grid
    const groundGeo = new THREE.PlaneGeometry(60, 40);
    const groundMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(tokens.threeGround),
        roughness: 0.92,
        metalness: 0.05
    });
    groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -3.5;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    gridHelper = new THREE.GridHelper(50, 50, new THREE.Color(tokens.threeGridMajor), new THREE.Color(tokens.threeGridMinor));
    gridHelper.position.y = -3.49;
    scene.add(gridHelper);

    // Concrete Bridge Deck (17.9m x 0.28m x 2.6m)
    const deckLength = 17.9;
    const deckWidth = 2.6;
    const deckDepth = 0.28;
    const deckGeo = new THREE.BoxGeometry(deckLength, deckDepth, deckWidth, 36, 1, 4);
    const deckMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(tokens.threeDeck),
        roughness: 0.72,
        metalness: 0.15
    });
    bridgeDeckMesh = new THREE.Mesh(deckGeo, deckMat);
    bridgeDeckMesh.position.set(8.95, -deckDepth / 2, 0);
    bridgeDeckMesh.castShadow = true;
    bridgeDeckMesh.receiveShadow = true;
    scene.add(bridgeDeckMesh);

    // Abutment Supports & Pier Column (Pier at 8.95m)
    const pierMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(tokens.threePier), roughness: 0.75 });
    const abutmentGeo = new THREE.BoxGeometry(0.6, 0.6, 2.8);

    const supportLeft = new THREE.Mesh(abutmentGeo, pierMat);
    supportLeft.position.set(0, -0.3 - deckDepth - 0.08, 0);
    supportLeft.castShadow = true;
    scene.add(supportLeft);

    const supportRight = new THREE.Mesh(abutmentGeo, pierMat);
    supportRight.position.set(deckLength, -0.3 - deckDepth - 0.08, 0);
    supportRight.castShadow = true;
    scene.add(supportRight);

    const pierHeight = 3.5 - deckDepth - 0.08;
    const pierGeo = new THREE.CylinderGeometry(0.35, 0.45, pierHeight, 18);
    columnSupportMesh = new THREE.Mesh(pierGeo, pierMat);
    columnSupportMesh.position.set(8.95, -pierHeight / 2 - deckDepth - 0.08, 0);
    columnSupportMesh.castShadow = true;
    columnSupportMesh.receiveShadow = true;
    scene.add(columnSupportMesh);

    const foundGeo = new THREE.BoxGeometry(1.5, 0.4, 1.5);
    const foundMesh = new THREE.Mesh(foundGeo, pierMat);
    foundMesh.position.set(8.95, -3.3, 0);
    foundMesh.castShadow = true;
    scene.add(foundMesh);

    // Support Bearing Pads (matching Support Bearing legend swatch)
    const bearingMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(tokens.threeSupport),
        roughness: 0.35,
        metalness: 0.4
    });
    const bearingGeo = new THREE.BoxGeometry(0.45, 0.08, 2.5);
    const midBearingGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.08, 18);

    const bearingLeft = new THREE.Mesh(bearingGeo, bearingMat);
    bearingLeft.position.set(0, -deckDepth - 0.04, 0);
    const bearingMid = new THREE.Mesh(midBearingGeo, bearingMat);
    bearingMid.position.set(8.95, -deckDepth - 0.04, 0);
    const bearingRight = new THREE.Mesh(bearingGeo, bearingMat);
    bearingRight.position.set(deckLength, -deckDepth - 0.04, 0);
    supportBearings = [bearingLeft, bearingMid, bearingRight];
    supportBearings.forEach(b => scene.add(b));

    // Metallic Handrails
    const railMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(tokens.threeRail),
        metalness: 0.65,
        roughness: 0.3
    });
    const railGeo = new THREE.BoxGeometry(deckLength, 0.05, 0.05);
    const railLeft = new THREE.Mesh(railGeo, railMat);
    railLeft.position.set(8.95, 0.8, -deckWidth / 2 + 0.06);
    const railRight = new THREE.Mesh(railGeo, railMat);
    railRight.position.set(8.95, 0.8, deckWidth / 2 - 0.06);
    railMeshes.push(railLeft, railRight);
    scene.add(railLeft, railRight);

    const postGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.8, 8);
    for (let x = 0.5; x < deckLength; x += 1.5) {
        const postL = new THREE.Mesh(postGeo, railMat);
        postL.position.set(x, 0.4, -deckWidth / 2 + 0.06);
        const postR = new THREE.Mesh(postGeo, railMat);
        postR.position.set(x, 0.4, deckWidth / 2 - 0.06);
        railMeshes.push(postL, postR);
        scene.add(postL, postR);
    }

    // Moving Load (1.1t Pallet Jack)
    const loadGeo = new THREE.BoxGeometry(0.62, 0.4, 0.52);
    const loadMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(tokens.threeLoad),
        roughness: 0.35,
        metalness: 0.45
    });
    palletJackMesh = new THREE.Mesh(loadGeo, loadMat);
    palletJackMesh.position.set(2.0, 0.22, 0);
    palletJackMesh.castShadow = true;
    scene.add(palletJackMesh);

    loadPointLight = new THREE.PointLight(new THREE.Color(tokens.threeLoad), 1.1, 3.8);
    loadPointLight.position.set(0, 0.55, 0);
    palletJackMesh.add(loadPointLight);

    const wheelGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.1, 12);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]].forEach(([wx, wz]) => {
        const w = new THREE.Mesh(wheelGeo, wheelMat);
        w.position.set(wx, -0.18, wz);
        palletJackMesh.add(w);
    });

    // 64 Sensor Nodes (16 locations x Top/Bot x Array A/B)
    const sphereGeo = new THREE.SphereGeometry(0.075, 16, 16);
    sensorSpheres = [];
    sensorHitTargets = [];

    dtData.x_sensors.forEach((xVal, idx) => {
        const mkNode = (y, z, arrayName, posLabel) => {
            const mesh = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(tokens.threeNeutral) }));
            mesh.position.set(xVal, y, z);
            mesh.userData = { sensorIndex: idx, xPos: xVal, array: arrayName, posLabel };
            scene.add(mesh);
            sensorHitTargets.push(mesh);
            return mesh;
        };

        sensorSpheres.push({
            x: xVal,
            A: {
                top: mkNode(0.05, -0.8, 'A', 'Top'),
                bot: mkNode(-deckDepth - 0.05, -0.8, 'A', 'Bottom')
            },
            B: {
                top: mkNode(0.05, 0.8, 'B', 'Top'),
                bot: mkNode(-deckDepth - 0.05, 0.8, 'B', 'Bottom')
            }
        });
    });

    // Selected Sensor Highlight Ring
    const ringGeo = new THREE.RingGeometry(0.11, 0.155, 24);
    const ringMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(tokens.threeHighlight),
        side: THREE.DoubleSide
    });
    selectionRingMesh = new THREE.Mesh(ringGeo, ringMat);
    scene.add(selectionRingMesh);
    updateSelectionRing();

    // Pooled Deflection Ribbon (18 segments for 19 span points — zero per-frame allocations)
    deflectionRibbonGroup = new THREE.Group();
    scene.add(deflectionRibbonGroup);
    const ribbonSegGeo = new THREE.CylinderGeometry(0.032, 0.032, 1, 10);
    ribbonSegGeo.rotateZ(Math.PI / 2);
    ribbonMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(tokens.threeRibbon) });
    ribbonSegmentPool = [];
    for (let i = 0; i < 18; i++) {
        const seg = new THREE.Mesh(ribbonSegGeo, ribbonMaterial);
        deflectionRibbonGroup.add(seg);
        ribbonSegmentPool.push(seg);
    }

    // Raycast Hover & Click Interaction
    const canvasEl = renderer.domElement;
    let pointerDownPos = { x: 0, y: 0 };

    canvasEl.addEventListener('pointerdown', (e) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    canvasEl.addEventListener('pointermove', (e) => {
        if (!showSensorsLayer || !dtData) {
            threeTooltip.classList.add('hidden');
            return;
        }
        const hit = pickSensorAtEvent(e);
        if (!hit) {
            threeTooltip.classList.add('hidden');
            canvasEl.style.cursor = 'grab';
            return;
        }
        canvasEl.style.cursor = 'pointer';
        const { sensorIndex, xPos, array, posLabel } = hit.object.userData;
        const frameMetrics = getFrameMetrics(activeModel, `Array_${array}`, currentT);
        const strains = getDeltaStrains(activeModel, array, currentT);
        const strainVal = posLabel === 'Top' ? strains.top[sensorIndex] : strains.bot[sensorIndex];
        const momentVal = frameMetrics.bending_moments[sensorIndex];
        const deflVal = frameMetrics.deflections[sensorIndex];
        const stiffVal = frameMetrics.stiffness_ratios[sensorIndex];

        const rect = canvasEl.getBoundingClientRect();
        const leftPx = Math.min(rect.width - 205, Math.max(8, e.clientX - rect.left + 14));
        const topPx = Math.min(rect.height - 110, Math.max(8, e.clientY - rect.top - 10));
        threeTooltip.style.left = `${leftPx}px`;
        threeTooltip.style.top = `${topPx}px`;
        threeTooltip.innerHTML =
            `<strong>Array ${array} · ${posLabel} @ ${xPos.toFixed(1)} m</strong><br>` +
            `Δ Strain: <span class="mono">${strainVal.toFixed(2)} με</span><br>` +
            `Moment: <span class="mono">${momentVal.toFixed(2)} kNm</span><br>` +
            `Deflection: <span class="mono">${deflVal.toFixed(3)} mm</span><br>` +
            `Stiffness: <span class="mono">${stiffVal.toFixed(1)}%</span>`;
        threeTooltip.classList.remove('hidden');
    });

    canvasEl.addEventListener('pointerleave', () => {
        threeTooltip.classList.add('hidden');
    });

    canvasEl.addEventListener('pointerup', (e) => {
        const dx = e.clientX - pointerDownPos.x;
        const dy = e.clientY - pointerDownPos.y;
        if (Math.hypot(dx, dy) > 5) return; // Was orbit drag, not click
        const hit = pickSensorAtEvent(e);
        if (!hit) return;

        const { xPos, array } = hit.object.userData;
        activeSensorPos = Math.round(xPos);
        sensorSelect.value = String(activeSensorPos);
        if (array !== activeArray) {
            setArray(array);
        } else {
            updateTimeSeriesChart();
            updateSelectionRing();
        }
    });

    window.addEventListener('resize', onWindowResize, false);
}

function pickSensorAtEvent(e) {
    if (!raycaster || !renderer || !camera) return null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointerVec.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerVec.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointerVec, camera);
    const hits = raycaster.intersectObjects(sensorHitTargets, false);
    return hits.length > 0 ? hits[0] : null;
}

function updateSelectionRing() {
    if (!selectionRingMesh || !dtData) return;
    const zOffset = activeArray === 'A' ? -0.8 : 0.8;
    selectionRingMesh.position.set(activeSensorPos, 0.05, zOffset);
}

function setCameraPreset(preset) {
    activeCamPreset = preset;
    ['cam-iso', 'cam-side', 'cam-top', 'cam-pier'].forEach(id => {
        document.getElementById(id).classList.toggle('active', id === `cam-${preset}`);
    });
    if (!camera || !controls) return;

    if (preset === 'iso') {
        camera.position.set(9.0, 4.2, 10.5);
        controls.target.set(8.95, -0.2, 0);
    } else if (preset === 'side') {
        camera.position.set(8.95, 0.3, 15.5);
        controls.target.set(8.95, -0.4, 0);
    } else if (preset === 'top') {
        camera.position.set(8.95, 16.0, 0.01);
        controls.target.set(8.95, 0, 0);
    } else if (preset === 'pier') {
        camera.position.set(12.2, 1.4, 5.0);
        controls.target.set(8.95, -1.2, 0);
    }
    controls.update();
}

function applyTokensToThree() {
    if (!scene) return;
    const tokens = getThemeTokens();
    scene.background = new THREE.Color(tokens.threeBg);
    scene.fog = new THREE.FogExp2(tokens.threeBg, 0.028);
    if (groundMesh) groundMesh.material.color.set(tokens.threeGround);
    if (bridgeDeckMesh) bridgeDeckMesh.material.color.set(tokens.threeDeck);
    if (columnSupportMesh) columnSupportMesh.material.color.set(tokens.threePier);
    if (palletJackMesh) palletJackMesh.material.color.set(tokens.threeLoad);
    if (loadPointLight) loadPointLight.color.set(tokens.threeLoad);
    if (ribbonMaterial) ribbonMaterial.color.set(tokens.threeRibbon);
    if (selectionRingMesh) selectionRingMesh.material.color.set(tokens.threeHighlight);
    supportBearings.forEach(b => b.material.color.set(tokens.threeSupport));
    railMeshes.forEach(r => r.material.color.set(tokens.threeRail));

    if (gridHelper) {
        scene.remove(gridHelper);
        gridHelper.geometry.dispose();
        gridHelper.material.dispose();
        gridHelper = new THREE.GridHelper(50, 50, new THREE.Color(tokens.threeGridMajor), new THREE.Color(tokens.threeGridMinor));
        gridHelper.position.y = -3.49;
        scene.add(gridHelper);
    }
}

function onWindowResize() {
    const container = document.getElementById('three-canvas-container');
    if (!container || !renderer || !camera) return;
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width <= 0 || height <= 0) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
}

// ----------------------------------------------------
// CHART.JS INITIALIZATION & ENGINEERING OVERLAY PLUGIN
// ----------------------------------------------------
function xMetersToPixel(chart, xMeters) {
    const xScale = chart.scales.x;
    if (!xScale) return null;
    const clamped = Math.min(17.0, Math.max(2.0, xMeters));
    const idxFloat = clamped - 2.0; // x_sensors = [2, 3, ..., 17]
    const i0 = Math.floor(idxFloat);
    const i1 = Math.min(15, i0 + 1);
    const frac = idxFloat - i0;
    const p0 = xScale.getPixelForValue(i0);
    const p1 = xScale.getPixelForValue(i1);
    return p0 + (p1 - p0) * frac;
}

const engineeringOverlayPlugin = {
    id: 'engineeringOverlay',
    afterDatasetsDraw(chart) {
        const cfg = chart.options.plugins.engineeringOverlay;
        if (!cfg || !dtData) return;

        const { ctx, chartArea, scales } = chart;
        if (!chartArea || !scales.y) return;
        const tokens = getThemeTokens();
        const loadPos = dtData.load_positions[currentT];

        ctx.save();
        ctx.beginPath();
        ctx.rect(chartArea.left, chartArea.top, chartArea.right - chartArea.left, chartArea.bottom - chartArea.top);
        ctx.clip();

        // 1. Midspan Pier vertical line (x = 8.95 m)
        const pierX = xMetersToPixel(chart, 8.95);
        if (pierX !== null) {
            ctx.beginPath();
            ctx.setLineDash([4, 4]);
            ctx.lineWidth = 1.25;
            ctx.strokeStyle = withAlpha(tokens.chartPier, 0.75);
            ctx.moveTo(pierX, chartArea.top);
            ctx.lineTo(pierX, chartArea.bottom);
            ctx.stroke();

            ctx.setLineDash([]);
            ctx.fillStyle = tokens.chartPier;
            ctx.font = '600 11px JetBrains Mono, monospace';
            ctx.fillText('Pier 8.95m', pierX + 4, chartArea.top + 13);
        }

        // 2. Live Load vertical marker
        const loadX = xMetersToPixel(chart, loadPos);
        if (loadX !== null) {
            ctx.beginPath();
            ctx.setLineDash([]);
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = withAlpha(tokens.chartLoad, 0.85);
            ctx.moveTo(loadX, chartArea.top);
            ctx.lineTo(loadX, chartArea.bottom);
            ctx.stroke();

            ctx.fillStyle = tokens.chartLoad;
            ctx.font = '600 11px JetBrains Mono, monospace';
            const label = `Load ${loadPos.toFixed(1)}m`;
            const tw = ctx.measureText(label).width;
            const lx = (loadX + tw + 10 > chartArea.right) ? loadX - tw - 5 : loadX + 4;
            ctx.fillText(label, lx, chartArea.bottom - 6);
        }

        // 3. Horizontal Threshold Lines
        const drawHLine = (val, color, dash, labelText) => {
            if (val < scales.y.min || val > scales.y.max) return;
            const py = scales.y.getPixelForValue(val);
            if (py < chartArea.top || py > chartArea.bottom) return;
            ctx.beginPath();
            ctx.setLineDash(dash);
            ctx.lineWidth = 1.2;
            ctx.strokeStyle = color;
            ctx.moveTo(chartArea.left, py);
            ctx.lineTo(chartArea.right, py);
            ctx.stroke();
            if (labelText) {
                ctx.setLineDash([]);
                ctx.fillStyle = color;
                ctx.font = '500 11px JetBrains Mono, monospace';
                ctx.fillText(labelText, chartArea.left + 6, py - 4);
            }
        };

        if (cfg.kind === 'moment') {
            drawHLine(momentLimit, withAlpha(tokens.statusCritical, 0.8), [6, 4], `+${momentLimit.toFixed(1)} kNm`);
            drawHLine(-momentLimit, withAlpha(tokens.statusCritical, 0.8), [6, 4], `-${momentLimit.toFixed(1)} kNm`);
            drawHLine(momentLimit * 0.8, withAlpha(tokens.statusWarn, 0.55), [2, 4], '');
            drawHLine(-momentLimit * 0.8, withAlpha(tokens.statusWarn, 0.55), [2, 4], '');
        } else if (cfg.kind === 'deflection') {
            drawHLine(deflectionLimit, withAlpha(tokens.statusCritical, 0.8), [6, 4], `+${deflectionLimit.toFixed(2)} mm`);
            drawHLine(-deflectionLimit, withAlpha(tokens.statusCritical, 0.8), [6, 4], `-${deflectionLimit.toFixed(2)} mm`);
            drawHLine(deflectionLimit * 0.8, withAlpha(tokens.statusWarn, 0.55), [2, 4], '');
            drawHLine(-deflectionLimit * 0.8, withAlpha(tokens.statusWarn, 0.55), [2, 4], '');
        } else if (cfg.kind === 'stiffness') {
            drawHLine(100, withAlpha(tokens.statusOk, 0.45), [4, 4], '100% Uncracked');
            drawHLine(80, withAlpha(tokens.statusWarn, 0.7), [5, 4], '80% Warning');
        }

        ctx.restore();
    }
};

const timeCursorPlugin = {
    id: 'currentTimeCursor',
    afterDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea || !scales.x || !chart.data.labels.length) return;
        const activeIndex = Math.min(Math.max(0, currentT), chart.data.labels.length - 1);
        const x = scales.x.getPixelForValue(activeIndex);
        if (x < chartArea.left || x > chartArea.right) return;

        const tokens = getThemeTokens();
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x, chartArea.top);
        ctx.lineTo(x, chartArea.bottom);
        ctx.lineWidth = 2;
        ctx.strokeStyle = tokens.chartCursor;
        ctx.stroke();
        ctx.restore();
    }
};

function makeCommonChartOptions(yTitle, kind) {
    const tokens = getThemeTokens();
    return {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
            legend: { display: false },
            engineeringOverlay: { kind }
        },
        interaction: { intersect: false, mode: 'index' },
        scales: {
            y: {
                grid: { color: tokens.chartGrid },
                ticks: { color: tokens.chartTick, font: { family: 'JetBrains Mono, monospace', size: 11 } },
                title: { display: true, text: yTitle, color: tokens.textSecondary, font: { size: 12, weight: '500' } }
            },
            x: {
                grid: { color: tokens.chartGrid },
                ticks: { color: tokens.chartTick, font: { family: 'JetBrains Mono, monospace', size: 11 } }
            }
        }
    };
}

function initCharts() {
    const tokens = getThemeTokens();
    const xLabels = dtData.x_sensors.map(x => `${x.toFixed(0)}m`);
    const bench = getPaperBenchmark();

    momentChart = new Chart(document.getElementById('moment-chart').getContext('2d'), {
        type: 'line',
        data: {
            labels: xLabels,
            datasets: [
                {
                    label: 'Calculated (DT)',
                    data: new Array(16).fill(0),
                    borderColor: tokens.seriesDt,
                    backgroundColor: tokens.seriesDtFill,
                    borderWidth: 2.5,
                    pointRadius: 3.5,
                    pointBackgroundColor: tokens.seriesDt,
                    tension: 0.25
                },
                {
                    label: 'Paper DT (14m)',
                    data: bench.momentsDT,
                    borderColor: withAlpha(tokens.seriesPaperDt, 0.55),
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    fill: false,
                    tension: 0.25
                },
                {
                    label: 'Paper FE (14m)',
                    data: bench.momentsFE,
                    borderColor: withAlpha(tokens.seriesPaperFe, 0.55),
                    borderWidth: 2,
                    borderDash: [2, 3],
                    pointRadius: 0,
                    fill: false,
                    tension: 0.25
                }
            ]
        },
        options: makeCommonChartOptions('Moment (kNm)', 'moment'),
        plugins: [engineeringOverlayPlugin]
    });

    deflectionChart = new Chart(document.getElementById('deflection-chart').getContext('2d'), {
        type: 'line',
        data: {
            labels: xLabels,
            datasets: [
                {
                    label: 'Calculated (DT)',
                    data: new Array(16).fill(0),
                    borderColor: tokens.seriesDt,
                    backgroundColor: tokens.seriesDtFill,
                    borderWidth: 2.5,
                    pointRadius: 3.5,
                    pointBackgroundColor: tokens.seriesDt,
                    tension: 0.25
                },
                {
                    label: 'Paper DT (14m)',
                    data: bench.deflectionsDT,
                    borderColor: withAlpha(tokens.seriesPaperDt, 0.55),
                    borderWidth: 2,
                    borderDash: [5, 5],
                    pointRadius: 0,
                    fill: false,
                    tension: 0.25
                },
                {
                    label: 'Paper FE (14m)',
                    data: bench.deflectionsFE,
                    borderColor: withAlpha(tokens.seriesPaperFe, 0.55),
                    borderWidth: 2,
                    borderDash: [2, 3],
                    pointRadius: 0,
                    fill: false,
                    tension: 0.25
                }
            ]
        },
        options: makeCommonChartOptions('Deflection (mm)', 'deflection'),
        plugins: [engineeringOverlayPlugin]
    });

    const stiffnessOpts = makeCommonChartOptions('Stiffness Retention (%)', 'stiffness');
    stiffnessOpts.scales.y.min = 30;
    stiffnessOpts.scales.y.max = 114;

    stiffnessChart = new Chart(document.getElementById('stiffness-chart').getContext('2d'), {
        type: 'line',
        data: {
            labels: xLabels,
            datasets: [{
                label: 'Effective EI (%)',
                data: new Array(16).fill(100),
                borderColor: tokens.seriesStiffness,
                backgroundColor: tokens.seriesStiffnessFill,
                borderWidth: 2.5,
                pointRadius: 4,
                pointBackgroundColor: (ctx) => {
                    const v = ctx.raw;
                    const t = getThemeTokens();
                    if (v < 80) return t.statusCritical;
                    if (v < 98) return t.statusWarn;
                    return t.seriesStiffness;
                },
                fill: true,
                tension: 0.2
            }]
        },
        options: stiffnessOpts,
        plugins: [engineeringOverlayPlugin]
    });

    const tLabels = dtData.timestamps.map(t => formatTime(t));
    timeSeriesChart = new Chart(document.getElementById('time-series-chart').getContext('2d'), {
        type: 'line',
        data: {
            labels: tLabels,
            datasets: [
                { label: 'Raw Bot (με)', data: [], borderColor: tokens.seriesStrainBot, borderWidth: 1.5, pointRadius: 0, yAxisID: 'y' },
                { label: 'Base Bot (με)', data: [], borderColor: withAlpha(tokens.seriesStrainBot, 0.45), borderWidth: 1.4, borderDash: [4, 4], pointRadius: 0, yAxisID: 'y' },
                { label: 'Raw Top (με)', data: [], borderColor: tokens.seriesStrainTop, borderWidth: 1.5, pointRadius: 0, yAxisID: 'y' },
                { label: 'Base Top (με)', data: [], borderColor: withAlpha(tokens.seriesStrainTop, 0.45), borderWidth: 1.4, borderDash: [4, 4], pointRadius: 0, yAxisID: 'y' },
                { label: 'Temp (°C)', data: [], borderColor: tokens.seriesTemp, borderWidth: 1.6, pointRadius: 0, yAxisID: 'yTemp' }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: tokens.textSecondary, boxWidth: 14, font: { size: 11 } }
                }
            },
            interaction: { intersect: false, mode: 'index' },
            scales: {
                y: {
                    grid: { color: tokens.chartGrid },
                    ticks: { color: tokens.chartTick, font: { family: 'JetBrains Mono, monospace', size: 11 } },
                    title: { display: true, text: 'Strain (με)', color: tokens.textSecondary, font: { size: 12 } }
                },
                yTemp: {
                    position: 'right',
                    grid: { drawOnChartArea: false },
                    ticks: { color: tokens.chartTick, font: { family: 'JetBrains Mono, monospace', size: 11 } },
                    title: { display: true, text: 'Temp (°C)', color: tokens.textSecondary, font: { size: 12 } }
                },
                x: {
                    grid: { color: tokens.chartGrid },
                    ticks: { color: tokens.chartTick, maxTicksLimit: 12, font: { family: 'JetBrains Mono, monospace', size: 11 } }
                }
            }
        },
        plugins: [timeCursorPlugin]
    });

    updateTimeSeriesChart();
}

function applyTokensToCharts() {
    if (!momentChart) return;
    const tokens = getThemeTokens();

    [momentChart, deflectionChart].forEach(c => {
        c.data.datasets[0].borderColor = tokens.seriesDt;
        c.data.datasets[0].backgroundColor = tokens.seriesDtFill;
        c.data.datasets[0].pointBackgroundColor = tokens.seriesDt;
        c.options.scales.x.grid.color = tokens.chartGrid;
        c.options.scales.x.ticks.color = tokens.chartTick;
        c.options.scales.y.grid.color = tokens.chartGrid;
        c.options.scales.y.ticks.color = tokens.chartTick;
        c.options.scales.y.title.color = tokens.textSecondary;
    });

    stiffnessChart.data.datasets[0].borderColor = tokens.seriesStiffness;
    stiffnessChart.data.datasets[0].backgroundColor = tokens.seriesStiffnessFill;
    stiffnessChart.options.scales.x.grid.color = tokens.chartGrid;
    stiffnessChart.options.scales.x.ticks.color = tokens.chartTick;
    stiffnessChart.options.scales.y.grid.color = tokens.chartGrid;
    stiffnessChart.options.scales.y.ticks.color = tokens.chartTick;
    stiffnessChart.options.scales.y.title.color = tokens.textSecondary;
    stiffnessChart.update('none');

    timeSeriesChart.data.datasets[0].borderColor = tokens.seriesStrainBot;
    timeSeriesChart.data.datasets[1].borderColor = withAlpha(tokens.seriesStrainBot, 0.45);
    timeSeriesChart.data.datasets[2].borderColor = tokens.seriesStrainTop;
    timeSeriesChart.data.datasets[3].borderColor = withAlpha(tokens.seriesStrainTop, 0.45);
    timeSeriesChart.data.datasets[4].borderColor = tokens.seriesTemp;
    timeSeriesChart.options.plugins.legend.labels.color = tokens.textSecondary;
    timeSeriesChart.options.scales.x.grid.color = tokens.chartGrid;
    timeSeriesChart.options.scales.x.ticks.color = tokens.chartTick;
    timeSeriesChart.options.scales.y.grid.color = tokens.chartGrid;
    timeSeriesChart.options.scales.y.ticks.color = tokens.chartTick;
    timeSeriesChart.options.scales.y.title.color = tokens.textSecondary;
    timeSeriesChart.options.scales.yTemp.ticks.color = tokens.chartTick;
    timeSeriesChart.options.scales.yTemp.title.color = tokens.textSecondary;
    timeSeriesChart.update('none');
}

function getLocalTemperatureSeries(x) {
    const t02 = dtData.temperatures.TMP_02m;
    const t07 = dtData.temperatures.TMP_07m;
    const t12 = dtData.temperatures.TMP_12m;
    const t17 = dtData.temperatures.TMP_17m;
    const result = new Array(t02.length);

    for (let t = 0; t < t02.length; t++) {
        if (x <= 7.0) {
            const f = (x - 2.0) / 5.0;
            result[t] = t02[t] * (1.0 - f) + t07[t] * f;
        } else if (x <= 12.0) {
            const f = (x - 7.0) / 5.0;
            result[t] = t07[t] * (1.0 - f) + t12[t] * f;
        } else {
            const f = (x - 12.0) / 5.0;
            result[t] = t12[t] * (1.0 - f) + t17[t] * f;
        }
    }
    return result;
}

function updateChartsStaticData() {
    if (!momentChart) return;
    const bench = getPaperBenchmark();
    momentChart.data.datasets[1].data = bench.momentsDT;
    momentChart.data.datasets[2].data = bench.momentsFE;
    deflectionChart.data.datasets[1].data = bench.deflectionsDT;
    deflectionChart.data.datasets[2].data = bench.deflectionsFE;
    updateTimeSeriesChart();
}

function updateTimeSeriesChart() {
    if (!dtData || !timeSeriesChart) return;
    const sensorIdx = dtData.x_sensors.indexOf(activeSensorPos);
    if (sensorIdx === -1) return;

    const series = getSensorTimeSeries(activeModel, activeArray, sensorIdx);
    timeSeriesChart.data.datasets[0].data = series.rawBot;
    timeSeriesChart.data.datasets[1].data = series.baseBot;
    timeSeriesChart.data.datasets[2].data = series.rawTop;
    timeSeriesChart.data.datasets[3].data = series.baseTop;
    timeSeriesChart.data.datasets[4].data = getLocalTemperatureSeries(activeSensorPos);
    timeSeriesChart.update('none');
}

// ----------------------------------------------------
// MAIN DASHBOARD UPDATE LOOP (Called ONLY on state change)
// ----------------------------------------------------
function updateDashboard() {
    if (!dtData) return;

    const t = currentT;
    const key = getActiveKey();
    const simFrame = getFrameMetrics(activeModel, key, t);
    const activeStrains = getDeltaStrains(activeModel, activeArray, t);
    const loadPos = dtData.load_positions[t];
    const tokens = getThemeTokens();

    // 1. Timeline & Scrubber Readouts
    const timeStr = formatTime(t);
    timeDisplay.textContent = `${timeStr} / 15:59`;
    posDisplay.textContent = `Load: ${loadPos.toFixed(2)} m`;
    timelineSlider.value = t;

    // 2. KPI Metrics
    let maxDelta = 0;
    for (let i = 0; i < 16; i++) {
        maxDelta = Math.max(maxDelta, Math.abs(activeStrains.top[i]), Math.abs(activeStrains.bot[i]));
    }
    const moments = simFrame.bending_moments;
    const deflections = simFrame.deflections;
    const stiffnessRatios = simFrame.stiffness_ratios;

    const maxMoment = Math.max(...moments.map(Math.abs));
    const maxDeflection = Math.max(...deflections.map(Math.abs));
    const minStiffness = Math.min(...stiffnessRatios);

    kpiLoadPos.textContent = `${loadPos.toFixed(2)} m`;
    kpiMaxStrain.textContent = `${maxDelta.toFixed(1)} με`;
    kpiMaxMoment.textContent = `${maxMoment.toFixed(2)} kNm`;
    kpiMaxDeflection.textContent = `${maxDeflection.toFixed(2)} mm`;
    kpiMinStiffness.textContent = `${minStiffness.toFixed(1)}%`;

    const momentState = maxMoment > momentLimit ? 'critical' : (maxMoment >= momentLimit * 0.8 ? 'warn' : 'ok');
    const deflState = maxDeflection > deflectionLimit ? 'critical' : (maxDeflection >= deflectionLimit * 0.8 ? 'warn' : 'ok');
    const stiffState = minStiffness < 80 ? 'critical' : (minStiffness < 99.5 ? 'warn' : 'ok');

    applyKpiState(kpiCardMoment, kpiMaxMoment, momentState);
    applyKpiState(kpiCardDeflection, kpiMaxDeflection, deflState);
    applyKpiState(kpiCardStiffness, kpiMinStiffness, stiffState);

    // 3. Charts + Benchmark Visibility Opacity
    const near14m = Math.abs(loadPos - 14.0) <= 0.5;
    const benchAlpha = near14m ? 0.85 : 0.32;

    momentChart.data.datasets[0].data = moments;
    momentChart.data.datasets[1].borderColor = withAlpha(tokens.seriesPaperDt, benchAlpha);
    momentChart.data.datasets[2].borderColor = withAlpha(tokens.seriesPaperFe, benchAlpha);
    momentChart.update('none');

    deflectionChart.data.datasets[0].data = deflections;
    deflectionChart.data.datasets[1].borderColor = withAlpha(tokens.seriesPaperDt, benchAlpha);
    deflectionChart.data.datasets[2].borderColor = withAlpha(tokens.seriesPaperFe, benchAlpha);
    deflectionChart.update('none');

    stiffnessChart.data.datasets[0].data = stiffnessRatios;
    stiffnessChart.update('none');

    timeSeriesChart.update('none');

    // 4. ISA-101 Two-Tier Alert Evaluation
    const activeAlerts = [];
    let nextSeverity = 'ok';

    moments.forEach((m, idx) => {
        const absM = Math.abs(m);
        const sx = dtData.x_sensors[idx];
        if (absM > momentLimit) {
            nextSeverity = 'critical';
            activeAlerts.push({ severity: 'critical', text: `Moment ${m.toFixed(2)} kNm @ ${sx.toFixed(1)}m (>${momentLimit.toFixed(1)})` });
        } else if (absM >= momentLimit * 0.8) {
            if (nextSeverity === 'ok') nextSeverity = 'warn';
            activeAlerts.push({ severity: 'warn', text: `Moment Warning ${m.toFixed(2)} kNm @ ${sx.toFixed(1)}m` });
        }
    });

    deflections.forEach((w, idx) => {
        const absW = Math.abs(w);
        const sx = dtData.x_sensors[idx];
        if (absW > deflectionLimit) {
            nextSeverity = 'critical';
            activeAlerts.push({ severity: 'critical', text: `Deflection ${w.toFixed(2)} mm @ ${sx.toFixed(1)}m (>${deflectionLimit.toFixed(2)})` });
        } else if (absW >= deflectionLimit * 0.8) {
            if (nextSeverity === 'ok') nextSeverity = 'warn';
            activeAlerts.push({ severity: 'warn', text: `Deflection Warning ${w.toFixed(2)} mm @ ${sx.toFixed(1)}m` });
        }
    });

    alertSeverity = nextSeverity;
    const statusText = statusIndicator.querySelector('.status-text');
    statusIndicator.classList.remove('alert-active', 'status-warn');

    if (alertSeverity === 'critical') {
        statusIndicator.classList.add('alert-active');
        statusText.textContent = 'Alert: Limit Exceeded';
        if (prevAlertSeverity !== 'critical' && soundEnabled) playAlertSound();
    } else if (alertSeverity === 'warn') {
        statusIndicator.classList.add('status-warn');
        statusText.textContent = 'Warning (>80%)';
    } else {
        statusText.textContent = 'Operational';
    }
    prevAlertSeverity = alertSeverity;

    activeAlerts.forEach(a => {
        const keyStr = `${t}|${a.text}`;
        if (!sessionAlertKeys.has(keyStr)) {
            sessionAlertKeys.add(keyStr);
            sessionAlertHistory.push({ t, timeStr, severity: a.severity, text: a.text });
        }
    });

    alertCountBadge.textContent = String(sessionAlertHistory.length);
    alertCountBadge.classList.toggle('has-alerts', sessionAlertHistory.length > 0);
    renderAlertFeed(activeAlerts, timeStr);

    // 5. Update 3D Digital Twin Meshes
    if (palletJackMesh) palletJackMesh.position.x = loadPos;

    exceededSensors = [];
    const maxScaleStrain = 4.0;
    const strainsA = getDeltaStrains(activeModel, 'A', t);
    const strainsB = getDeltaStrains(activeModel, 'B', t);

    sensorSpheres.forEach((sensor, index) => {
        let isSensorActive = true;
        if (activeDensity === 'Half' && index % 2 !== 0) isSensorActive = false;
        else if (activeDensity === 'Sparse' && index % 4 !== 0) isSensorActive = false;

        const absM = Math.abs(moments[index]);
        const absW = Math.abs(deflections[index]);
        const locSeverity = (absM > momentLimit || absW > deflectionLimit)
            ? 'critical'
            : ((absM >= momentLimit * 0.8 || absW >= deflectionLimit * 0.8) ? 'warn' : 'ok');

        const pairs = [
            { mesh: sensor.A.top, value: strainsA.top[index], array: 'A' },
            { mesh: sensor.A.bot, value: strainsA.bot[index], array: 'A' },
            { mesh: sensor.B.top, value: strainsB.top[index], array: 'B' },
            { mesh: sensor.B.bot, value: strainsB.bot[index], array: 'B' }
        ];

        pairs.forEach(item => {
            if (!isSensorActive) {
                item.mesh.material.opacity = 0.16;
                item.mesh.material.transparent = true;
                item.mesh.material.color.set(tokens.threeNeutral);
                item.mesh.scale.set(0.45, 0.45, 0.45);
                return;
            }

            item.mesh.material.opacity = 1.0;
            item.mesh.material.transparent = false;
            const baseScale = item.array === activeArray ? 1.25 : 0.95;

            if (locSeverity === 'critical') {
                item.mesh.material.color.set(tokens.statusCritical);
                item.mesh.scale.set(baseScale * 1.35, baseScale * 1.35, baseScale * 1.35);
                exceededSensors.push({
                    mesh: item.mesh,
                    baseScale: baseScale * 1.35,
                    baseColor: tokens.statusCritical,
                    altColor: computeStrainColorHex(item.value, maxScaleStrain, tokens)
                });
            } else {
                const hex = computeStrainColorHex(item.value, maxScaleStrain, tokens);
                item.mesh.material.color.set(hex);
                item.mesh.scale.set(baseScale, baseScale, baseScale);
            }
        });
    });

    updateDeflectionRibbon(deflections);
}

function applyKpiState(cardEl, valEl, state) {
    cardEl.classList.remove('kpi-warn', 'kpi-critical');
    valEl.classList.remove('state-warn', 'state-critical', 'state-ok');
    if (state === 'warn') {
        cardEl.classList.add('kpi-warn');
        valEl.classList.add('state-warn');
    } else if (state === 'critical') {
        cardEl.classList.add('kpi-critical');
        valEl.classList.add('state-critical');
    }
}

function renderAlertFeed(activeAlerts, timeStr) {
    if (activeAlerts.length === 0 && sessionAlertHistory.length === 0) {
        alertLogContainer.innerHTML = '<div class="alert-empty-state">No structural alerts. System nominal.</div>';
        return;
    }

    const items = activeAlerts.length > 0
        ? activeAlerts.map(a => ({ t: currentT, timeStr, severity: a.severity, text: a.text }))
        : [...sessionAlertHistory].reverse().slice(0, 20);

    alertLogContainer.innerHTML = '';
    items.forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `alert-item${item.severity === 'warn' ? ' warn' : ''}`;
        btn.textContent = `[t=${item.timeStr}] ${item.text}`;
        btn.addEventListener('click', () => {
            setPlaying(false);
            currentT = item.t;
            updateDashboard();
        });
        alertLogContainer.appendChild(btn);
    });
}

function updateModalAlertsView() {
    if (!modalAlertsContainer) return;
    if (sessionAlertHistory.length === 0) {
        modalAlertsContainer.innerHTML = '<div class="alert-empty-state">No alerts recorded in this session yet.</div>';
        return;
    }
    modalAlertsContainer.innerHTML = '';
    [...sessionAlertHistory].reverse().forEach(item => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `alert-item${item.severity === 'warn' ? ' warn' : ''}`;
        btn.textContent = `[t=${item.timeStr}] ${item.text}`;
        btn.addEventListener('click', () => {
            alertsModal.classList.add('hidden');
            setPlaying(false);
            currentT = item.t;
            updateDashboard();
        });
        modalAlertsContainer.appendChild(btn);
    });
}

function computeStrainColorHex(value, maxVal, tokens) {
    const clampVal = Math.min(Math.max(value, -maxVal), maxVal);
    const frac = Math.abs(clampVal) / maxVal;
    const neutral = new THREE.Color(tokens.threeNeutral);
    if (clampVal > 0.05) {
        return neutral.lerp(new THREE.Color(tokens.threeTension), Math.min(1, 0.25 + frac * 0.75)).getHex();
    }
    if (clampVal < -0.05) {
        return neutral.lerp(new THREE.Color(tokens.threeCompression), Math.min(1, 0.25 + frac * 0.75)).getHex();
    }
    return neutral.getHex();
}

// Zero-allocation Deflection Ribbon update (inserts zero-deflection midspan pier at x = 8.95m)
function updateDeflectionRibbon(deflections) {
    if (!ribbonSegmentPool.length || !dtData) return;
    const zOffset = activeArray === 'A' ? -0.8 : 0.8;
    const yBaseline = -0.32;

    // 19 points: 0.0, 2..8, 8.95 (w=0), 9..17, 17.9
    const xVals = [0.0];
    const dVals = [0.0];
    for (let i = 0; i < dtData.x_sensors.length; i++) {
        if (dtData.x_sensors[i] === 9.0) {
            xVals.push(8.95);
            dVals.push(0.0);
        }
        xVals.push(dtData.x_sensors[i]);
        dVals.push(deflections[i]);
    }
    xVals.push(17.9);
    dVals.push(0.0);

    const alignAxis = new THREE.Vector3(1, 0, 0);
    const dir = new THREE.Vector3();
    const mid = new THREE.Vector3();

    for (let i = 0; i < ribbonSegmentPool.length; i++) {
        const p1 = new THREE.Vector3(xVals[i], yBaseline + (dVals[i] / 1000.0) * deflectionExaggeration, zOffset);
        const p2 = new THREE.Vector3(xVals[i + 1], yBaseline + (dVals[i + 1] / 1000.0) * deflectionExaggeration, zOffset);
        const dist = p1.distanceTo(p2);

        const seg = ribbonSegmentPool[i];
        mid.addVectors(p1, p2).multiplyScalar(0.5);
        seg.position.copy(mid);
        seg.scale.set(dist, 1, 1);

        dir.subVectors(p2, p1).normalize();
        seg.quaternion.setFromUnitVectors(alignAxis, dir);
    }
}

// Lightweight 60fps pulse for exceeded 3D spheres ONLY (no Chart/DOM rebuild!)
function updateAlertPulse(nowMs) {
    if (reducedMotion || !exceededSensors.length) return;
    const phase = nowMs * 0.008;
    const flashOn = Math.floor(phase) % 2 === 0;
    const pulseFactor = 1.0 + 0.14 * Math.sin(phase);

    for (let i = 0; i < exceededSensors.length; i++) {
        const item = exceededSensors[i];
        if (flashOn) {
            item.mesh.material.color.set(item.baseColor);
        } else {
            item.mesh.material.color.setHex(item.altColor);
        }
        const s = item.baseScale * pulseFactor;
        item.mesh.scale.set(s, s, s);
    }
}

// ----------------------------------------------------
// ANIMATION LOOP
// ----------------------------------------------------
let frameTick = 0;
function animate(nowMs) {
    requestAnimationFrame(animate);

    if (controls) controls.update();

    if (isPlaying && dtData) {
        frameTick++;
        // Advance smoothly every 2nd animation frame (~30 simulation updates/sec)
        if (frameTick % 2 === 0) {
            currentT = (currentT + playbackSpeed) % 960;
            updateDashboard();
        }
    } else if (exceededSensors.length > 0 && dtData) {
        updateAlertPulse(nowMs || performance.now());
    }

    if (renderer && scene && camera) {
        renderer.render(scene, camera);
    }
}

// ----------------------------------------------------
// EXPORT HELPERS & AUDIO
// ----------------------------------------------------
function downloadFile(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function downloadDataUrl(filename, dataUrl) {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

function exportFrameCSV() {
    if (!dtData) return;
    const key = getActiveKey();
    const frame = getFrameMetrics(activeModel, key, currentT);
    const strains = getDeltaStrains(activeModel, activeArray, currentT);
    const loadPos = dtData.load_positions[currentT];
    const rows = [
        `# CIVIL-DT Export | Model=${activeModel} | Array=${activeArray} | Density=${activeDensity} | t=${currentT}s (${formatTime(currentT)}) | Load=${loadPos.toFixed(2)}m`,
        'x_m,delta_strain_top_ue,delta_strain_bot_ue,bending_moment_kNm,deflection_mm,stiffness_retention_pct'
    ];
    for (let i = 0; i < 16; i++) {
        rows.push([
            dtData.x_sensors[i].toFixed(1),
            strains.top[i].toFixed(4),
            strains.bot[i].toFixed(4),
            frame.bending_moments[i].toFixed(4),
            frame.deflections[i].toFixed(5),
            frame.stiffness_ratios[i].toFixed(2)
        ].join(','));
    }
    downloadFile(`civil_dt_${activeModel}_${key}_t${currentT}.csv`, rows.join('\n'), 'text/csv;charset=utf-8;');
}

function exportAlertsCSV() {
    const rows = ['timestamp_s,time_mm_ss,severity,message'];
    sessionAlertHistory.forEach(item => {
        rows.push(`${item.t},${item.timeStr},${item.severity},"${item.text.replace(/"/g, '""')}"`);
    });
    downloadFile('civil_dt_alerts_log.csv', rows.join('\n'), 'text/csv;charset=utf-8;');
}

function exportChartPNG(chartKey) {
    const map = {
        moment: momentChart,
        deflection: deflectionChart,
        stiffness: stiffnessChart,
        timeseries: timeSeriesChart
    };
    const chart = map[chartKey];
    if (!chart) return;
    downloadDataUrl(`civil_dt_${chartKey}_t${currentT}.png`, chart.toBase64Image('image/png', 1.0));
}

function exportThreePNG() {
    if (!renderer || !scene || !camera) return;
    renderer.render(scene, camera);
    downloadDataUrl(`civil_dt_3d_t${currentT}.png`, renderer.domElement.toDataURL('image/png'));
}

function playAlertSound() {
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(660, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.28);
    } catch (e) {
        console.warn('Audio Context blocked or unsupported:', e);
    }
}
