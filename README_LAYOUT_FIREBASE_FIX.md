# LerengWatch — Layout & Firebase Boot Fix

Perubahan pada paket ini:

- Struktur ZIP tidak double folder. Root langsung berisi `dashboard/`, firmware, README, dan rules.
- Topbar dirapikan agar tidak saling tindih di laptop.
- Section anchor seperti `#health` dan `#grafik` diberi offset agar judul tidak tertutup navbar sticky.
- Grid grafik diubah menjadi 2x2 pada desktop/laptop, 1 kolom di HP, sehingga kartu Vibration tidak kepotong.
- Dashboard dibuat lebih stabil di HP dan layar laptop.
- Static import Supabase dihapus dari `script.js` agar dashboard Firebase tidak gagal boot jika CDN eksternal Supabase bermasalah.
- Firebase RTDB tetap menjadi sumber data utama.
- Copywriting diubah dari `vibration` menjadi `getaran` pada UI, tetapi ID dan logic tetap kompatibel.

Catatan Firebase:

- Dashboard dan firmware memakai project Firebase yang sama: `monitoring-gempa-longsor`.
- Dashboard databaseURL: `https://monitoring-gempa-longsor-default-rtdb.asia-southeast1.firebasedatabase.app`.
- Firmware DATABASE_URL sudah disamakan menjadi URL penuh: `https://monitoring-gempa-longsor-default-rtdb.asia-southeast1.firebasedatabase.app/`.
- Untuk uji cepat gunakan `database.rules.demo.json` di Firebase Console.
- `database.rules.secure-template.json` adalah template keamanan lanjutan dan perlu Firebase Auth/custom claims. Jangan dipakai langsung kalau firmware belum diubah untuk auth admin/device.
