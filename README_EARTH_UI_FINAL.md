# LerengWatch — Earth Slope Command Final

Paket ini adalah versi final dashboard dengan tema alam/lereng, tanpa sidebar, dan tidak ada folder project ganda.

## Isi utama

- `dashboard/` — dashboard Firebase RTDB siap deploy.
- `REPAIR_FINAL_FIREBASE.ino` — firmware ESP32 final.
- `database.rules.demo.json` — rules demo agar mudah dites.
- `database.rules.secure-template.json` — template rules aman untuk deploy publik.
- `ISI_PAKET.txt` — ringkasan isi paket.

## Fitur yang sudah ditambahkan

1. UI tema alam: hijau, lereng, pohon, topographic background, ikon sensor custom.
2. Layout tanpa sidebar, pakai top navigation dan responsive HP.
3. Admin panel wajib login PIN sebelum edit command/config.
4. Alur kendali: sensor → ESP32 → Firebase → alarm adaptif.
5. Health check device: Firebase, ESP32, RSSI, uptime, IP, firmware.
6. Event timeline untuk perubahan status dan alasan keputusan.
7. Log sudah memuat `vibration`, karena project juga monitoring gempa/getaran.
8. Export CSV dan export ringkasan TXT untuk lampiran laporan.
9. Indikator alasan status: soil, tilt, vibration, atau risk score.
10. Demo mode dan preset pengujian cepat: tanah normal, hujan/basah, tanah kering, getaran/gempa.

## Admin login dashboard

Default PIN:

```text
admin123
```

Ganti di:

```text
dashboard/script.js
const ADMIN_PIN = "admin123";
```

Catatan: PIN frontend cukup untuk demo lokal/presentasi. Kalau dashboard dipublikasi, gunakan Firebase Rules secure template agar write ke `/config`, `/commands`, dan `/mute` hanya boleh dilakukan admin Firebase.

## Deploy

Deploy cukup folder:

```text
dashboard/
```

Tidak perlu upload folder lain ke Vercel/hosting.
