# Identifikasi Tanaman Menggunakan AI

Website modern dan responsif untuk mengidentifikasi tanaman dari gambar menggunakan AI Vision API.

## Fitur

- Upload gambar JPG, JPEG, PNG, atau WEBP.
- Preview gambar sebelum dianalisis.
- Analisis AI untuk jenis tanaman, cara perawatan, serta hama atau penyakit.
- Loading animation saat proses identifikasi.
- Tombol reset.
- Riwayat 5 hasil terakhir di browser.
- Tanpa login, register, sign up, atau sign in.

## Instalasi

1. Install dependency:

```bash
npm install
```

2. Konfigurasi `.env`:

```env
AI_PROVIDER=gemini
GEMINI_API_KEY=isi_api_key_gemini_anda
GEMINI_MODEL=gemini-3.5-flash
PORT=3000
```

Jika ingin memakai OpenAI lagi, ubah `AI_PROVIDER=openai`, lalu isi `OPENAI_API_KEY` dan `OPENAI_MODEL`.

Jika API key belum diisi, backend akan mengembalikan error yang jelas dan tidak mengirim hasil contoh.

## Troubleshooting AI

- Jika memakai Gemini dari Google AI Studio, isi `GEMINI_API_KEY` dengan key baru dari AI Studio. Jangan commit atau membagikan file `.env`.
- Error 401/403 berarti API key tidak valid atau tidak punya akses.
- Error 429 berarti kuota habis atau terkena rate limit. Untuk Gemini, periksa quota project di Google AI Studio atau Google Cloud. Untuk OpenAI, periksa Usage, Limits, dan Billing di dashboard OpenAI.
- Setelah mengganti `.env`, restart server supaya konfigurasi baru terbaca.

3. Jalankan server:

```bash
npm run dev
```

atau:

```bash
npm start
```

4. Buka website:

```text
http://localhost:3000
```

## Format JSON AI

Backend meminta AI mengembalikan hasil dengan format:

```json
{
  "identified": true,
  "nama_umum": "",
  "nama_ilmiah": "",
  "confidence_score": 0,
  "cara_perawatan": "",
  "hama_penyakit": {
    "nama": "",
    "penyebab": "",
    "solusi": "",
    "pencegahan": ""
  }
}
```

## Struktur Project

```text
public/
  index.html
  style.css
  script.js
routes/
  plantRoutes.js
controllers/
  plantController.js
server.js
.env
package.json
README.md
```
