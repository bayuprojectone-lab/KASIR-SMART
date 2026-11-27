/**
 * KASIR SMART AI PRO - GOOGLE LOGIN + PRIVATE DATABASE
 *
 * Pengguna tidak mengetik email/URL Script.
 * Browser mengirim Google ID Token (credential) ke Web App ini.
 * Server memverifikasi token ke Google, mengambil email resmi dari token,
 * lalu membuat/menghubungkan Spreadsheet khusus akun tersebut.
 */
const INDEX_SHEET = 'USERS';
const STORES = ['products','transactions','settings','customers','expenses'];
const GOOGLE_TOKENINFO_URL = 'https://oauth2.googleapis.com/tokeninfo?id_token=';

function doPost(e) {
  try {
    const body = JSON.parse((e.postData && e.postData.contents) || '{}');
    const identity = verifyGoogleIdToken(body.credential);
    if (!identity.ok) return json({ok:false,error:identity.error});
    const email = identity.email;
    const action = body.action || 'bootstrap';
    if (action === 'bootstrap' || action === 'pull') {
      return json({ok:true,email,data:loadUserData(email)});
    }
    if (action === 'put') {
      saveRow(email, body.store, body.value);
      return json({ok:true,email});
    }
    if (action === 'delete') {
      deleteRow(email, body.store, body.id);
      return json({ok:true,email});
    }
    return json({ok:false,error:'Action tidak dikenal.'});
  } catch (err) {
    return json({ok:false,error:String(err)});
  }
}

function doGet() {
  return json({ok:true,service:'KASIR SMART AI PRO',message:'Google Login API aktif. Gunakan POST dengan Google ID Token.'});
}

function verifyGoogleIdToken(token) {
  if (!token) return {ok:false,error:'Token Google tidak ditemukan.'};
  try {
    const res = UrlFetchApp.fetch(GOOGLE_TOKENINFO_URL + encodeURIComponent(token), {
      muteHttpExceptions:true, method:'get'
    });
    const code = res.getResponseCode();
    if (code !== 200) return {ok:false,error:'Token Google tidak valid atau sudah kedaluwarsa.'};
    const data = JSON.parse(res.getContentText());
    const clientId = getConfiguredClientId();
    if (clientId && data.aud !== clientId) {
      return {ok:false,error:'Token berasal dari aplikasi Google yang tidak dikenal.'};
    }
    if (String(data.email_verified) !== 'true') return {ok:false,error:'Email Google belum terverifikasi.'};
    const email = normalizeEmail(data.email);
    if (!email) return {ok:false,error:'Email Google tidak tersedia.'};
    return {ok:true,email,sub:data.sub,name:data.name || ''};
  } catch (err) {
    return {ok:false,error:'Verifikasi Google gagal: ' + err};
  }
}

function getConfiguredClientId() {
  // Masukkan Web Client ID Google OAuth di Script Properties dengan key GOOGLE_CLIENT_ID.
  // Jika kosong, token tetap diverifikasi oleh Google tetapi audience tidak dibatasi.
  return PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID') || '';
}

function normalizeEmail(email) { return String(email || '').trim().toLowerCase(); }
function json(obj) { return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON); }

function getUserSpreadsheet(email) {
  const props = PropertiesService.getScriptProperties();
  const key = 'USER_' + Utilities.base64EncodeWebSafe(email);
  let id = props.getProperty(key);
  if (id) { try { return SpreadsheetApp.openById(id); } catch (_) {} }

  const ss = SpreadsheetApp.create('KASIR SMART AI PRO - ' + email);
  const first = ss.getSheets()[0];
  first.setName('products');
  first.clear();
  first.getRange(1,1,1,3).setValues([['ID','DATA','UPDATED']]);
  STORES.filter(s => s !== 'products').forEach(store => {
    const sh = ss.insertSheet(store);
    sh.getRange(1,1,1,3).setValues([['ID','DATA','UPDATED']]);
  });
  props.setProperty(key, ss.getId());
  registerUser(email, ss.getId());
  return ss;
}

function registerUser(email, spreadsheetId) {
  const props = PropertiesService.getScriptProperties();
  let indexId = props.getProperty('INDEX_SHEET_ID');
  let ss;
  if (indexId) { try { ss = SpreadsheetApp.openById(indexId); } catch (_) {} }
  if (!ss) {
    ss = SpreadsheetApp.create('KASIR SMART AI PRO - USER INDEX');
    ss.getSheets()[0].setName(INDEX_SHEET);
    ss.getSheets()[0].getRange(1,1,1,2).setValues([['EMAIL','SPREADSHEET_ID']]);
    props.setProperty('INDEX_SHEET_ID', ss.getId());
  }
  const sh = ss.getSheetByName(INDEX_SHEET);
  const values = sh.getDataRange().getValues();
  if (!values.some((r,i) => i>0 && String(r[0]).toLowerCase() === email)) sh.appendRow([email, spreadsheetId]);
}

function loadUserData(email) {
  const ss = getUserSpreadsheet(email), out = {};
  STORES.forEach(store => {
    const sh = ss.getSheetByName(store); out[store] = [];
    if (!sh || sh.getLastRow() < 2) return;
    const rows = sh.getRange(2,1,sh.getLastRow()-1,3).getValues();
    out[store] = rows.filter(r => r[0]).map(r => { try { return JSON.parse(String(r[1])); } catch (_) { return null; } }).filter(Boolean);
  });
  return out;
}

function saveRow(email, store, value) {
  if (!STORES.includes(store) || !value || (!value.id && store !== 'settings')) throw new Error('Data tidak valid.');
  const sh = getUserSpreadsheet(email).getSheetByName(store);
  const id = store === 'settings' ? value.key : value.id;
  const rows = sh.getLastRow() < 2 ? [] : sh.getRange(2,1,sh.getLastRow()-1,3).getValues();
  let rowNumber = -1;
  for (let i=0;i<rows.length;i++) if (String(rows[i][0]) === String(id)) { rowNumber=i+2; break; }
  const data = JSON.stringify(value);
  if (rowNumber > 0) sh.getRange(rowNumber,1,1,3).setValues([[id,data,new Date()]]); else sh.appendRow([id,data,new Date()]);
}

function deleteRow(email, store, id) {
  if (!STORES.includes(store)) throw new Error('Store tidak valid.');
  const sh = getUserSpreadsheet(email).getSheetByName(store);
  if (sh.getLastRow() < 2) return;
  const rows = sh.getRange(2,1,sh.getLastRow()-1,1).getValues();
  for (let i=0;i<rows.length;i++) if (String(rows[i][0]) === String(id)) { sh.deleteRow(i+2); return; }
}
