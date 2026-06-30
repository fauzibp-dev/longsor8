# LerengWatch Dashboard — Earth Theme

Dashboard monitoring dan kendali alarm longsor/gempa berbasis ESP32, ADXL345, soil moisture, buzzer, dan Firebase Realtime Database.

## File aktif

- `index.html` — struktur UI final.
- `style.css` — desain Earth Theme responsive.
- `script.js` — Firebase RTDB, chart, log, admin login, command, config, dan kalibrasi.
- `vercel.json` — konfigurasi deploy static ke Vercel.
- `supabase-schema.sql` — optional untuk backup log jika Supabase tetap dipakai.

File `index-original.html`, `style-original.css`, dan `script-original.js` hanya backup UI awal.

## UI final

- Tema alam/lereng: hijau, tanah, pohon, topo lines, dan visual lereng.
- Tanpa sidebar.
- Topbar modern + drawer Panel Kendali.
- Ikon sensor SVG custom.
- Responsive HP dan desktop.
- Panel admin wajib login PIN sebelum edit threshold, mode, command, kalibrasi, atau publish config Firebase.

## Admin

Default PIN:

```text
admin123
```

Ganti di `script.js`:

```js
const ADMIN_PIN = "admin123";
```

Catatan: PIN frontend cukup untuk demo/prototype. Kalau dashboard dipublikasikan serius, gunakan Firebase Auth dan security rules.

## Deploy

Deploy folder `dashboard/` ke Vercel atau hosting static.
