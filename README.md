# KASIR SMART AI PRO — LOGIN GOOGLE + DATABASE PRIBADI

Versi ini mengganti login "ketik email" menjadi **Login dengan Google**.
Pengguna tidak memasukkan URL Google Script, URL Spreadsheet, ID Spreadsheet, atau email secara manual.

## Alur
Google Login → Google ID Token → Apps Script memverifikasi token → email resmi diambil dari token →
Spreadsheet pribadi dibuat/dipakai → data kasir dipisahkan per akun.

## Setup admin satu kali
1. Buat project Google Apps Script dan tempel `Code.gs`.
2. Deploy sebagai **Web app**. Execute as: **Me**. Who has access: **Anyone**.
3. Salin URL Web App dan isi `APP_SCRIPT_URL` di `index.html`.
4. Di Google Cloud Console buat OAuth Client ID tipe **Web application**.
5. Isi `GOOGLE_CLIENT_ID` di `index.html` dengan Web Client ID tersebut.
6. Di Apps Script → Project Settings → Script properties, buat:
   - Key: `GOOGLE_CLIENT_ID`
   - Value: Web Client ID yang sama.
7. Deploy ulang Apps Script setelah perubahan.

## Penting
- Pengguna tidak pernah melihat/mengisi URL Script.
- Server tidak mempercayai email yang diketik pengguna. Email diambil dari Google ID Token yang diverifikasi.
- Setiap akun Google mendapat Spreadsheet database sendiri.
- Untuk produksi, batasi OAuth Client ID, redirect/origin sesuai domain aplikasi dan gunakan akun Google resmi.
- Jangan menyimpan Google ID Token ke localStorage. Versi ini menyimpannya hanya di memori halaman selama sesi.
