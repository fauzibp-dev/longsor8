# Smart Landslide & Earthquake Control System — Final Firebase Indonesia Version

Project ini memakai ESP32, ADXL345, soil moisture sensor, buzzer, dan Firebase Realtime Database. Firebase RTDB tetap menjadi pusat realtime untuk data sensor, konfigurasi threshold, kalibrasi, command, mode kendali, mute alarm, dan heartbeat device. Supabase tetap opsional sebagai backup log dari dashboard.

## File utama

- `REPAIR_FINAL_FIREBASE.ino` — firmware ESP32 versi final project dengan preset Indonesia dan kalibrasi soil + ADXL345.
- `dashboard/` — dashboard web Firebase RTDB dengan Admin Panel, command control, mode AUTO/MANUAL, kalibrasi, dan waktu WIB.

## Penyesuaian Indonesia/WIB

Preset awal dibuat untuk kondisi demo di Indonesia yang cenderung tropis/basah:

- Timezone dashboard: `Asia/Jakarta`, tampilan `id-ID`, label WIB.
- Lokasi default: `Indonesia - WIB`.
- Database URL tetap region Asia Tenggara (`asia-southeast1`).
- Soil control default memakai persen kelembaban hasil kalibrasi, bukan hanya ADC mentah.
- Tilt dibuat sedikit lebih sensitif untuk lereng basah: `5°` waspada dan `9°` bahaya.
- Soil default:
  - `soilDryADC = 3000`
  - `soilWetADC = 1200`
  - `soilPercentWarn = 65%`
  - `soilPercentDanger = 80%`

Nilai di atas adalah preset awal untuk demo/prototipe, bukan standar resmi kebencanaan. Untuk project akhir, lakukan kalibrasi dari sensor fisik kamu.

## Fitur kendali yang ditambahkan

1. **Firebase RTDB sebagai pusat kendali realtime**
   - ESP32 mengirim data sensor ke `/sensor` dan path lama seperti `/soil`, `/tilt`, `/status`.
   - ESP32 membaca konfigurasi dari `/config`.
   - ESP32 membaca perintah dari `/commands`.
   - Kalibrasi soil disimpan di `/calibration`.

2. **Remote threshold dari Firebase**
   - ESP32 membaca `soilWarn`, `soilDanger`, `tiltWarn`, `tiltDanger`, `vibrationWarn`, `vibrationDanger`.
   - ESP32 juga membaca `soilPercentWarn`, `soilPercentDanger`, dan `useSoilPercentControl`.

3. **Kalibrasi ADXL345**
   - Otomatis saat ESP32 startup.
   - Bisa diulang dari dashboard melalui tombol **Kalibrasi ADXL**.
   - Pastikan alat diam dan posisi sensor dianggap posisi normal lereng.

4. **Kalibrasi soil moisture**
   - Dashboard punya tombol **Set Soil Kering** dan **Set Soil Basah**.
   - ESP32 menyimpan hasilnya ke Firebase:
     - `/calibration/soilDryADC`
     - `/calibration/soilWetADC`
   - Firmware menghitung `soilPercent` 0–100% berdasarkan dua titik kalibrasi tersebut.

5. **State machine AMAN → WASPADA → BAHAYA**
   - Status tidak berubah hanya karena 1 spike sensor.
   - Naik status butuh `confirmSamples`.
   - Turun status butuh `recoverSamples`.

6. **Filtering noise sensor**
   - Soil, ADXL345, tilt, dan vibration memakai exponential moving average.

7. **Tilt derajat yang lebih benar**
   - Tidak lagi memakai `abs(x)+abs(y)`.
   - Firmware menghitung roll dan pitch, lalu tilt relatif terhadap baseline kalibrasi.

8. **Deteksi getaran/gempa tanpa sensor tambahan**
   - ADXL345 dipakai untuk menghitung `vibration = |total acceleration - 9.81|`.
   - Nilai ini ikut menentukan status dan risk score.

9. **Risk score 0–100%**
   - Gabungan soil, tilt, vibration, dan trend perubahan.

10. **Alarm bertingkat**
    - AMAN: buzzer mati.
    - WASPADA: beep lambat.
    - BAHAYA: beep cepat.
    - MANUAL: alarm bisa dipaksa ON/OFF dari dashboard.
    - TEST ALARM: buzzer bunyi 3 detik untuk uji aktuator.

11. **Mode AUTO/MANUAL**
    - AUTO: alarm mengikuti sensor dan state machine.
    - MANUAL: alarm dikendalikan dari dashboard.

12. **Mute alarm sementara**
    - `/mute = true` tetap kompatibel dengan project lama.
    - Dashboard bisa mute 5 menit via `/commands/muteDurationSec = 300`.

13. **Heartbeat device**
    - ESP32 mengirim `/device/online`, `/device/lastSeenMs`, `/device/wifiRSSI`, `/device/ip`, `/device/firmware`, `/device/mode`.

## Struktur Firebase RTDB yang dipakai

```json
{
  "soil": 1700,
  "soilPercent": 72,
  "tilt": 4.5,
  "vibration": 0.8,
  "risk": 42,
  "status": "WASPADA",
  "reason": "Kondisi waspada | soil lembab %",
  "mute": false,
  "mode": "AUTO",
  "sensor": {
    "soil": 1700,
    "soilPercent": 72,
    "x": 0.1,
    "y": 9.6,
    "z": 0.8,
    "roll": 2.1,
    "pitch": -1.5,
    "tilt": 4.5,
    "vibration": 0.8,
    "risk": 42,
    "status": "WASPADA",
    "reason": "Kondisi waspada | soil lembab %"
  },
  "config": {
    "soilWarn": 1800,
    "soilDanger": 1400,
    "soilWetMode": true,
    "useSoilPercentControl": true,
    "soilPercentWarn": 65,
    "soilPercentDanger": 80,
    "tiltWarn": 5,
    "tiltDanger": 9,
    "vibrationWarn": 1.2,
    "vibrationDanger": 2.8,
    "sampleIntervalMs": 2000,
    "confirmSamples": 3,
    "recoverSamples": 5,
    "timezone": "Asia/Jakarta",
    "locale": "id-ID"
  },
  "calibration": {
    "soilDryADC": 3000,
    "soilWetADC": 1200,
    "preset": "Indonesia tropis - tanah basah"
  },
  "commands": {
    "mode": "AUTO",
    "alarmMuted": false,
    "muteDurationSec": 0,
    "manualAlarm": false,
    "testAlarm": false,
    "calibrate": false,
    "setCurrentSoilAsDry": false,
    "setCurrentSoilAsWet": false
  },
  "device": {
    "online": true,
    "lastSeenMs": 123456,
    "uptimeSec": 123,
    "wifiRSSI": -55,
    "ip": "192.168.1.10",
    "firmware": "final-firebase-control-v1.1-indonesia-calibration",
    "mode": "AUTO"
  }
}
```

## Cara kalibrasi lapangan

### 1. Kalibrasi ADXL345

1. Pasang sensor di posisi normal pada media/miniatur lereng.
2. Pastikan sensor diam.
3. Klik **Kalibrasi ADXL** di dashboard.
4. ESP32 akan menyimpan baseline roll dan pitch di RAM.

### 2. Kalibrasi tanah kering

1. Masukkan probe soil ke tanah kondisi kering/normal.
2. Tunggu nilai ADC stabil di dashboard.
3. Klik **Set Soil Kering**.
4. Nilai saat itu akan disimpan sebagai `soilDryADC`.

### 3. Kalibrasi tanah basah/jenuh

1. Basahi tanah hingga kondisi sangat basah/jenuh air.
2. Tunggu nilai ADC stabil di dashboard.
3. Klik **Set Soil Basah**.
4. Nilai saat itu akan disimpan sebagai `soilWetADC`.

### 4. Kirim config

Setelah kalibrasi, klik **Kirim Config ke Firebase** agar ESP32 memakai nilai terbaru.

## Cara pakai cepat

1. Buka `REPAIR_FINAL_FIREBASE.ino` di Arduino IDE.
2. Pastikan library sudah ada:
   - Firebase ESP Client
   - Adafruit ADXL345 Unified
   - Adafruit Unified Sensor
3. Upload ke ESP32.
4. Buka dashboard `dashboard/index.html` lewat Live Server / Vercel / hosting statis.
5. Masuk Admin Panel dengan PIN default `admin123`.
6. Klik **Preset Indonesia** bila ingin mengembalikan preset awal.
7. Lakukan kalibrasi ADXL, soil kering, dan soil basah.
8. Klik **Kirim Config ke Firebase**.
9. Uji tombol **Test Alarm**, **Mute 5 Menit**, **AUTO**, **MANUAL**, dan **Manual Alarm ON/OFF**.

## Catatan untuk laporan sistem kendali

Project ini bisa dijelaskan sebagai sistem kendali diskrit berbasis IoT:

- **Plant/objek**: lereng/tanah yang dipantau.
- **Sensor feedback**: soil moisture dan ADXL345.
- **Controller**: ESP32.
- **Setpoint/threshold**: konfigurasi di Firebase RTDB.
- **Algoritma kendali**: filtering, state machine, risk score, hysteresis berbasis confirm/recover samples, serta kalibrasi baseline.
- **Aktuator**: buzzer/alarm.
- **Feedback realtime**: dashboard Firebase RTDB dan heartbeat device.
- **Mode operasi**: automatic control dan manual override.
