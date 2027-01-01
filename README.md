# Pusing Modal — Piupiu 3.0

[![Taja PsmartCalt / Sponsor PsmartCalt](https://img.shields.io/badge/Taja%20%C2%B7%20Sponsor-PsmartCalt-B42363?style=for-the-badge&logo=github&logoColor=white)](https://github.com/sponsors/pielit)

[Kenali PsmartCalt · Explore PsmartCalt](https://pusing-modal-piupiu.workspace-816346.chatgpt.site/kenali-psmartcalt)

Aplikasi pengurusan bisnes kecil (PWA) dalam Bahasa Melayu: produk, stok, jualan, modal, hutang, ansuran, komisen affiliate, perbelanjaan dan laporan.

Source: komit Sites 228ba71d72706d12db74261d4423757656739ffe.

[Laman aplikasi asal](https://pusing-modal-piupiu.workspace-816346.chatgpt.site)

## Fungsi

- Stok dan kos barang terjual FIFO; semakan jualan tidak melebihi stok.
- Rekod tunai berasingan daripada modal, pembiayaan dan untung operasi.
- PWA dengan service worker, local storage mengikut pengguna, sync ketika sambungan kembali.
- Pengasingan rekod berdasarkan identiti yang disahkan oleh gateway Sites.
- Eksport CSV pilihan sahaja, rekod melalui borang manual.

## Struktur

| Laluan | Kandungan |
|---|---|
| web/ | UI, pengiraan, service worker, manifest dan ikon |
| worker/handler.js | API sesi dan sync, semakan identiti, CSRF dan validasi |
| drizzle/0000_sync.sql | Skema Cloudflare D1 |
| .openai/hosting.json | Binding D1 bernama DB (ID projek asal dibuang) |
| scripts/build.py | Membina Worker ES module dengan aset terbenam |
| scripts/dev.mjs | Preview tempatan menggunakan SQLite dalam memori dan identiti mock |
| tests/ | Ujian pengiraan, validasi API dan pengasingan data |

**Nota export:** repo ini tidak membawa `.openai/hosting.json` (ID projek/platform sengaja dibuang). `scripts/build.py` tetap berjaya tanpa fail itu; untuk deployment, tambah konfigurasi binding/platform sendiri.

## Ujian dan pembangunan tempatan

Keperluan: Python 3 dan Node.js 24 (node:sqlite). Tiada pakej npm tambahan diperlukan.

    python3 scripts/build.py
    node tests/client.test.mjs
    node tests/sync.test.mjs
    node scripts/dev.mjs

Buka http://127.0.0.1:4173/ pada komputer yang sama. Laluan /preview-mobile digunakan untuk ujian saiz skrin dan simulasi offline.

**Penting:** preview menggunakan identiti mock untuk pembangunan sahaja, bukan autentikasi sebenar. Jangan jalankan sebagai pelayan awam atau masukkan rekod sebenar. Data SQLite preview hilang apabila pelayan dihentikan.

## Cloudflare D1 dan deployment

Kod asal direka untuk ChatGPT Sites. Binding DB ialah pangkalan data D1; migrasi SQL asal disertakan. Konfigurasi .openai/hosting.json sengaja tidak membawa ID projek hosting asal. Untuk Sites baharu, gunakan ID projek baharu yang diberikan platform serta binding DB. Bina selepas konfigurasi.

GitHub hanya menyimpan kod. GitHub Pages ialah hosting statik dan tidak menjalankan API Worker/D1 ini. Data cloud asal tidak diklon atau dipindah.

**Peringatan keselamatan self-host:** sebelum deploy Cloudflare di luar Sites, sediakan autentikasi server-side sah, abaikan semua header identiti daripada klien, suntik identiti yang sudah disahkan, dan gantikan laluan log masuk/keluar Sites. Worker asal mempercayai header identiti yang disahkan gateway Sites; jangan dedahkan Worker terus ke internet di luar gateway itu sebelum autentikasi diganti dan diuji. Binding D1 bukan autentikasi.

Tiada database ID, token atau e-mel pemilik disertakan. LEGACY_OWNER_EMAIL ialah secret pilihan untuk migrasi rekod lama, bukan mekanisme autentikasi.

Penggunaan offline memerlukan pembukaan pertama secara online. Sync berlaku ketika app aktif dan sambungan tersedia. Jangan padam data pelayar sebelum sync selesai.

## Demo statik

Fail `demo/` boleh dibuka di GitHub Pages tanpa Cloudflare. Password demo: `demo123`. Data kekal dalam browser; tiada auth production atau sync awan. App penuh masih perlu Cloudflare + auth.

## Masukkan ke GitHub melalui iPhone

1. Muat turun ZIP dan simpan dalam Files. Tekan ZIP sekali untuk ekstrak.
2. Buka https://github.com/pielit/-pusing-modal-piupiu di Safari.
3. Pilih Add file > Upload files; guna Request Desktop Website jika perlu.
4. Pilih fail yang diekstrak. Kekalkan struktur folder. Jika Safari tidak boleh memilih folder, gunakan Create new file dengan laluan penuh (contoh web/app.js), atau Git client yang menyokong folder. Jangan upload ZIP sahaja jika mahu repo boleh dibina.
5. Commit ke branch main. Kekalkan visibility Private jika tidak mahu source code umum.

Alternatif terminal komputer, dari folder eksport (untuk repo kosong):

    git init -b main
    git add .
    git commit -m "Import Pusing Modal Piupiu v3.0"
    git remote add origin https://github.com/pielit/-pusing-modal-piupiu.git
    git push -u origin main

Jika repo sudah ada komit, clone repo dahulu dan salin fail ke dalamnya sebelum commit. GitHub memerlukan autentikasi sah. Jangan masukkan token pada fail atau command yang dikongsi.

## Privasi dan lesen

Eksport ini mengandungi kod dan ujian dengan data contoh, tanpa data kewangan sebenar, token, rahsia, sejarah Git atau build output. Kod app dalam web/, handler, migrasi dan ujian diambil daripada komit 3.0. Preview dev dihadkan kepada loopback dalam eksport. Tiada lesen sumber terbuka dipilih; jangan anggap projek mempunyai lesen tertentu.
