#include <WiFi.h>
#include <Wire.h>
#include <math.h>

#include <Firebase_ESP_Client.h>

#include <Adafruit_Sensor.h>
#include <Adafruit_ADXL345_U.h>

#include "addons/TokenHelper.h"
#include "addons/RTDBHelper.h"

// =========================================================
// SMART LANDSLIDE & EARTHQUAKE CONTROL SYSTEM
// ESP32 + ADXL345 + Soil Moisture + Firebase RTDB
// Versi final project: state machine, risk score, hysteresis,
// remote config, mode auto/manual, alarm bertingkat, self-test,
// kalibrasi, heartbeat, dan kompatibel dengan path lama.
// =========================================================

// ================= WIFI =================
#define WIFI_SSID "BONDANNN"
#define WIFI_PASSWORD "12345678"

// ================= FIREBASE RTDB =================
#define API_KEY "AIzaSyBbrSYhhFZLaVTjRZvBQa_0UgaoPzuohro"
#define DATABASE_URL "https://monitoring-gempa-longsor-default-rtdb.asia-southeast1.firebasedatabase.app/"

// ================= PIN =================
#define SOIL_PIN 34
#define BUZZER_PIN 26      // buzzer active LOW: LOW = bunyi, HIGH = mati

// ================= SENSOR =================
Adafruit_ADXL345_Unified accel = Adafruit_ADXL345_Unified(12345);

// ================= FIREBASE =================
FirebaseData fbdo;
FirebaseAuth auth;
FirebaseConfig config;

// ================= VERSION =================
const char* FIRMWARE_VERSION = "final-firebase-control-v1.1-indonesia-calibration";

// ================= REMOTE CONFIG DEFAULT =================
// Preset Indonesia: tanah tropis/cenderung basah, memakai persen kelembaban setelah kalibrasi.
// Soil sensor pada project awal diasumsikan: nilai ADC makin kecil = tanah makin basah/bahaya.
// Jika sensor kamu kebalik, ubah soilWetMode menjadi false dari Firebase /config.
int SOIL_WASPADA = 1800;
int SOIL_BAHAYA  = 1400;
bool soilWetMode = true;       // true: soil <= threshold berbahaya, false: soil >= threshold berbahaya

// Kalibrasi soil. Default awal untuk Indonesia dibuat konservatif, tetapi tetap wajib disesuaikan lapangan.
// Caranya: baca nilai tanah kering dan tanah sangat basah/jenuh dari dashboard, lalu simpan ke Firebase.
int SOIL_DRY_ADC = 3000;       // nilai ADC saat tanah kering/normal
int SOIL_WET_ADC = 1200;       // nilai ADC saat tanah basah/jenuh
bool useSoilPercentControl = true;
float SOIL_PERCENT_WASPADA = 65.0;
float SOIL_PERCENT_BAHAYA  = 80.0;

float TILT_WASPADA = 5.0;      // preset lebih sensitif untuk lereng basah/tropis
float TILT_BAHAYA  = 9.0;

float VIB_WASPADA = 1.2;       // m/s^2, getaran ringan
float VIB_BAHAYA  = 2.8;       // m/s^2, getaran kuat

int confirmSamples = 3;        // berapa sampel berturut-turut untuk naik status
int recoverSamples = 5;        // berapa sampel stabil untuk turun status
unsigned long sampleIntervalMs = 2000;
unsigned long configIntervalMs = 10000;
unsigned long heartbeatIntervalMs = 5000;

// ================= CONTROL MODE =================
String controlMode = "AUTO";   // AUTO / MANUAL
bool manualAlarm = false;
bool mute = false;
bool lastMute = false;
unsigned long muteStartMs = 0;
unsigned long muteDurationMs = 0;  // 0 = mute sampai user unmute

// ================= FILTER & BASELINE =================
const float EMA_ALPHA = 0.35;   // filter noise sensor
bool filterReady = false;

float soilFiltered = 0;
float soilMoisturePercent = 0;
float rollFiltered = 0;
float pitchFiltered = 0;
float tiltFiltered = 0;
float vibrationFiltered = 0;
float xFiltered = 0;
float yFiltered = 0;
float zFiltered = 0;

float baselineRoll = 0;
float baselinePitch = 0;

float previousSoil = 0;
float previousTilt = 0;
float previousVibration = 0;

// ================= STATE MACHINE =================
// 0 = AMAN, 1 = WASPADA, 2 = BAHAYA
int stateLevel = 0;
int promoteCounter = 0;
int recoverCounter = 0;
String status = "AMAN";
String reason = "Inisialisasi";
int riskScore = 0;

// ================= TIMING =================
unsigned long lastSampleMs = 0;
unsigned long lastConfigMs = 0;
unsigned long lastHeartbeatMs = 0;
unsigned long testAlarmUntilMs = 0;

// =========================================================
// HELPER
// =========================================================
float ema(float previous, float current) {
  return previous + EMA_ALPHA * (current - previous);
}

String levelToStatus(int level) {
  if (level >= 2) return "BAHAYA";
  if (level == 1) return "WASPADA";
  return "AMAN";
}

int clampInt(int value, int minimum, int maximum) {
  if (value < minimum) return minimum;
  if (value > maximum) return maximum;
  return value;
}

float clampFloat(float value, float minimum, float maximum) {
  if (value < minimum) return minimum;
  if (value > maximum) return maximum;
  return value;
}

float soilPercentFromAdc(float soilAdc) {
  // Mengubah ADC menjadi estimasi kelembaban 0-100% berdasarkan kalibrasi kering dan basah.
  // soilWetMode true  : ADC turun saat basah.
  // soilWetMode false : ADC naik saat basah.
  float dry = SOIL_DRY_ADC;
  float wet = SOIL_WET_ADC;

  if (fabs(dry - wet) < 10.0f) {
    return 0;
  }

  float percent;
  if (soilWetMode) {
    percent = ((dry - soilAdc) / (dry - wet)) * 100.0f;
  } else {
    percent = ((soilAdc - dry) / (wet - dry)) * 100.0f;
  }

  return clampFloat(percent, 0.0f, 100.0f);
}

int percentFromRange(float value, float warnValue, float dangerValue, bool lowerIsDanger) {
  // Menghasilkan 0-100 berdasarkan posisi nilai terhadap threshold.
  if (lowerIsDanger) {
    if (value >= warnValue) return 0;
    if (value <= dangerValue) return 100;
    return (int)(((warnValue - value) / max(1.0f, warnValue - dangerValue)) * 100.0f);
  }

  if (value <= warnValue) return 0;
  if (value >= dangerValue) return 100;
  return (int)(((value - warnValue) / max(1.0f, dangerValue - warnValue)) * 100.0f);
}

bool soilWarnCondition(float soil) {
  if (useSoilPercentControl) return soilMoisturePercent >= SOIL_PERCENT_WASPADA;
  return soilWetMode ? soil <= SOIL_WASPADA : soil >= SOIL_WASPADA;
}

bool soilDangerCondition(float soil) {
  if (useSoilPercentControl) return soilMoisturePercent >= SOIL_PERCENT_BAHAYA;
  return soilWetMode ? soil <= SOIL_BAHAYA : soil >= SOIL_BAHAYA;
}

// =========================================================
// SENSOR PROCESSING
// =========================================================
void readSensor() {
  int soilRaw = analogRead(SOIL_PIN);

  sensors_event_t event;
  accel.getEvent(&event);

  float x = event.acceleration.x;
  float y = event.acceleration.y;
  float z = event.acceleration.z;

  // Roll dan pitch dalam derajat.
  float roll = atan2(y, z) * 180.0 / PI;
  float pitch = atan2(-x, sqrt((y * y) + (z * z))) * 180.0 / PI;

  // Tilt dihitung sebagai perubahan dari baseline saat alat pertama hidup / dikalibrasi.
  float relativeRoll = roll - baselineRoll;
  float relativePitch = pitch - baselinePitch;
  float tilt = max(fabs(relativeRoll), fabs(relativePitch));

  // Getaran/gempa dari selisih magnitude percepatan terhadap gravitasi normal.
  float totalAccel = sqrt((x * x) + (y * y) + (z * z));
  float vibration = fabs(totalAccel - 9.81);

  if (!filterReady) {
    soilFiltered = soilRaw;
    rollFiltered = roll;
    pitchFiltered = pitch;
    tiltFiltered = tilt;
    vibrationFiltered = vibration;
    xFiltered = x;
    yFiltered = y;
    zFiltered = z;
    previousSoil = soilRaw;
    previousTilt = tilt;
    previousVibration = vibration;
    filterReady = true;
  } else {
    soilFiltered = ema(soilFiltered, soilRaw);
    rollFiltered = ema(rollFiltered, roll);
    pitchFiltered = ema(pitchFiltered, pitch);
    tiltFiltered = ema(tiltFiltered, tilt);
    vibrationFiltered = ema(vibrationFiltered, vibration);
    xFiltered = ema(xFiltered, x);
    yFiltered = ema(yFiltered, y);
    zFiltered = ema(zFiltered, z);
  }

  soilMoisturePercent = soilPercentFromAdc(soilFiltered);
}

void calibrateBaseline() {
  float rollSum = 0;
  float pitchSum = 0;
  const int samples = 40;

  for (int i = 0; i < samples; i++) {
    sensors_event_t event;
    accel.getEvent(&event);
    float x = event.acceleration.x;
    float y = event.acceleration.y;
    float z = event.acceleration.z;

    rollSum += atan2(y, z) * 180.0 / PI;
    pitchSum += atan2(-x, sqrt((y * y) + (z * z))) * 180.0 / PI;
    delay(35);
  }

  baselineRoll = rollSum / samples;
  baselinePitch = pitchSum / samples;
  filterReady = false;
  reason = "Baseline sensor dikalibrasi";

  Serial.println("Kalibrasi baseline selesai");
  Serial.print("Baseline Roll : "); Serial.println(baselineRoll);
  Serial.print("Baseline Pitch: "); Serial.println(baselinePitch);
}

int readAverageSoilAdc(int samples = 25) {
  long total = 0;
  for (int i = 0; i < samples; i++) {
    total += analogRead(SOIL_PIN);
    delay(20);
  }
  return (int)(total / samples);
}

void setCurrentSoilAsDry() {
  SOIL_DRY_ADC = readAverageSoilAdc();
  filterReady = false;
  reason = "Kalibrasi tanah kering tersimpan";
  if (Firebase.ready()) {
    Firebase.RTDB.setInt(&fbdo, "/calibration/soilDryADC", SOIL_DRY_ADC);
    Firebase.RTDB.setString(&fbdo, "/calibration/soilDryNote", "Tanah kering/normal lapangan");
  }
  Serial.print("Soil dry ADC: "); Serial.println(SOIL_DRY_ADC);
}

void setCurrentSoilAsWet() {
  SOIL_WET_ADC = readAverageSoilAdc();
  filterReady = false;
  reason = "Kalibrasi tanah basah tersimpan";
  if (Firebase.ready()) {
    Firebase.RTDB.setInt(&fbdo, "/calibration/soilWetADC", SOIL_WET_ADC);
    Firebase.RTDB.setString(&fbdo, "/calibration/soilWetNote", "Tanah basah/jenuh air");
  }
  Serial.print("Soil wet ADC: "); Serial.println(SOIL_WET_ADC);
}

// =========================================================
// RISK, STATUS, STATE MACHINE
// =========================================================
void computeRiskAndState() {
  int soilPercentRisk = useSoilPercentControl
    ? (int)soilMoisturePercent
    : percentFromRange(soilFiltered, SOIL_WASPADA, SOIL_BAHAYA, soilWetMode);
  int soilPart = soilPercentRisk * 35 / 100;
  int tiltPart = clampInt((int)((tiltFiltered / max(TILT_BAHAYA, 1.0f)) * 100.0f), 0, 100) * 35 / 100;
  int vibPart = clampInt((int)((vibrationFiltered / max(VIB_BAHAYA, 0.1f)) * 100.0f), 0, 100) * 20 / 100;

  // Trend score: kenaikan risiko walau belum sampai threshold.
  int trendPart = 0;
  float soilDelta = useSoilPercentControl
    ? (soilMoisturePercent - soilPercentFromAdc(previousSoil))
    : (soilWetMode ? (previousSoil - soilFiltered) : (soilFiltered - previousSoil));
  float tiltDelta = tiltFiltered - previousTilt;
  float vibDelta = vibrationFiltered - previousVibration;

  if ((useSoilPercentControl && soilDelta > 3.0) || (!useSoilPercentControl && soilDelta > 80.0)) trendPart += 4;
  if (tiltDelta > 1.0) trendPart += 3;
  if (vibDelta > 0.5) trendPart += 3;

  riskScore = clampInt(soilPart + tiltPart + vibPart + trendPart, 0, 100);

  bool soilDanger = soilDangerCondition(soilFiltered);
  bool soilWarn = soilWarnCondition(soilFiltered);
  bool tiltDanger = tiltFiltered >= TILT_BAHAYA;
  bool tiltWarn = tiltFiltered >= TILT_WASPADA;
  bool vibDanger = vibrationFiltered >= VIB_BAHAYA;
  bool vibWarn = vibrationFiltered >= VIB_WASPADA;

  int candidate = 0;
  reason = "Parameter normal";

  if (soilDanger || tiltDanger || vibDanger || riskScore >= 80) {
    candidate = 2;
    reason = "Threshold bahaya terlampaui";
    if (soilDanger) reason += " | soil";
    if (tiltDanger) reason += " | tilt";
    if (vibDanger) reason += " | getaran";
    if (riskScore >= 80) reason += " | risk tinggi";
  } else if (soilWarn || tiltWarn || vibWarn || riskScore >= 45 || trendPart >= 5) {
    candidate = 1;
    reason = "Kondisi waspada";
    if (soilWarn) reason += (useSoilPercentControl ? " | soil lembab %" : " | soil lembab");
    if (tiltWarn) reason += " | tilt naik";
    if (vibWarn) reason += " | getaran naik";
    if (trendPart >= 5) reason += " | trend meningkat";
  }

  // State machine: naik status harus terkonfirmasi, turun status harus stabil.
  if (candidate > stateLevel) {
    promoteCounter++;
    recoverCounter = 0;
    if (promoteCounter >= confirmSamples) {
      stateLevel = candidate;
      promoteCounter = 0;
    }
  } else if (candidate < stateLevel) {
    recoverCounter++;
    promoteCounter = 0;
    if (recoverCounter >= recoverSamples) {
      stateLevel = candidate;
      recoverCounter = 0;
    }
  } else {
    promoteCounter = 0;
    recoverCounter = 0;
  }

  status = levelToStatus(stateLevel);

  previousSoil = soilFiltered;
  previousTilt = tiltFiltered;
  previousVibration = vibrationFiltered;
}

// =========================================================
// FIREBASE CONFIG & COMMANDS
// =========================================================
void readRemoteConfig() {
  if (!Firebase.ready()) return;

  if (Firebase.RTDB.getInt(&fbdo, "/config/soilWarn")) SOIL_WASPADA = fbdo.intData();
  if (Firebase.RTDB.getInt(&fbdo, "/config/soilDanger")) SOIL_BAHAYA = fbdo.intData();
  if (Firebase.RTDB.getBool(&fbdo, "/config/soilWetMode")) soilWetMode = fbdo.boolData();
  if (Firebase.RTDB.getBool(&fbdo, "/config/useSoilPercentControl")) useSoilPercentControl = fbdo.boolData();
  if (Firebase.RTDB.getFloat(&fbdo, "/config/soilPercentWarn")) SOIL_PERCENT_WASPADA = fbdo.floatData();
  if (Firebase.RTDB.getFloat(&fbdo, "/config/soilPercentDanger")) SOIL_PERCENT_BAHAYA = fbdo.floatData();
  if (Firebase.RTDB.getInt(&fbdo, "/calibration/soilDryADC")) SOIL_DRY_ADC = fbdo.intData();
  if (Firebase.RTDB.getInt(&fbdo, "/calibration/soilWetADC")) SOIL_WET_ADC = fbdo.intData();

  if (SOIL_PERCENT_WASPADA >= SOIL_PERCENT_BAHAYA) SOIL_PERCENT_BAHAYA = SOIL_PERCENT_WASPADA + 5.0;

  if (Firebase.RTDB.getFloat(&fbdo, "/config/tiltWarn")) TILT_WASPADA = fbdo.floatData();
  if (Firebase.RTDB.getFloat(&fbdo, "/config/tiltDanger")) TILT_BAHAYA = fbdo.floatData();
  if (Firebase.RTDB.getFloat(&fbdo, "/config/vibrationWarn")) VIB_WASPADA = fbdo.floatData();
  if (Firebase.RTDB.getFloat(&fbdo, "/config/vibrationDanger")) VIB_BAHAYA = fbdo.floatData();

  if (Firebase.RTDB.getInt(&fbdo, "/config/confirmSamples")) confirmSamples = clampInt(fbdo.intData(), 1, 10);
  if (Firebase.RTDB.getInt(&fbdo, "/config/recoverSamples")) recoverSamples = clampInt(fbdo.intData(), 1, 20);
  if (Firebase.RTDB.getInt(&fbdo, "/config/sampleIntervalMs")) sampleIntervalMs = clampInt(fbdo.intData(), 500, 10000);
}

void readCommands() {
  if (!Firebase.ready()) return;

  bool muteRoot = mute;
  bool muteCommand = mute;

  if (Firebase.RTDB.getBool(&fbdo, "/mute")) muteRoot = fbdo.boolData();
  if (Firebase.RTDB.getBool(&fbdo, "/commands/alarmMuted")) muteCommand = fbdo.boolData();
  mute = muteRoot || muteCommand;

  if (mute && !lastMute) {
    muteStartMs = millis();
    if (Firebase.RTDB.getInt(&fbdo, "/commands/muteDurationSec")) {
      int durationSec = fbdo.intData();
      muteDurationMs = durationSec > 0 ? (unsigned long)durationSec * 1000UL : 0;
    }
  }

  if (!mute) {
    muteDurationMs = 0;
  }

  if (mute && muteDurationMs > 0 && millis() - muteStartMs >= muteDurationMs) {
    mute = false;
    Firebase.RTDB.setBool(&fbdo, "/mute", false);
    Firebase.RTDB.setBool(&fbdo, "/commands/alarmMuted", false);
    Firebase.RTDB.setInt(&fbdo, "/commands/muteDurationSec", 0);
  }

  lastMute = mute;

  if (Firebase.RTDB.getString(&fbdo, "/commands/mode")) {
    String mode = fbdo.stringData();
    mode.toUpperCase();
    if (mode == "AUTO" || mode == "MANUAL") controlMode = mode;
  }

  if (Firebase.RTDB.getBool(&fbdo, "/commands/manualAlarm")) {
    manualAlarm = fbdo.boolData();
  }

  if (Firebase.RTDB.getBool(&fbdo, "/commands/testAlarm")) {
    if (fbdo.boolData()) {
      testAlarmUntilMs = millis() + 3000;
      Firebase.RTDB.setBool(&fbdo, "/commands/testAlarm", false);
    }
  }

  if (Firebase.RTDB.getBool(&fbdo, "/commands/calibrate")) {
    if (fbdo.boolData()) {
      calibrateBaseline();
      Firebase.RTDB.setBool(&fbdo, "/commands/calibrate", false);
    }
  }

  if (Firebase.RTDB.getBool(&fbdo, "/commands/setCurrentSoilAsDry")) {
    if (fbdo.boolData()) {
      setCurrentSoilAsDry();
      Firebase.RTDB.setBool(&fbdo, "/commands/setCurrentSoilAsDry", false);
    }
  }

  if (Firebase.RTDB.getBool(&fbdo, "/commands/setCurrentSoilAsWet")) {
    if (fbdo.boolData()) {
      setCurrentSoilAsWet();
      Firebase.RTDB.setBool(&fbdo, "/commands/setCurrentSoilAsWet", false);
    }
  }
}

void uploadRealtimeData() {
  if (!Firebase.ready()) return;

  FirebaseJson json;

  // Path lama: tetap kompatibel dengan dashboard/firmware awal.
  json.set("soil", (int)soilFiltered);
  json.set("soilPercent", soilMoisturePercent);
  json.set("x", xFiltered);
  json.set("y", yFiltered);
  json.set("z", zFiltered);
  json.set("roll", rollFiltered);
  json.set("pitch", pitchFiltered);
  json.set("tilt", tiltFiltered);
  json.set("vibration", vibrationFiltered);
  json.set("risk", riskScore);
  json.set("status", status);
  json.set("reason", reason);
  json.set("mute", mute);
  json.set("mode", controlMode);
  json.set("manualAlarm", manualAlarm);

  // Struktur baru: lebih rapi untuk final project.
  json.set("sensor/soil", (int)soilFiltered);
  json.set("sensor/soilPercent", soilMoisturePercent);
  json.set("sensor/x", xFiltered);
  json.set("sensor/y", yFiltered);
  json.set("sensor/z", zFiltered);
  json.set("sensor/roll", rollFiltered);
  json.set("sensor/pitch", pitchFiltered);
  json.set("sensor/tilt", tiltFiltered);
  json.set("sensor/vibration", vibrationFiltered);
  json.set("sensor/risk", riskScore);
  json.set("sensor/status", status);
  json.set("sensor/reason", reason);
  json.set("sensor/promoteCounter", promoteCounter);
  json.set("sensor/recoverCounter", recoverCounter);

  json.set("device/online", true);
  json.set("device/lastSeenMs", (int)millis());
  json.set("device/uptimeSec", (int)(millis() / 1000));
  json.set("device/wifiRSSI", WiFi.RSSI());
  json.set("device/ip", WiFi.localIP().toString());
  json.set("device/firmware", FIRMWARE_VERSION);
  json.set("device/mode", controlMode);
  json.set("calibration/soilDryADC", SOIL_DRY_ADC);
  json.set("calibration/soilWetADC", SOIL_WET_ADC);
  json.set("calibration/useSoilPercentControl", useSoilPercentControl);

  Firebase.RTDB.updateNode(&fbdo, "/", &json);
}

void uploadHeartbeat() {
  if (!Firebase.ready()) return;

  FirebaseJson json;
  json.set("online", true);
  json.set("lastSeenMs", (int)millis());
  json.set("uptimeSec", (int)(millis() / 1000));
  json.set("wifiRSSI", WiFi.RSSI());
  json.set("ip", WiFi.localIP().toString());
  json.set("firmware", FIRMWARE_VERSION);
  json.set("mode", controlMode);

  Firebase.RTDB.updateNode(&fbdo, "/device", &json);
}

// =========================================================
// BUZZER CONTROL
// =========================================================
void setBuzzer(bool on) {
  digitalWrite(BUZZER_PIN, on ? LOW : HIGH);
}

void controlBuzzer() {
  unsigned long now = millis();

  // Self-test alarm selalu bunyi walaupun mute.
  if (now < testAlarmUntilMs) {
    bool phase = ((now / 150) % 2) == 0;
    setBuzzer(phase);
    return;
  }

  bool alarmCondition = false;

  if (controlMode == "MANUAL") {
    alarmCondition = manualAlarm;
  } else {
    alarmCondition = (status == "WASPADA" || status == "BAHAYA");
  }

  if (!alarmCondition || mute) {
    setBuzzer(false);
    return;
  }

  if (status == "WASPADA" && controlMode == "AUTO") {
    // Beep lambat: 200 ms tiap 2 detik.
    bool phase = (now % 2000UL) < 200UL;
    setBuzzer(phase);
  } else {
    // BAHAYA / MANUAL: beep cepat. Jika risk sangat tinggi, bunyi lebih rapat.
    unsigned long period = riskScore >= 90 ? 200UL : 500UL;
    bool phase = (now % period) < (period / 2);
    setBuzzer(phase);
  }
}

// =========================================================
// SERIAL DEBUG
// =========================================================
void printDebug() {
  Serial.println("================================");
  Serial.print("Mode       : "); Serial.println(controlMode);
  Serial.print("Soil ADC   : "); Serial.println(soilFiltered);
  Serial.print("Soil %     : "); Serial.println(soilMoisturePercent);
  Serial.print("Soil Cal   : dry="); Serial.print(SOIL_DRY_ADC); Serial.print(" wet="); Serial.println(SOIL_WET_ADC);
  Serial.print("X/Y/Z      : "); Serial.print(xFiltered); Serial.print(" / "); Serial.print(yFiltered); Serial.print(" / "); Serial.println(zFiltered);
  Serial.print("Roll/Pitch : "); Serial.print(rollFiltered); Serial.print(" / "); Serial.println(pitchFiltered);
  Serial.print("Tilt       : "); Serial.println(tiltFiltered);
  Serial.print("Vibration  : "); Serial.println(vibrationFiltered);
  Serial.print("Risk       : "); Serial.print(riskScore); Serial.println("%");
  Serial.print("Status     : "); Serial.println(status);
  Serial.print("Reason     : "); Serial.println(reason);
  Serial.print("Mute       : "); Serial.println(mute);
  Serial.print("RSSI       : "); Serial.println(WiFi.RSSI());
  Serial.println("================================");
}

// =========================================================
// SETUP & LOOP
// =========================================================
void setup() {
  Serial.begin(115200);
  pinMode(BUZZER_PIN, OUTPUT);
  setBuzzer(false);

  if (!accel.begin()) {
    Serial.println("ADXL345 gagal. Cek wiring SDA/SCL/VCC/GND.");
    while (1) {
      setBuzzer(true);
      delay(120);
      setBuzzer(false);
      delay(880);
    }
  }

  accel.setRange(ADXL345_RANGE_16_G);
  calibrateBaseline();

  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.print("Connecting WiFi");
  while (WiFi.status() != WL_CONNECTED) {
    Serial.print(".");
    delay(500);
  }
  Serial.println();
  Serial.print("WiFi Connected. IP: ");
  Serial.println(WiFi.localIP());

  config.api_key = API_KEY;
  config.database_url = DATABASE_URL;

  if (Firebase.signUp(&config, &auth, "", "")) {
    Serial.println("Firebase SignUp OK");
  } else {
    Serial.println(config.signer.signupError.message.c_str());
  }

  Firebase.begin(&config, &auth);
  Firebase.reconnectWiFi(true);

  readRemoteConfig();
  uploadHeartbeat();

  Serial.println("SYSTEM READY - FINAL FIREBASE CONTROL");
}

void loop() {
  unsigned long now = millis();

  if (now - lastConfigMs >= configIntervalMs) {
    lastConfigMs = now;
    readRemoteConfig();
    readCommands();
  }

  if (now - lastSampleMs >= sampleIntervalMs) {
    lastSampleMs = now;
    readCommands();
    readSensor();
    computeRiskAndState();
    uploadRealtimeData();
    printDebug();
  }

  if (now - lastHeartbeatMs >= heartbeatIntervalMs) {
    lastHeartbeatMs = now;
    uploadHeartbeat();
  }

  controlBuzzer();
}
