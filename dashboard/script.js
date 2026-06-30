import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getDatabase,
  ref,
  onValue,
  set,
  update
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

/*
  Konfigurasi asli dari project sebelumnya tetap dipakai agar integrasi ESP32 + Firebase tidak putus.
  Firebase dipakai sebagai realtime bridge dan kendali alarm.
  Supabase disiapkan untuk database/log/admin. Isi URL dan ANON KEY jika sudah membuat project Supabase.
*/

const firebaseConfig = {
  apiKey: "AIzaSyBbrSYhhFZLaVTjRZvBQa_0UgaoPzuohro",
  authDomain: "monitoring-gempa-longsor.firebaseapp.com",
  databaseURL: "https://monitoring-gempa-longsor-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "monitoring-gempa-longsor",
  storageBucket: "monitoring-gempa-longsor.firebasestorage.app",
  messagingSenderId: "585687428996",
  appId: "1:585687428996:web:d235777dc7e77c277bb7d1"
};

const SUPABASE_URL = "";
const SUPABASE_ANON_KEY = "";
const DATA_SOURCE = "firebase"; // firebase | supabase | hybrid
const FIREBASE_ROOT_PATH = "/";
const ADMIN_PIN = "admin123"; // Ganti sebelum deploy publik.

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);
const supabase = null; // Supabase dinonaktifkan agar dashboard Firebase tidak gagal boot jika CDN eksternal bermasalah.

const $ = (selector) => document.querySelector(selector);

const els = {
  clock: $("#clock"),
  connectionLabel: $("#connectionLabel"),
  dataSourceLabel: $("#dataSourceLabel"),
  statusCard: $("#statusCard"),
  statusText: $("#statusText"),
  statusDesc: $("#statusDesc"),
  statusIcon: $("#statusIcon"),
  lastUpdate: $("#lastUpdate"),
  riskFill: $("#riskFill"),
  soil: $("#soil"),
  soilPercentNote: $("#soilPercentNote"),
  tilt: $("#tilt"),
  x: $("#x"),
  y: $("#y"),
  z: $("#z"),
  vibration: $("#vibration"),
  modeStatus: $("#modeStatus"),
  wifiStatus: $("#wifiStatus"),
  reasonStatus: $("#reasonStatus"),
  alarmStatus: $("#alarmStatus"),
  onlineStatus: $("#onlineStatus"),
  riskScore: $("#riskScore"),
  reasonList: $("#reasonList"),
  stabilityValue: $("#stabilityValue"),
  lastSeenStatus: $("#lastSeenStatus"),
  firmwareStatus: $("#firmwareStatus"),
  healthFirebase: $("#healthFirebase"),
  healthDelay: $("#healthDelay"),
  healthDevice: $("#healthDevice"),
  healthIp: $("#healthIp"),
  healthUptime: $("#healthUptime"),
  healthFirmware: $("#healthFirmware"),
  healthRssi: $("#healthRssi"),
  timelineBody: $("#timelineBody"),
  stationName: $("#stationName"),
  stationLocation: $("#stationLocation"),
  gaugeNeedle: $("#gaugeNeedle"),
  gaugeValue: $("#gaugeValue"),
  terrainState: $("#terrainState"),
  recommendations: $("#recommendations"),
  logBody: $("#logBody"),
  logCounter: $("#logCounter"),
  searchLog: $("#searchLog"),
  muteBtn: $("#muteBtn"),
  unmuteBtn: $("#unmuteBtn"),
  refreshBtn: $("#refreshBtn"),
  exportCsvBtn: $("#exportCsvBtn"),
  exportTxtBtn: $("#exportTxtBtn"),
  clearLogBtn: $("#clearLogBtn"),
  adminOpen: $("#adminOpen"),
  adminClose: $("#adminClose"),
  adminOverlay: $("#adminOverlay"),
  adminDrawer: $("#adminDrawer"),
  adminLogin: $("#adminLogin"),
  adminPanel: $("#adminPanel"),
  adminPin: $("#adminPin"),
  adminLoginBtn: $("#adminLoginBtn"),
  adminLogoutBtn: $("#adminLogoutBtn"),
  adminError: $("#adminError"),
  supabaseStatus: $("#supabaseStatus"),
  stationNameInput: $("#stationNameInput"),
  locationInput: $("#locationInput"),
  tiltWarnInput: $("#tiltWarnInput"),
  tiltDangerInput: $("#tiltDangerInput"),
  soilWarnInput: $("#soilWarnInput"),
  soilDangerInput: $("#soilDangerInput"),
  soilPercentWarnInput: $("#soilPercentWarnInput"),
  soilPercentDangerInput: $("#soilPercentDangerInput"),
  soilDryInput: $("#soilDryInput"),
  soilWetInput: $("#soilWetInput"),
  vibrationWarnInput: $("#vibrationWarnInput"),
  vibrationDangerInput: $("#vibrationDangerInput"),
  soilWetModeToggle: $("#soilWetModeToggle"),
  useSoilPercentToggle: $("#useSoilPercentToggle"),
  sampleIntervalInput: $("#sampleIntervalInput"),
  confirmSamplesInput: $("#confirmSamplesInput"),
  recoverSamplesInput: $("#recoverSamplesInput"),
  mute5Btn: $("#mute5Btn"),
  testAlarmBtn: $("#testAlarmBtn"),
  calibrateBtn: $("#calibrateBtn"),
  autoModeBtn: $("#autoModeBtn"),
  manualModeBtn: $("#manualModeBtn"),
  manualAlarmOnBtn: $("#manualAlarmOnBtn"),
  manualAlarmOffBtn: $("#manualAlarmOffBtn"),
  setSoilDryBtn: $("#setSoilDryBtn"),
  setSoilWetBtn: $("#setSoilWetBtn"),
  indonesiaPresetBtn: $("#indonesiaPresetBtn"),
  presetNormalBtn: $("#presetNormalBtn"),
  presetRainBtn: $("#presetRainBtn"),
  presetDryBtn: $("#presetDryBtn"),
  presetQuakeBtn: $("#presetQuakeBtn"),
  demoToggle: $("#demoToggle"),
  sirenToggle: $("#sirenToggle"),
  enableSupabaseLogToggle: $("#enableSupabaseLogToggle"),
  saveSettingsBtn: $("#saveSettingsBtn"),
  publishSettingsBtn: $("#publishSettingsBtn"),
  resetSettingsBtn: $("#resetSettingsBtn")
};

const defaultSettings = {
  stationName: "Lereng Utama",
  stationLocation: "Indonesia - WIB",
  soilWarn: 1800,
  soilDanger: 1400,
  soilWetMode: true,
  useSoilPercentControl: true,
  soilDryADC: 3000,
  soilWetADC: 1200,
  soilPercentWarn: 65,
  soilPercentDanger: 80,
  tiltWarn: 5,
  tiltDanger: 9,
  vibrationWarn: 1.2,
  vibrationDanger: 2.8,
  sampleIntervalMs: 2000,
  confirmSamples: 3,
  recoverSamples: 5,
  demoMode: false,
  sirenEnabled: true,
  enableSupabaseLog: true
};

const state = {
  settings: loadSettings(),
  current: null,
  logs: loadLogs(),
  lastFirebaseAt: null,
  lastSupabaseInsertAt: 0,
  charts: {},
  demoTimer: null,
  audioCtx: null,
  sirenTimer: null,
  userInteracted: false
};

document.addEventListener("click", () => {
  state.userInteracted = true;
}, { once: true });

function loadSettings(){
  try{
    const saved = JSON.parse(localStorage.getItem("landslide_settings") || "{}");
    return { ...defaultSettings, ...saved };
  }catch(error){
    return { ...defaultSettings };
  }
}

function saveSettings(){
  localStorage.setItem("landslide_settings", JSON.stringify(state.settings));
}

function loadLogs(){
  try{
    return JSON.parse(localStorage.getItem("landslide_logs") || "[]");
  }catch(error){
    return [];
  }
}

function saveLogs(){
  localStorage.setItem("landslide_logs", JSON.stringify(state.logs.slice(0, 120)));
}

function tickClock(){
  if(els.clock){
    els.clock.textContent = `${new Date().toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`;
  }
}

function setupCharts(){
  if(!window.Chart) return;

  Chart.defaults.color = "#a9bda8";
  Chart.defaults.borderColor = "rgba(184,232,185,.12)";
  Chart.defaults.font.family = "system-ui, -apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif";

  const baseOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    plugins: {
      legend: {
        labels: { usePointStyle: true, boxWidth: 8, boxHeight: 8 }
      },
      tooltip: {
        backgroundColor: "rgba(8,13,26,.96)",
        borderColor: "rgba(51,214,255,.26)",
        borderWidth: 1,
        padding: 12,
        displayColors: false
      }
    },
    scales: {
      x: { ticks: { maxRotation: 0, autoSkip: true }, grid: { color: "rgba(255,255,255,.07)" } },
      y: { beginAtZero: false, grid: { color: "rgba(255,255,255,.07)" } }
    }
  };

  state.charts.tilt = new Chart($("#tiltChart"), {
    type: "line",
    data: {
      labels: [],
      datasets: [{
        label: "Tilt",
        data: [],
        borderColor: "#7de7d7",
        backgroundColor: "rgba(125,231,215,.12)",
        borderWidth: 2.5,
        pointRadius: 0,
        pointHoverRadius: 5,
        tension: .42,
        fill: true
      }]
    },
    options: baseOptions
  });

  state.charts.soil = new Chart($("#soilChart"), {
    type: "line",
    data: {
      labels: [],
      datasets: [{
        label: "Soil",
        data: [],
        borderColor: "#72e69b",
        backgroundColor: "rgba(114,230,155,.12)",
        borderWidth: 2.5,
        pointRadius: 0,
        pointHoverRadius: 5,
        tension: .42,
        fill: true
      }]
    },
    options: baseOptions
  });

  state.charts.risk = new Chart($("#riskChart"), {
    type: "line",
    data: {
      labels: [],
      datasets: [{
        label: "Risk Score",
        data: [],
        borderColor: "#ffcb69",
        backgroundColor: "rgba(255,203,105,.13)",
        borderWidth: 2.5,
        pointRadius: 0,
        tension: .35,
        fill: true
      }]
    },
    options: {
      ...baseOptions,
      scales: {
        ...baseOptions.scales,
        y: { suggestedMin: 0, suggestedMax: 100, grid: { color: "rgba(255,255,255,.07)" } }
      }
    }
  });

  state.charts.vibration = new Chart($("#vibrationChart"), {
    type: "line",
    data: {
      labels: [],
      datasets: [{
        label: "Getaran",
        data: [],
        borderColor: "#8ae8ff",
        backgroundColor: "rgba(138,232,255,.12)",
        borderWidth: 2.5,
        pointRadius: 0,
        tension: .38,
        fill: true
      }]
    },
    options: baseOptions
  });
}

function pushChart(chart, label, value, max = 24){
  if(!chart) return;
  chart.data.labels.push(label);
  chart.data.datasets[0].data.push(value);

  while(chart.data.labels.length > max){
    chart.data.labels.shift();
    chart.data.datasets[0].data.shift();
  }

  chart.update("none");
}

function numberValue(value, fallback = 0){
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function normalizeStatus(status){
  const upper = String(status || "").trim().toUpperCase();
  if(["AMAN", "WASPADA", "BAHAYA"].includes(upper)) return upper;
  return "";
}

function soilPercentFromADC(soil){
  const dry = Number(state.settings.soilDryADC);
  const wet = Number(state.settings.soilWetADC);
  if(!Number.isFinite(dry) || !Number.isFinite(wet) || Math.abs(dry - wet) < 10) return 0;

  const raw = Number(soil);
  const percent = state.settings.soilWetMode
    ? ((dry - raw) / (dry - wet)) * 100
    : ((raw - dry) / (wet - dry)) * 100;

  return Math.max(0, Math.min(100, percent));
}

function soilPercentValue(dataOrSoil){
  if(typeof dataOrSoil === "object" && dataOrSoil !== null){
    const explicit = Number(dataOrSoil.soilPercent);
    if(Number.isFinite(explicit)) return Math.max(0, Math.min(100, explicit));
    return soilPercentFromADC(dataOrSoil.soil);
  }
  return soilPercentFromADC(dataOrSoil);
}

function isSoilDangerValue(soil, soilPercent = null){
  if(state.settings.useSoilPercentControl){
    const percent = soilPercent === null ? soilPercentFromADC(soil) : Number(soilPercent);
    return percent >= state.settings.soilPercentDanger;
  }
  return state.settings.soilWetMode
    ? soil <= state.settings.soilDanger
    : soil >= state.settings.soilDanger;
}

function isSoilWarnValue(soil, soilPercent = null){
  if(state.settings.useSoilPercentControl){
    const percent = soilPercent === null ? soilPercentFromADC(soil) : Number(soilPercent);
    return percent >= state.settings.soilPercentWarn;
  }
  return state.settings.soilWetMode
    ? soil <= state.settings.soilWarn
    : soil >= state.settings.soilWarn;
}

function soilRiskPercent(soil, soilPercent = null){
  if(state.settings.useSoilPercentControl){
    const percent = soilPercent === null ? soilPercentFromADC(soil) : Number(soilPercent);
    if(percent <= state.settings.soilPercentWarn) return 0;
    if(percent >= state.settings.soilPercentDanger) return 100;
    return ((percent - state.settings.soilPercentWarn) / Math.max(1, state.settings.soilPercentDanger - state.settings.soilPercentWarn)) * 100;
  }

  const { soilWarn, soilDanger, soilWetMode } = state.settings;
  if(soilWetMode){
    if(soil >= soilWarn) return 0;
    if(soil <= soilDanger) return 100;
    return ((soilWarn - soil) / Math.max(1, soilWarn - soilDanger)) * 100;
  }

  if(soil <= soilWarn) return 0;
  if(soil >= soilDanger) return 100;
  return ((soil - soilWarn) / Math.max(1, soilDanger - soilWarn)) * 100;
}

function computeStatus(data){
  const tilt = Math.abs(numberValue(data.tilt));
  const soil = numberValue(data.soil);
  const soilPercent = soilPercentValue(data);
  const vibration = Math.abs(numberValue(data.vibration));
  const { tiltWarn, tiltDanger, vibrationWarn, vibrationDanger } = state.settings;

  if(tilt >= tiltDanger || isSoilDangerValue(soil, soilPercent) || vibration >= vibrationDanger) return "BAHAYA";
  if(tilt >= tiltWarn || isSoilWarnValue(soil, soilPercent) || vibration >= vibrationWarn) return "WASPADA";
  return "AMAN";
}

function computeRisk(data){
  const tilt = Math.abs(numberValue(data.tilt));
  const soil = numberValue(data.soil);
  const soilPercent = soilPercentValue(data);
  const vibration = Math.abs(numberValue(data.vibration));
  const tiltPart = Math.min(tilt / Math.max(state.settings.tiltDanger, 1), 1) * 35;
  const soilPart = Math.min(soilRiskPercent(soil, soilPercent) / 100, 1) * 35;
  const vibrationPart = Math.min(vibration / Math.max(state.settings.vibrationDanger, .1), 1) * 20;
  const accelPart = Math.min((Math.abs(numberValue(data.x)) + Math.abs(numberValue(data.y)) + Math.abs(numberValue(data.z))) / 45, 1) * 10;
  return Math.round(Math.min(100, tiltPart + soilPart + vibrationPart + accelPart));
}

function normalizeData(raw, source = "Firebase"){
  const sensor = raw?.sensor || raw?.sensors || raw?.reading || raw || {};
  const device = raw?.device || {};
  const data = {
    soil: numberValue(sensor.soil ?? sensor.moisture ?? sensor.kelembaban ?? raw?.soil),
    soilPercent: numberValue(sensor.soilPercent ?? raw?.soilPercent ?? raw?.moisturePercent, NaN),
    tilt: numberValue(sensor.tilt ?? sensor.kemiringan ?? raw?.tilt),
    vibration: numberValue(sensor.vibration ?? raw?.vibration),
    roll: numberValue(sensor.roll ?? raw?.roll),
    pitch: numberValue(sensor.pitch ?? raw?.pitch),
    x: numberValue(sensor.x ?? sensor.accelX ?? raw?.x),
    y: numberValue(sensor.y ?? sensor.accelY ?? raw?.y),
    z: numberValue(sensor.z ?? sensor.accelZ ?? raw?.z),
    mute: Boolean(raw?.mute ?? raw?.alarmMuted ?? raw?.alarm_muted ?? raw?.commands?.alarmMuted ?? sensor.mute),
    mode: String(raw?.mode ?? device.mode ?? raw?.commands?.mode ?? "AUTO"),
    manualAlarm: Boolean(raw?.manualAlarm ?? raw?.commands?.manualAlarm),
    wifiRSSI: numberValue(device.wifiRSSI ?? raw?.wifiRSSI),
    uptimeMs: numberValue(device.uptimeMs ?? raw?.uptimeMs ?? ((device.uptimeSec ?? raw?.uptimeSec ?? 0) * 1000) ?? device.uptime ?? raw?.uptime),
    firmware: String(device.firmware ?? device.firmwareVersion ?? raw?.firmware ?? raw?.firmwareVersion ?? ""),
    ipAddress: String(device.ip ?? device.ipAddress ?? raw?.ip ?? raw?.ipAddress ?? ""),
    deviceOnline: device.online ?? raw?.online,
    reason: String(sensor.reason ?? raw?.reason ?? ""),
    source,
    createdAt: raw?.created_at || new Date().toISOString()
  };

  if(!Number.isFinite(data.soilPercent)) data.soilPercent = soilPercentFromADC(data.soil);
  data.status = normalizeStatus(sensor.status ?? raw?.status) || computeStatus(data);
  data.risk = numberValue(sensor.risk ?? raw?.risk, computeRisk(data));
  return data;
}

function statusMeta(status){
  const map = {
    AMAN: {
      className: "aman",
      icon: "🛡️",
      terrain: "Stabil",
      desc: "Sistem monitoring aktif dan lereng berada pada kondisi normal."
    },
    WASPADA: {
      className: "waspada",
      icon: "⚠️",
      terrain: "Perlu Dipantau",
      desc: "Terjadi peningkatan parameter. Pantau grafik dan siapkan pemeriksaan lapangan."
    },
    BAHAYA: {
      className: "bahaya",
      icon: "🚨",
      terrain: "Risiko Tinggi",
      desc: "Parameter melewati batas bahaya. Aktifkan prosedur peringatan dan evakuasi bila diperlukan."
    }
  };

  return map[status] || map.AMAN;
}

function updateConnection(status, text){
  if(!els.connectionLabel) return;
  els.connectionLabel.classList.remove("online", "offline");
  if(status) els.connectionLabel.classList.add(status);
  els.connectionLabel.textContent = text;
}

function renderSettings(){
  const settings = state.settings;
  if(els.stationName) els.stationName.textContent = settings.stationName;
  if(els.stationLocation) els.stationLocation.textContent = settings.stationLocation;

  if(els.stationNameInput) els.stationNameInput.value = settings.stationName;
  if(els.locationInput) els.locationInput.value = settings.stationLocation;
  if(els.tiltWarnInput) els.tiltWarnInput.value = settings.tiltWarn;
  if(els.tiltDangerInput) els.tiltDangerInput.value = settings.tiltDanger;
  if(els.soilWarnInput) els.soilWarnInput.value = settings.soilWarn;
  if(els.soilDangerInput) els.soilDangerInput.value = settings.soilDanger;
  if(els.soilPercentWarnInput) els.soilPercentWarnInput.value = settings.soilPercentWarn;
  if(els.soilPercentDangerInput) els.soilPercentDangerInput.value = settings.soilPercentDanger;
  if(els.soilDryInput) els.soilDryInput.value = settings.soilDryADC;
  if(els.soilWetInput) els.soilWetInput.value = settings.soilWetADC;
  if(els.vibrationWarnInput) els.vibrationWarnInput.value = settings.vibrationWarn;
  if(els.vibrationDangerInput) els.vibrationDangerInput.value = settings.vibrationDanger;
  if(els.soilWetModeToggle) els.soilWetModeToggle.checked = settings.soilWetMode;
  if(els.useSoilPercentToggle) els.useSoilPercentToggle.checked = settings.useSoilPercentControl;
  if(els.sampleIntervalInput) els.sampleIntervalInput.value = settings.sampleIntervalMs;
  if(els.confirmSamplesInput) els.confirmSamplesInput.value = settings.confirmSamples;
  if(els.recoverSamplesInput) els.recoverSamplesInput.value = settings.recoverSamples;
  if(els.demoToggle) els.demoToggle.checked = settings.demoMode;
  if(els.sirenToggle) els.sirenToggle.checked = settings.sirenEnabled;
  if(els.enableSupabaseLogToggle) els.enableSupabaseLogToggle.checked = settings.enableSupabaseLog;

  if(els.supabaseStatus){
    els.supabaseStatus.textContent = supabase ? "Terhubung / Ready" : "Belum dikonfigurasi";
  }
}

function computeReasons(data){
  const reasons = [];
  const tilt = Math.abs(numberValue(data.tilt));
  const soil = numberValue(data.soil);
  const soilPercent = soilPercentValue(data);
  const vibration = Math.abs(numberValue(data.vibration));

  if(tilt >= state.settings.tiltDanger){
    reasons.push(`Tilt ${tilt.toFixed(2)}° melewati batas bahaya ${state.settings.tiltDanger}°`);
  }else if(tilt >= state.settings.tiltWarn){
    reasons.push(`Tilt ${tilt.toFixed(2)}° melewati batas waspada ${state.settings.tiltWarn}°`);
  }

  if(isSoilDangerValue(soil, soilPercent)){
    reasons.push(state.settings.useSoilPercentControl
      ? `Kelembaban tanah ${soilPercent.toFixed(0)}% melewati batas bahaya ${state.settings.soilPercentDanger}%`
      : `Nilai soil ${Math.round(soil)} melewati batas bahaya`);
  }else if(isSoilWarnValue(soil, soilPercent)){
    reasons.push(state.settings.useSoilPercentControl
      ? `Kelembaban tanah ${soilPercent.toFixed(0)}% melewati batas waspada ${state.settings.soilPercentWarn}%`
      : `Nilai soil ${Math.round(soil)} melewati batas waspada`);
  }

  if(vibration >= state.settings.vibrationDanger){
    reasons.push(`Vibration ${vibration.toFixed(2)} m/s² melewati batas bahaya ${state.settings.vibrationDanger} m/s²`);
  }else if(vibration >= state.settings.vibrationWarn){
    reasons.push(`Vibration ${vibration.toFixed(2)} m/s² melewati batas waspada ${state.settings.vibrationWarn} m/s²`);
  }

  if(!reasons.length) reasons.push("Semua parameter masih berada di bawah threshold aktif.");
  return reasons;
}

function renderReasonList(reasons){
  if(!els.reasonList) return;
  els.reasonList.innerHTML = reasons.slice(0, 4).map((reason) => `<span>${reason}</span>`).join("");
}

function formatDuration(ms){
  const total = Math.max(0, Math.floor(Number(ms) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  if(h > 0) return `${h}j ${m}m`;
  if(m > 0) return `${m}m ${sec}d`;
  return `${sec}d`;
}

function renderHealth(data){
  const now = Date.now();
  const createdAt = new Date(data.createdAt || now).getTime();
  const delayMs = Number.isFinite(createdAt) ? Math.max(0, now - createdAt) : 0;
  const lastSeenText = new Date(data.createdAt || now).toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" });
  const firmware = data.firmware || "final-firebase-control";
  const uptime = data.uptimeMs || data.uptime || 0;

  if(els.healthFirebase) els.healthFirebase.textContent = state.lastFirebaseAt ? "Online" : "Menunggu";
  if(els.healthDelay) els.healthDelay.textContent = `Delay: ${(delayMs / 1000).toFixed(1)} detik`;
  if(els.healthDevice) els.healthDevice.textContent = data.deviceOnline === false ? "Offline" : "Online";
  if(els.healthIp) els.healthIp.textContent = `IP: ${data.ipAddress || "-"}`;
  if(els.healthUptime) els.healthUptime.textContent = uptime ? formatDuration(uptime) : "-";
  if(els.healthFirmware) els.healthFirmware.textContent = `Firmware: ${firmware}`;
  if(els.healthRssi) els.healthRssi.textContent = data.wifiRSSI ? `${Math.round(data.wifiRSSI)} dBm` : "-";
  if(els.lastSeenStatus) els.lastSeenStatus.textContent = lastSeenText;
  if(els.firmwareStatus) els.firmwareStatus.textContent = firmware.length > 18 ? `${firmware.slice(0,18)}…` : firmware;
}

function renderTimeline(){
  if(!els.timelineBody) return;
  const entries = state.logs.slice(0, 8);
  if(!entries.length){
    els.timelineBody.innerHTML = `<div class="timeline-empty">Belum ada event.</div>`;
    return;
  }

  els.timelineBody.innerHTML = entries.map((item) => {
    const statusClass = String(item.status || "AMAN").toLowerCase();
    const vib = numberValue(item.vibration).toFixed(2);
    const reason = item.reason || "Parameter diterima dari sistem.";
    return `
      <div class="timeline-item ${statusClass}">
        <div class="timeline-dot"></div>
        <div class="timeline-content">
          <div><strong>${item.status}</strong><span>${item.timeText}</span></div>
          <p>${reason}</p>
          <small>Soil ${Math.round(numberValue(item.soil))} • Tilt ${numberValue(item.tilt).toFixed(2)}° • Vibration ${vib} m/s² • Risk ${Math.round(numberValue(item.risk))}%</small>
        </div>
      </div>
    `;
  }).join("");
}

function renderRecommendations(data){
  if(!els.recommendations) return;

  const tilt = Math.abs(numberValue(data.tilt));
  const soil = numberValue(data.soil);
  const vibration = Math.abs(numberValue(data.vibration));
  const items = [];

  if(data.status === "BAHAYA"){
    items.push(["Prioritas Bahaya", "Matikan aktivitas di area rawan, periksa retakan tanah, dan pastikan sirine lapangan menyala."]);
  }else if(data.status === "WASPADA"){
    items.push(["Pantau Intensif", "Parameter mulai naik. Cek pemasangan sensor, drainase, dan kondisi lereng setelah hujan."]);
  }else{
    items.push(["Kondisi Stabil", "Data masih dalam batas aman. Tetap lakukan monitoring berkala dan simpan log harian."]);
  }

  if(tilt >= state.settings.tiltWarn){
    items.push(["Kemiringan Naik", `Tilt ${tilt.toFixed(2)}° mendekati/melewati threshold. Pastikan sensor MPU/IMU tidak bergeser.`]);
  }else{
    items.push(["Kemiringan Normal", "Perubahan sudut masih rendah dan belum menunjukkan deformasi signifikan."]);
  }

  const soilPercent = soilPercentValue(data);
  if(isSoilWarnValue(soil, soilPercent)){
    const arah = state.settings.useSoilPercentControl ? `${soilPercent.toFixed(0)}% lembab` : `${state.settings.soilWetMode ? "rendah" : "tinggi"}`;
    items.push(["Tanah Sangat Lembab", `Nilai soil ${Math.round(soil)} / ${arah} sudah masuk area waspada/bahaya. Risiko meningkat bila disertai hujan dan retakan.`]);
  }else{
    items.push(["Kelembaban Terkendali", "Nilai soil belum melewati batas waspada yang tersimpan di panel admin."]);
  }

  if(vibration >= state.settings.vibrationWarn){
    items.push(["Getaran Terdeteksi", `Vibration ${vibration.toFixed(2)} m/s². Periksa kemungkinan gempa kecil, benturan, atau sensor tidak kuat terpasang.`]);
  }

  if(data.reason){
    items.push(["Alasan Controller", data.reason]);
  }

  els.recommendations.innerHTML = items.map(([title, body]) => `
    <div class="recommendation-item">
      <strong>${title}</strong>
      <p>${body}</p>
    </div>
  `).join("");
}

function renderData(data){
  state.current = data;
  const meta = statusMeta(data.status);
  const risk = numberValue(data.risk, computeRisk(data));
  const reasons = data.reason ? [data.reason, ...computeReasons(data).filter((reason) => reason !== data.reason)] : computeReasons(data);
  const stability = Math.max(0, 100 - risk);
  const time = new Date(data.createdAt || Date.now());
  const timeText = time.toLocaleTimeString("id-ID", { timeZone: "Asia/Jakarta" });

  els.statusCard?.classList.remove("aman", "waspada", "bahaya");
  els.statusCard?.classList.add(meta.className);
  if(els.statusText) els.statusText.textContent = data.status;
  if(els.statusDesc) els.statusDesc.textContent = meta.desc;
  if(els.statusIcon) els.statusIcon.textContent = meta.icon;
  if(els.lastUpdate) els.lastUpdate.textContent = timeText;
  if(els.riskScore) els.riskScore.textContent = `${risk}%`;
  if(els.riskFill) els.riskFill.style.width = `${risk}%`;

  if(els.soil) els.soil.textContent = Math.round(data.soil);
  if(els.soilPercentNote) els.soilPercentNote.textContent = `ADC • ${soilPercentValue(data).toFixed(0)}% lembab`;
  if(els.tilt) els.tilt.textContent = `${numberValue(data.tilt).toFixed(2)}°`;
  if(els.x) els.x.textContent = numberValue(data.x).toFixed(2);
  if(els.y) els.y.textContent = numberValue(data.y).toFixed(2);
  if(els.z) els.z.textContent = numberValue(data.z).toFixed(2);
  if(els.vibration) els.vibration.textContent = `${numberValue(data.vibration).toFixed(2)}`;
  if(els.modeStatus) els.modeStatus.textContent = String(data.mode || "AUTO").toUpperCase();
  if(els.wifiStatus) els.wifiStatus.textContent = data.wifiRSSI ? `${Math.round(data.wifiRSSI)} dBm` : "-";
  if(els.reasonStatus) els.reasonStatus.textContent = reasons[0] || "-";
  if(els.alarmStatus) els.alarmStatus.textContent = data.mute ? "MUTED" : "AKTIF";
  if(els.onlineStatus) els.onlineStatus.textContent = "ONLINE";
  if(els.stabilityValue) els.stabilityValue.textContent = `${stability}%`;
  if(els.gaugeValue) els.gaugeValue.textContent = `${numberValue(data.tilt).toFixed(2)}°`;
  if(els.terrainState) els.terrainState.textContent = meta.terrain;
  if(els.dataSourceLabel) els.dataSourceLabel.textContent = `Live dari ${data.source}`;

  const angle = Math.max(-90, Math.min(90, numberValue(data.tilt) * 7));
  els.gaugeNeedle?.style.setProperty("--gauge-rotation", `${angle}deg`);

  renderReasonList(reasons);
  renderRecommendations({ ...data, reason: reasons[0] });
  renderHealth(data);
  pushChart(state.charts.tilt, timeText, numberValue(data.tilt));
  pushChart(state.charts.soil, timeText, numberValue(data.soil));
  pushChart(state.charts.risk, timeText, risk);
  pushChart(state.charts.vibration, timeText, numberValue(data.vibration));
  appendLog({ ...data, risk, timeText, reason: reasons[0] });
  controlBrowserSiren(data.status, data.mute);
}

function appendLog(data){
  const latest = state.logs[0];
  const shouldSkip = latest
    && latest.status === data.status
    && latest.tilt === data.tilt
    && latest.soil === data.soil
    && latest.vibration === data.vibration
    && Date.now() - new Date(latest.createdAt).getTime() < 1200;

  if(shouldSkip) return;

  state.logs.unshift({
    createdAt: data.createdAt || new Date().toISOString(),
    timeText: data.timeText || new Date().toLocaleTimeString("id-ID"),
    status: data.status,
    tilt: numberValue(data.tilt),
    soil: numberValue(data.soil),
    soilPercent: soilPercentValue(data),
    risk: numberValue(data.risk),
    vibration: numberValue(data.vibration),
    mute: Boolean(data.mute),
    reason: data.reason || computeReasons(data)[0],
    source: data.source || "Firebase"
  });

  state.logs = state.logs.slice(0, 120);
  saveLogs();
  renderLogs();
  renderTimeline();
  maybeSaveToSupabase(data);
}

function renderLogs(){
  if(!els.logBody) return;
  const query = (els.searchLog?.value || "").toLowerCase();
  const rows = state.logs
    .filter((item) => `${item.timeText} ${item.status} ${item.source} ${item.reason || ""}`.toLowerCase().includes(query))
    .slice(0, 45)
    .map((item) => {
      const statusClass = String(item.status || "AMAN").toLowerCase();
      return `
        <tr>
          <td>${item.timeText}</td>
          <td><span class="badge ${statusClass}">${item.status}</span></td>
          <td>${numberValue(item.tilt).toFixed(2)}°</td>
          <td>${Math.round(numberValue(item.soil))}</td>
          <td>${Math.round(numberValue(item.risk))}%</td>
          <td>${numberValue(item.vibration).toFixed(2)}</td>
          <td>${item.mute ? "Muted" : "Aktif"}</td>
          <td class="reason-cell">${item.reason || "-"}</td>
          <td>${item.source}</td>
        </tr>
      `;
    }).join("");

  els.logBody.innerHTML = rows || `<tr><td colspan="9">Belum ada data monitoring.</td></tr>`;
  renderTimeline();
  if(els.logCounter) els.logCounter.textContent = `${state.logs.length} data tersimpan di browser`;
}

function startFirebase(){
  if(DATA_SOURCE === "supabase") return;
  updateConnection("", "Menghubungkan Firebase...");

  onValue(ref(db, FIREBASE_ROOT_PATH), (snapshot) => {
    const raw = snapshot.val();
    state.lastFirebaseAt = Date.now();
    updateConnection("online", "Firebase Online");

    if(!raw){
      if(els.onlineStatus) els.onlineStatus.textContent = "NO DATA";
      if(els.healthDevice) els.healthDevice.textContent = "Belum ada data";
      if(els.healthFirebase) els.healthFirebase.textContent = "Online";
      if(els.statusDesc) els.statusDesc.textContent = "Firebase sudah tersambung, tetapi ESP32 belum mengirim data sensor.";
      return;
    }

    const data = normalizeData(raw, "Firebase");
    renderData(data);
  }, (error) => {
    console.error(error);
    updateConnection("offline", "Firebase Error / Rules");
    if(els.onlineStatus) els.onlineStatus.textContent = "ERROR";
  });
}

function startSupabaseRealtime(){
  if(!supabase){
    if(els.supabaseStatus) els.supabaseStatus.textContent = "Belum dikonfigurasi";
    return;
  }

  if(els.supabaseStatus) els.supabaseStatus.textContent = "Realtime aktif";

  supabase
    .channel("sensor_readings_live")
    .on("postgres_changes", {
      event: "INSERT",
      schema: "public",
      table: "sensor_readings"
    }, (payload) => {
      if(DATA_SOURCE === "supabase" || DATA_SOURCE === "hybrid"){
        const data = normalizeData(payload.new, "Supabase");
        renderData(data);
        updateConnection("online", "Supabase Online");
      }
    })
    .subscribe((status) => {
      if(els.supabaseStatus) els.supabaseStatus.textContent = `Realtime ${status}`;
    });
}

async function maybeSaveToSupabase(data){
  if(!supabase || !state.settings.enableSupabaseLog) return;

  const now = Date.now();
  const important = data.status === "BAHAYA";
  if(!important && now - state.lastSupabaseInsertAt < 10000) return;
  state.lastSupabaseInsertAt = now;

  const payload = {
    station_id: state.settings.stationName,
    status: data.status,
    tilt: numberValue(data.tilt),
    soil: numberValue(data.soil),
    vibration: numberValue(data.vibration),
    roll: numberValue(data.roll),
    pitch: numberValue(data.pitch),
    x: numberValue(data.x),
    y: numberValue(data.y),
    z: numberValue(data.z),
    risk: numberValue(data.risk),
    alarm_muted: Boolean(data.mute),
    mode: data.mode || "AUTO",
    reason: data.reason || "",
    source: data.source || "Firebase"
  };

  const { error } = await supabase.from("sensor_readings").insert(payload);
  if(error){
    console.warn("Supabase insert gagal:", error.message);
    if(els.supabaseStatus) els.supabaseStatus.textContent = "Insert gagal / cek RLS";
  }
}

async function setAlarmMute(muted, durationSec = 0){
  if(!requireAdmin("mengirim perintah alarm")) return;
  try{
    await Promise.all([
      set(ref(db, "mute"), muted),
      update(ref(db, "commands"), {
        alarmMuted: muted,
        muteDurationSec: muted ? Number(durationSec) : 0,
        updatedAt: new Date().toISOString()
      })
    ]);

    if(supabase){
      await supabase.from("device_commands").insert({
        command: muted ? "MUTE_ALARM" : "UNMUTE_ALARM",
        value: { muted },
        actor: "web_admin"
      });
    }

    if(state.current){
      renderData({ ...state.current, mute: muted, source: state.current.source || "Firebase" });
    }
  }catch(error){
    console.error(error);
    alert("Gagal mengirim perintah alarm. Cek Firebase rules / koneksi internet.");
  }
}

async function publishSettingsToFirebase(){
  if(!requireAdmin("mengirim config ke Firebase")) return;
  try{
    await update(ref(db, "/"), {
      "config/stationName": state.settings.stationName,
      "config/stationLocation": state.settings.stationLocation,
      "config/tiltWarn": Number(state.settings.tiltWarn),
      "config/tiltDanger": Number(state.settings.tiltDanger),
      "config/soilWarn": Number(state.settings.soilWarn),
      "config/soilDanger": Number(state.settings.soilDanger),
      "config/soilWetMode": Boolean(state.settings.soilWetMode),
      "config/useSoilPercentControl": Boolean(state.settings.useSoilPercentControl),
      "config/soilPercentWarn": Number(state.settings.soilPercentWarn),
      "config/soilPercentDanger": Number(state.settings.soilPercentDanger),
      "config/vibrationWarn": Number(state.settings.vibrationWarn),
      "config/vibrationDanger": Number(state.settings.vibrationDanger),
      "config/sampleIntervalMs": Number(state.settings.sampleIntervalMs),
      "config/confirmSamples": Number(state.settings.confirmSamples),
      "config/recoverSamples": Number(state.settings.recoverSamples),
      "config/timezone": "Asia/Jakarta",
      "config/locale": "id-ID",
      "config/updatedAt": new Date().toISOString(),
      "calibration/soilDryADC": Number(state.settings.soilDryADC),
      "calibration/soilWetADC": Number(state.settings.soilWetADC),
      "calibration/preset": "Indonesia tropis - tanah basah"
    });
    alert("Config + kalibrasi berhasil dikirim ke Firebase.");
  }catch(error){
    console.error(error);
    alert("Config gagal dikirim ke Firebase.");
  }
}

function openAdmin(){
  els.adminOverlay.hidden = false;
  els.adminDrawer.classList.add("open");
  els.adminDrawer.setAttribute("aria-hidden", "false");
  renderAdminAuth();
}

function closeAdmin(){
  els.adminDrawer.classList.remove("open");
  els.adminDrawer.setAttribute("aria-hidden", "true");
  setTimeout(() => {
    els.adminOverlay.hidden = true;
  }, 260);
}

function isAdmin(){
  return sessionStorage.getItem("landslide_admin") === "true";
}

function requireAdmin(actionName = "mengubah sistem"){
  if(isAdmin()) return true;
  openAdmin();
  if(els.adminError){
    els.adminError.textContent = `Login admin dulu sebelum ${actionName}.`;
  }
  setTimeout(() => els.adminPin?.focus(), 80);
  return false;
}

function renderAdminAuth(){
  const admin = isAdmin();
  if(els.adminLogin) els.adminLogin.hidden = admin;
  if(els.adminPanel) els.adminPanel.hidden = !admin;
  if(els.adminError) els.adminError.textContent = "";
  renderSettings();
}

function loginAdmin(){
  const pin = els.adminPin?.value || "";
  if(pin === ADMIN_PIN){
    sessionStorage.setItem("landslide_admin", "true");
    if(els.adminPin) els.adminPin.value = "";
    renderAdminAuth();
  }else if(els.adminError){
    els.adminError.textContent = "PIN salah. Default masih admin123 jika belum diganti di script.js.";
  }
}

function logoutAdmin(){
  sessionStorage.removeItem("landslide_admin");
  renderAdminAuth();
}

function collectSettingsFromForm(){
  state.settings = {
    ...state.settings,
    stationName: els.stationNameInput?.value.trim() || defaultSettings.stationName,
    stationLocation: els.locationInput?.value.trim() || defaultSettings.stationLocation,
    tiltWarn: numberValue(els.tiltWarnInput?.value, defaultSettings.tiltWarn),
    tiltDanger: numberValue(els.tiltDangerInput?.value, defaultSettings.tiltDanger),
    soilWarn: numberValue(els.soilWarnInput?.value, defaultSettings.soilWarn),
    soilDanger: numberValue(els.soilDangerInput?.value, defaultSettings.soilDanger),
    soilWetMode: Boolean(els.soilWetModeToggle?.checked),
    useSoilPercentControl: Boolean(els.useSoilPercentToggle?.checked),
    soilDryADC: numberValue(els.soilDryInput?.value, defaultSettings.soilDryADC),
    soilWetADC: numberValue(els.soilWetInput?.value, defaultSettings.soilWetADC),
    soilPercentWarn: numberValue(els.soilPercentWarnInput?.value, defaultSettings.soilPercentWarn),
    soilPercentDanger: numberValue(els.soilPercentDangerInput?.value, defaultSettings.soilPercentDanger),
    vibrationWarn: numberValue(els.vibrationWarnInput?.value, defaultSettings.vibrationWarn),
    vibrationDanger: numberValue(els.vibrationDangerInput?.value, defaultSettings.vibrationDanger),
    sampleIntervalMs: numberValue(els.sampleIntervalInput?.value, defaultSettings.sampleIntervalMs),
    confirmSamples: numberValue(els.confirmSamplesInput?.value, defaultSettings.confirmSamples),
    recoverSamples: numberValue(els.recoverSamplesInput?.value, defaultSettings.recoverSamples),
    demoMode: Boolean(els.demoToggle?.checked),
    sirenEnabled: Boolean(els.sirenToggle?.checked),
    enableSupabaseLog: Boolean(els.enableSupabaseLogToggle?.checked)
  };

  if(state.settings.tiltWarn >= state.settings.tiltDanger){
    state.settings.tiltDanger = state.settings.tiltWarn + 1;
  }

  if(state.settings.soilWetMode){
    // Mode basah bawaan: nilai ADC makin kecil = makin bahaya.
    if(state.settings.soilWarn <= state.settings.soilDanger){
      state.settings.soilWarn = state.settings.soilDanger + 100;
    }
  }else if(state.settings.soilWarn >= state.settings.soilDanger){
    state.settings.soilDanger = state.settings.soilWarn + 50;
  }

  if(state.settings.soilPercentWarn >= state.settings.soilPercentDanger){
    state.settings.soilPercentDanger = state.settings.soilPercentWarn + 5;
  }

  if(Math.abs(state.settings.soilDryADC - state.settings.soilWetADC) < 10){
    state.settings.soilWetADC = state.settings.soilWetMode
      ? state.settings.soilDryADC - 500
      : state.settings.soilDryADC + 500;
  }

  if(state.settings.vibrationWarn >= state.settings.vibrationDanger){
    state.settings.vibrationDanger = state.settings.vibrationWarn + .5;
  }

  state.settings.sampleIntervalMs = Math.max(500, Math.min(10000, Math.round(state.settings.sampleIntervalMs)));
  state.settings.confirmSamples = Math.max(1, Math.min(10, Math.round(state.settings.confirmSamples)));
  state.settings.recoverSamples = Math.max(1, Math.min(20, Math.round(state.settings.recoverSamples)));
}

function saveAdminSettings(){
  if(!requireAdmin("menyimpan pengaturan")) return;
  collectSettingsFromForm();
  saveSettings();
  renderSettings();
  toggleDemoMode();
  if(state.current) renderData({ ...state.current, status: computeStatus(state.current), risk: computeRisk(state.current) });
  alert("Pengaturan lokal tersimpan.");
}

function resetSettings(){
  if(!requireAdmin("reset pengaturan")) return;
  state.settings = { ...defaultSettings };
  saveSettings();
  renderSettings();
  toggleDemoMode();
}

function exportCsv(){
  const header = ["created_at", "time", "status", "tilt", "soil", "soil_percent", "risk", "vibration", "alarm", "reason", "source"];
  const rows = state.logs.map((item) => [
    item.createdAt,
    item.timeText,
    item.status,
    numberValue(item.tilt).toFixed(2),
    Math.round(numberValue(item.soil)),
    numberValue(item.soilPercent).toFixed(0),
    Math.round(numberValue(item.risk)),
    numberValue(item.vibration).toFixed(2),
    item.mute ? "Muted" : "Aktif",
    item.reason || "-",
    item.source
  ]);

  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(","))
    .join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `riwayat-landslide-${new Date().toISOString().slice(0,10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function exportSummaryTxt(){
  const logs = state.logs;
  const highestRisk = logs.reduce((max, item) => Math.max(max, numberValue(item.risk)), 0);
  const maxTilt = logs.reduce((max, item) => Math.max(max, Math.abs(numberValue(item.tilt))), 0);
  const maxVibration = logs.reduce((max, item) => Math.max(max, Math.abs(numberValue(item.vibration))), 0);
  const maxSoilPercent = logs.reduce((max, item) => Math.max(max, numberValue(item.soilPercent)), 0);
  const dangerCount = logs.filter((item) => item.status === "BAHAYA").length;
  const warnCount = logs.filter((item) => item.status === "WASPADA").length;
  const mutedCount = logs.filter((item) => item.mute).length;
  const latest = logs[0];

  const content = [
    "RINGKASAN PENGUJIAN LERENGWATCH",
    "=================================",
    `Tanggal export : ${new Date().toLocaleString("id-ID", { timeZone: "Asia/Jakarta" })} WIB`,
    `Stasiun        : ${state.settings.stationName}`,
    `Lokasi         : ${state.settings.stationLocation}`,
    `Data log       : ${logs.length} baris`,
    "",
    "HASIL UTAMA",
    `Status terakhir: ${latest?.status || "-"}`,
    `Risk maksimum : ${highestRisk}%`,
    `Tilt maksimum : ${maxTilt.toFixed(2)} derajat`,
    `Vibration maks: ${maxVibration.toFixed(2)} m/s2`,
    `Soil maks     : ${maxSoilPercent.toFixed(0)}% lembab`,
    `Waspada       : ${warnCount} event`,
    `Bahaya        : ${dangerCount} event`,
    `Alarm muted   : ${mutedCount} event`,
    "",
    "CATATAN SISTEM",
    "Sistem mengendalikan alarm peringatan dini berbasis feedback soil moisture dan ADXL345.",
    "Vibration dicatat sebagai parameter monitoring gempa/getaran, sehingga log mendukung judul longsor dan gempa.",
    "Threshold, mode, mute, kalibrasi, dan test alarm dikendalikan melalui Firebase RTDB."
  ].join("
");

  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `ringkasan-lerengwatch-${new Date().toISOString().slice(0,10)}.txt`;
  link.click();
  URL.revokeObjectURL(url);
}

function clearLogs(){
  if(!confirm("Bersihkan riwayat yang tersimpan di browser?")) return;
  state.logs = [];
  saveLogs();
  renderLogs();
  renderTimeline();
}

function controlBrowserSiren(status, muted){
  const shouldPlay = state.settings.sirenEnabled && state.userInteracted && status === "BAHAYA" && !muted;

  if(!shouldPlay){
    stopSiren();
    return;
  }

  if(state.sirenTimer) return;
  state.sirenTimer = window.setInterval(playBeep, 850);
  playBeep();
}

function playBeep(){
  try{
    state.audioCtx = state.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const oscillator = state.audioCtx.createOscillator();
    const gain = state.audioCtx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(.0001, state.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(.18, state.audioCtx.currentTime + .03);
    gain.gain.exponentialRampToValueAtTime(.0001, state.audioCtx.currentTime + .28);
    oscillator.connect(gain).connect(state.audioCtx.destination);
    oscillator.start();
    oscillator.stop(state.audioCtx.currentTime + .3);
  }catch(error){
    stopSiren();
  }
}

function stopSiren(){
  if(state.sirenTimer){
    clearInterval(state.sirenTimer);
    state.sirenTimer = null;
  }
}

function toggleDemoMode(){
  if(state.demoTimer){
    clearInterval(state.demoTimer);
    state.demoTimer = null;
  }

  if(!state.settings.demoMode) return;

  let t = 0;
  state.demoTimer = setInterval(() => {
    t += .36;
    const demo = {
      soil: 3060 + Math.sin(t * .7) * 70 + (Math.sin(t * .2) + 1) * 35,
      tilt: 7.4 + Math.sin(t) * 4.8 + Math.max(0, Math.sin(t * .32)) * 2.2,
      x: 4.5 + Math.sin(t * 1.4) * .7,
      y: 8.4 + Math.cos(t * 1.1) * .7,
      z: -2.2 + Math.sin(t * .8) * .4,
      vibration: Math.max(0, .5 + Math.sin(t * 1.8) * .4 + Math.max(0, Math.sin(t * .4)) * 1.2),
      mute: state.current?.mute || false,
      mode: state.current?.mode || "AUTO",
      wifiRSSI: -55,
      createdAt: new Date().toISOString(),
      source: "Demo"
    };
    demo.status = computeStatus(demo);
    demo.risk = computeRisk(demo);
    renderData(demo);
  }, 2300);
}

async function sendCommand(payload){
  if(!requireAdmin("mengirim command ke perangkat")) return;
  try{
    await update(ref(db, "commands"), {
      ...payload,
      updatedAt: new Date().toISOString()
    });

    if(supabase){
      await supabase.from("device_commands").insert({
        command: Object.keys(payload).join(","),
        value: payload,
        actor: "web_admin"
      });
    }
  }catch(error){
    console.error(error);
    alert("Gagal mengirim command ke Firebase RTDB.");
  }
}

function setControlMode(mode){
  return sendCommand({ mode });
}

function setManualAlarm(value){
  return sendCommand({ manualAlarm: Boolean(value) });
}

function testAlarm(){
  return sendCommand({ testAlarm: true });
}

function calibrateSensor(){
  if(!confirm("Kalibrasi baseline ADXL345 sekarang? Pastikan alat diam dan posisi lereng dianggap normal.")) return;
  return sendCommand({ calibrate: true });
}

function applyIndonesiaPreset(){
  if(!requireAdmin("menerapkan preset")) return;
  state.settings = {
    ...state.settings,
    stationLocation: "Indonesia - WIB",
    tiltWarn: 5,
    tiltDanger: 9,
    soilWetMode: true,
    useSoilPercentControl: true,
    soilDryADC: 3000,
    soilWetADC: 1200,
    soilPercentWarn: 65,
    soilPercentDanger: 80,
    soilWarn: 1800,
    soilDanger: 1400,
    vibrationWarn: 1.2,
    vibrationDanger: 2.8,
    sampleIntervalMs: 2000,
    confirmSamples: 3,
    recoverSamples: 5
  };
  saveSettings();
  renderSettings();
  alert("Preset Indonesia diterapkan lokal. Klik Kirim Config ke Firebase agar ESP32 ikut memakai preset ini.");
}

function applyQuickPreset(type){
  if(!requireAdmin("menerapkan preset cepat")) return;
  const presets = {
    normal: {
      label: "Tanah Normal",
      patch: { soilPercentWarn: 65, soilPercentDanger: 80, tiltWarn: 5, tiltDanger: 9, vibrationWarn: 1.2, vibrationDanger: 2.8 }
    },
    rain: {
      label: "Hujan / Basah",
      patch: { soilPercentWarn: 58, soilPercentDanger: 75, tiltWarn: 4.5, tiltDanger: 8, vibrationWarn: 1.2, vibrationDanger: 2.8 }
    },
    dry: {
      label: "Tanah Kering",
      patch: { soilPercentWarn: 72, soilPercentDanger: 88, tiltWarn: 5.5, tiltDanger: 10, vibrationWarn: 1.4, vibrationDanger: 3.1 }
    },
    quake: {
      label: "Getaran / Gempa",
      patch: { soilPercentWarn: 65, soilPercentDanger: 80, tiltWarn: 5, tiltDanger: 9, vibrationWarn: .8, vibrationDanger: 1.8 }
    }
  };

  const selected = presets[type] || presets.normal;
  state.settings = { ...state.settings, ...selected.patch, useSoilPercentControl: true, soilWetMode: true };
  saveSettings();
  renderSettings();
  if(state.current) renderData({ ...state.current, status: computeStatus(state.current), risk: computeRisk(state.current), source: state.current.source || "Firebase" });
  alert(`${selected.label} diterapkan lokal. Klik Kirim Config Firebase agar ESP32 ikut memakai preset ini.`);
}

async function setCurrentSoilCalibration(kind){
  if(!requireAdmin("mengubah kalibrasi soil")) return;
  const currentSoil = Math.round(numberValue(state.current?.soil));
  const isDry = kind === "dry";
  const label = isDry ? "kering/normal" : "basah/jenuh";
  if(!state.current){
    alert("Belum ada data soil dari Firebase. Tunggu ESP32 online dulu.");
    return;
  }
  if(!confirm(`Set nilai soil saat ini (${currentSoil} ADC) sebagai tanah ${label}?`)) return;

  if(isDry){
    state.settings.soilDryADC = currentSoil;
    await sendCommand({ setCurrentSoilAsDry: true });
  }else{
    state.settings.soilWetADC = currentSoil;
    await sendCommand({ setCurrentSoilAsWet: true });
  }

  saveSettings();
  renderSettings();
  await publishSettingsToFirebase();
}

function bindEvents(){
  els.muteBtn?.addEventListener("click", () => setAlarmMute(true));
  els.mute5Btn?.addEventListener("click", () => setAlarmMute(true, 300));
  els.unmuteBtn?.addEventListener("click", () => setAlarmMute(false));
  els.testAlarmBtn?.addEventListener("click", testAlarm);
  els.calibrateBtn?.addEventListener("click", calibrateSensor);
  els.autoModeBtn?.addEventListener("click", () => setControlMode("AUTO"));
  els.manualModeBtn?.addEventListener("click", () => setControlMode("MANUAL"));
  els.manualAlarmOnBtn?.addEventListener("click", () => setManualAlarm(true));
  els.manualAlarmOffBtn?.addEventListener("click", () => setManualAlarm(false));
  els.setSoilDryBtn?.addEventListener("click", () => setCurrentSoilCalibration("dry"));
  els.setSoilWetBtn?.addEventListener("click", () => setCurrentSoilCalibration("wet"));
  els.indonesiaPresetBtn?.addEventListener("click", applyIndonesiaPreset);
  els.presetNormalBtn?.addEventListener("click", () => applyQuickPreset("normal"));
  els.presetRainBtn?.addEventListener("click", () => applyQuickPreset("rain"));
  els.presetDryBtn?.addEventListener("click", () => applyQuickPreset("dry"));
  els.presetQuakeBtn?.addEventListener("click", () => applyQuickPreset("quake"));
  els.refreshBtn?.addEventListener("click", () => window.location.reload());
  els.exportCsvBtn?.addEventListener("click", exportCsv);
  els.exportTxtBtn?.addEventListener("click", exportSummaryTxt);
  els.clearLogBtn?.addEventListener("click", clearLogs);
  els.searchLog?.addEventListener("input", renderLogs);

  els.adminOpen?.addEventListener("click", openAdmin);
  els.adminClose?.addEventListener("click", closeAdmin);
  els.adminOverlay?.addEventListener("click", closeAdmin);
  els.adminLoginBtn?.addEventListener("click", loginAdmin);
  els.adminPin?.addEventListener("keydown", (event) => {
    if(event.key === "Enter") loginAdmin();
  });
  els.adminLogoutBtn?.addEventListener("click", logoutAdmin);
  els.saveSettingsBtn?.addEventListener("click", saveAdminSettings);
  els.resetSettingsBtn?.addEventListener("click", resetSettings);
  els.publishSettingsBtn?.addEventListener("click", publishSettingsToFirebase);
}

function boot(){
  tickClock();
  setInterval(tickClock, 1000);
  setupCharts();
  renderSettings();
  renderLogs();
  renderTimeline();
  bindEvents();
  startFirebase();
  // Supabase tidak dipakai pada paket final ini; Firebase RTDB menjadi sumber utama.
  toggleDemoMode();

  setInterval(() => {
    if(DATA_SOURCE !== "supabase" && state.lastFirebaseAt && Date.now() - state.lastFirebaseAt > 30000){
      updateConnection("offline", "Firebase Timeout");
      if(els.onlineStatus) els.onlineStatus.textContent = "TIMEOUT";
      if(els.healthFirebase) els.healthFirebase.textContent = "Timeout";
    }
  }, 5000);
}

boot();
