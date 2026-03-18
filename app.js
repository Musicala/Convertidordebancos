'use strict';

const WEBAPP_URL = 'https://script.google.com/macros/s/AKfycbxWP1MC2k061KRxwc53XdrKKrOUpFTCBLCoo9tVfhg_A4qKp6NPed-KWYbu107U_7LH/exec'; // ✅ fijo
const AUTH_TOKEN = 'MUSICALA-SECRET-2026'; // ⚠️ debe coincidir con Code.gs

const $ = (q) => document.querySelector(q);

const el = {
  sourceSelect: $('#sourceSelect'),
  boldMode: $('#boldMode'),
  boldOnlyOk: $('#boldOnlyOk'),
  splitFees: $('#splitFees'),

  dropzone: $('#dropzone'),
  fileInput: $('#fileInput'),

  filePill: $('#filePill'),
  sourcePill: $('#sourcePill'),
  countPill: $('#countPill'),

  btnDownloadCsv: $('#btnDownloadCsv'),
  btnCopyTsv: $('#btnCopyTsv'),
  btnReset: $('#btnReset'),

  btnUpload: $('#btnUpload'),

  tbody: $('#tbody'),
  log: $('#log')
};

const state = { file: null, source: '—', tx: [] };

function log(msg) {
  const t = new Date().toLocaleTimeString();
  el.log.textContent = `[${t}] ${msg}\n` + el.log.textContent;
}

function normSpaces(s) { return (s ?? '').toString().replace(/\s+/g, ' ').trim(); }

/* =========================
   Categorías (auto-sugeridas + edición manual)
   - Lista tomada del Flujo de Caja 2025 (Transacciones)
   - Reglas simples por palabras clave (puedes seguir ampliándolas)
========================= */

const CATEGORIES = ["", "Acueducto", "Arrendamiento", "Aseo", "CCB", "Celular Movistar Alek", "Celular Movistar Cata", "Celular Movistar Musicala", "ChatGPT", "Clases B2B", "Clases B2C", "Comisiones de email", "Comisiones de pago", "Comisión Bold", "Comisión Nequi", "Contabilidad", "Cuota de manejo Bancolombia", "Cuota de manejo Davivienda", "Diseño gráfico", "Diseño y publicidad", "Disney+", "Docentes Musicala Hogar", "Dotación", "EPS (Incapacidades, licencias, etc)", "EPS (incapacidades, licencias, etc)", "Enel Codensa", "Facebook", "Google Ads", "Impuesto 4x1000", "Impuesto ICA", "Impuesto IVA", "Impuesto Retefuente", "Impuesto Reteica", "Impuestos (predial, etc.)", "Instrumentos y equipos", "Intereses", "Internet Movistar", "Keybe", "Miplanilla", "Musicafé", "Netflix", "Nómina", "One Soluciones", "Otros gastos (especifique)", "Pago Proveedores", "Préstamo socios", "Reparaciones y mantenimiento", "SG SST", "Salarios Docentes prestación", "Seguros", "Spotify", "Tarjeta de crédito", "Tik Tok", "Transferencia Musicala", "Vigilancia"];

/* =========================
   Reglas de categoría (constantes del histórico 2025)
   - Orden importa: lo específico primero, lo genérico al final
========================= */

const CATEGORY_RULES = [
  // ===== BOLD (constantes) =====
  { re: /TRANSACCI[ÓO]N\s*BOLD/i, cat: "Clases B2C" },
  { re: /\bRETEICA\s*BOLD\b/i, cat: "Impuesto Reteica" },
  { re: /\bRETEFUENTE\s*BOLD\b/i, cat: "Impuesto Retefuente" },
  { re: /\bCOMISI[ÓO]N\s*BOLD\b/i, cat: "Comisión Bold" },
  { re: /PAGO\s+DE\s+PROV\s+BOLD\.?CO/i, cat: "Transferencia Musicala" },
  { re: /PAGO\s+INTERBANC\s+BOLD\.?CO/i, cat: "Transferencia Musicala" },
  { re: /PAGO\s+DE\s+PROV\s+BOLD\.CO/i, cat: "Transferencia Musicala" },

  // ===== EMAILS (constantes) =====
  { re: /COMISI[ÓO]N\s+E-?MAILS?\s+ENVIADOS/i, cat: "Comisiones de email" },
  { re: /SERVICIO\s+E-?MAILS?/i, cat: "Comisiones de email" },
  { re: /E-?MAILS?\s+ENVIADOS/i, cat: "Comisiones de email" },

  // ✅ Ajuste pedido: IVA relacionado a emails => email (no IVA)
  { re: /\bIVA\b.*E-?MAILS?|E-?MAILS?.*\bIVA\b/i, cat: "Comisiones de email" },

  // ===== TRANSFERENCIAS / INGRESOS (constantes) =====
  { re: /TRANSFERENCIA\s+CTA\s+SUC\s+VIRTUAL/i, cat: "Clases B2C" },
  { re: /TRANSFERENCIA\s+DESDE\s+NEQUI/i, cat: "Clases B2C" },

  // ===== NÓMINA / PROVEEDORES (constantes) =====
  { re: /PAGO\s+A\s+NOMIN|PAGO\s+A\s+NÓMIN/i, cat: "Nómina" },

  // ===== 4x1000 / GMF (constantes) =====
  { re: /IMPTO\s+GOBIERNO\s+4X1000/i, cat: "Impuesto 4x1000" },
  { re: /\b4X1000\b|GRAVAMEN\s*MOVIMIENTO\s*FINANCIER|GMF|AJUSTE\s*X\s*GRAVAMEN/i, cat: "Impuesto 4x1000" },

  // ===== COMISIONES DE PAGO (constantes) =====
  { re: /COBRO\s+PAGO\s+PROVEEDORES/i, cat: "Comisiones de pago" },
  { re: /COMISION\s+PAGO\s+A\s+PROVEEDORES/i, cat: "Comisiones de pago" },
  { re: /COMISION\s+PAGO\s+A\s+OTROS\s+BANCOS/i, cat: "Comisiones de pago" },
  { re: /SERVICIO\s+PAGO\s+A\s+PROVEEDORES/i, cat: "Comisiones de pago" },
  { re: /COMISION\s+POR\s+PAGOS\s+A\s+NEQUI/i, cat: "Comisión Nequi" },

  // ===== MIPLANILLA (constantes) =====
  { re: /PAGO\s+PSE\s+COMPENSAR-OI/i, cat: "Miplanilla" },
  { re: /\bMIPLANILLA\b|\bMIPLANILLACOM\b|\bCOMPENSAR\b/i, cat: "Miplanilla" },

  // ===== PLATAFORMAS (constantes) =====
  { re: /OPENAI|CHATGPT/i, cat: "ChatGPT" },
  { re: /DLO\*GOOGLE\s+ADS|GOOGLE\s+ADS/i, cat: "Google Ads" },
  { re: /\bKEYBE\b/i, cat: "Keybe" },

  // ===== BANCOS / CUOTAS MANEJO (constantes) =====
  { re: /CUOTA\s*MANEJO.*BANCOLOMBIA/i, cat: "Cuota de manejo Bancolombia" },
  { re: /COBRO\s*SERVICIO\s*EMPRESARIAL|CUOTA\s*MANEJO.*DAVIVIENDA/i, cat: "Cuota de manejo Davivienda" },

  // ===== IVA (otras cosas) =====
  // Si quieres que TODO IVA sea email, dime y borramos esta regla.
  { re: /\bIVA\b.*(PAGOS?\s*AUTOMATICOS?|PAGO\s*AUTOMATICO)|COBRO\s*IVA\s*PAGOS?\s*AUTOMATICOS?/i, cat: "Impuesto IVA" },
  { re: /IMPTOS?\s+A\s+LAS\s+VENTAS\s+POR\s+SERV\s+FINANC/i, cat: "Impuesto IVA" },

  // ===== Impuestos generales =====
  { re: /RETE\s*ICA|RETEICA|RTE\s*ICA/i, cat: "Impuesto Reteica" },
  { re: /RETE\s*FUENTE|RETEFUENTE|RTE\s*FUENTE|RETENCI[ÓO]N\s*FUENTE/i, cat: "Impuesto Retefuente" },

  // ===== Genéricos (al final) =====
  { re: /\bINTERESES\b|ABONO\s*INTERESES/i, cat: "Intereses" },
  { re: /PSE|PAYU|WOMPI|EPAYCO|MERCADOPAGO/i, cat: "Comisiones de pago" },
  { re: /\bCOMISI[ÓO]N\b/i, cat: "Comisiones de pago" }, // genérica (última)
];

function suggestCategory({ descripcion = '', metodo = '', tipo = '', monto = 0 } = {}) {
  const d = String(descripcion || '');
  const m = String(metodo || '');
  const t = String(tipo || '');
  const upper = d.toUpperCase();

  for (const rule of CATEGORY_RULES) {
    // Comisión Bold solo si viene de método Bold (evita que cualquier "comisión" se vaya allá)
    if (rule.cat === 'Comisión Bold' && !/BOLD/i.test(m)) continue;

    // Clases B2C por Bold: solo si es ingreso (evita que rete/comisión se vuelvan “clases”)
    if (rule.cat === 'Clases B2C') {
      const isBold = /BOLD/i.test(m) || /TRANSACCI/i.test(upper);
      if (!isBold) continue;
      if (t && t.toLowerCase() === 'egreso') continue;
      if (Number(monto) <= 0) continue;
    }

    if (rule.re.test(d)) return rule.cat;
  }

  // Fallback razonable: ingresos por Bold tienden a ser Clases B2C
  if (/BOLD/i.test(m) && (!t || t.toLowerCase() === 'ingreso') && Number(monto) > 0) return 'Clases B2C';
  return '';
}

function suggestCategory({ descripcion = '', metodo = '', tipo = '', monto = 0 } = {}) {
  const d = String(descripcion || '');
  const m = String(metodo || '');
  const t = String(tipo || '');
  const upper = d.toUpperCase();

  for (const rule of CATEGORY_RULES) {
    if (rule.cat === 'Comisión Bold' && !/BOLD/i.test(m)) continue;

    if (rule.cat === 'Clases B2C') {
      if (!(/BOLD/i.test(m) || /TRANSACCI/i.test(upper))) continue;
      if (t && t.toLowerCase() === 'egreso') continue;
    }

    if (rule.re.test(d)) return rule.cat;
  }

  if (/BOLD/i.test(m) && (!t || t.toLowerCase() === 'ingreso') && Number(monto) > 0) return 'Clases B2C';
  return '';
}

function applyAutoCategories(tx) {
  for (const r of tx) {
    if (!r.categoria) r.categoria = suggestCategory(r) || '';
  }
}

/**
 * Parser “general” (se queda como lo tenías).
 * Nota: con el fix de Bold XLSX (raw:true), para Bold casi siempre NO entra aquí (porque ya es number).
 */
function parseMoneyAny(v) {
  if (v === null || v === undefined) return NaN;
  if (typeof v === 'number') return v;
  let s = String(v).trim();
  if (!s) return NaN;

  s = s.replace(/\$/g, '').replace(/\s+/g, '').trim();

  const hasComma = s.includes(',');
  const hasDot = s.includes('.');

  // OJO: esto asume el formato LATAM (1.234.567,89) cuando hay coma + punto.
  // Por eso arreglamos Bold con raw:true, para no depender de este parse.
  if (hasComma && hasDot) s = s.replace(/\./g, '').replace(',', '.');
  else if (hasComma && !hasDot) s = s.replace(',', '.');

  s = s.replace(/[^0-9.+-]/g, '');
  const num = Number(s);
  return Number.isFinite(num) ? num : NaN;
}

function toISODateFromDMY(dmy) {
  const m = String(dmy).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return '';
  const dd = m[1].padStart(2, '0');
  const mm = m[2].padStart(2, '0');
  const yy = m[3];
  return `${yy}-${mm}-${dd}`;
}
function toISODateFromYYYYMMDD(yyyymmdd) {
  const s = String(yyyymmdd ?? '').trim();
  const m = s.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!m) return '';
  return `${m[1]}-${m[2]}-${m[3]}`;
}

function downloadText(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(a.href);
}

async function copyToClipboard(text) {
  await navigator.clipboard.writeText(text);
}

function txToCsv(tx) {
  const headers = ['Fecha', 'Tipo', 'Descripción', 'Monto', 'Método', 'Categoría', 'Observación'];
  const esc = (v) => {
    const s = (v ?? '').toString();
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const lines = [headers.join(',')];
  for (const r of tx) {
    lines.push([esc(r.fecha), esc(r.tipo), esc(r.descripcion), String(r.monto), esc(r.metodo), esc(r.categoria), esc(r.observacion)].join(','));
  }
  return lines.join('\n');
}
function txToTsv(tx) {
  const headers = ['Fecha', 'Tipo', 'Descripción', 'Monto', 'Método', 'Categoría', 'Observación'];
  const esc = (v) => (v ?? '').toString().replace(/\t/g, ' ').replace(/\r?\n/g, ' ');
  const lines = [headers.join('\t')];
  for (const r of tx) {
    lines.push([esc(r.fecha), esc(r.tipo), esc(r.descripcion), String(r.monto), esc(r.metodo), esc(r.categoria), esc(r.observacion)].join('\t'));
  }
  return lines.join('\n');
}

function renderCategoryCell(idx, value) {
  const v = (value ?? '').toString();
  const opts = CATEGORIES.map(c => {
    const label = c === '' ? '—' : c;
    const sel = (c === v) ? ' selected' : '';
    return `<option value="${String(c).replace(/"/g, '&quot;')}"${sel}>${label}</option>`;
  }).join('');
  return `<select class="catSel" data-idx="${idx}">${opts}</select>`;
}

function renderPreview() {
  el.tbody.innerHTML = '';
  const rows = state.tx.slice(0, 350);
  const frag = document.createDocumentFragment();

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${r.fecha}</td>
      <td>${r.tipo}</td>
      <td class="desc">${(r.descripcion ?? '')}</td>
      <td class="num">${Number(r.monto).toLocaleString('es-CO')}</td>
      <td>${r.metodo}</td>
      <td>${renderCategoryCell(i, r.categoria)}</td>
      <td>${r.observacion || ''}</td>
    `;
    frag.appendChild(tr);
  }
  el.tbody.appendChild(frag);

  el.countPill.textContent = `${state.tx.length} transacciones`;
  el.btnDownloadCsv.disabled = state.tx.length === 0;
  el.btnCopyTsv.disabled = state.tx.length === 0;
  el.btnUpload.disabled = !(state.tx.length);
}

function parseDelimited(text, delim) {
  const rows = [];
  let row = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (ch === '"') {
      if (inQuotes && next === '"') { cur += '"'; i++; }
      else inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && ch === delim) { row.push(cur); cur = ''; continue; }
    if (!inQuotes && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && next === '\n') { i++; }
      row.push(cur); rows.push(row);
      row = []; cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.length || row.length) { row.push(cur); rows.push(row); }
  return rows;
}

function detectDelimiter(text) {
  const line = (text || '').split(/\r?\n/).find(l => l.trim().length);
  if (!line) return ',';
  const comma = (line.match(/,/g) || []).length;
  const semi  = (line.match(/;/g) || []).length;
  const tab   = (line.match(/\t/g) || []).length;

  if (tab > comma && tab > semi) return '\t';
  if (semi > comma) return ';';
  return ',';
}

function parseCsv(text) {
  const delim = detectDelimiter(text);
  return parseDelimited(text, delim);
}

function detectSourceFromFile(file, raw2d = null) {
  const name = (file?.name || '').toLowerCase();
  if (name.includes('bancolombia') || name.endsWith('.csv')) return 'bancolombia';
  if (name.includes('davivienda')) return 'davivienda';
  if (name.includes('bold') || name.includes('reporte_mensual')) return 'bold';
  if (name.includes('nequi')) return 'nequi';

  if (Array.isArray(raw2d)) {
    const flat = raw2d.slice(0, 8).flat().map(v => String(v ?? '').trim().toUpperCase());
    if (flat.includes('TRANSACCIÓN') && flat.includes('VALOR TOTAL')) return 'davivienda';
    if (flat.includes('ESTADO ACTUAL') || flat.includes('ID TRANSACCION')) return 'bold';
  }
  if (name.endsWith('.xlsx')) return 'davivienda';
  return 'auto';
}

function convertBancolombiaFromCsv2d(rows2d) {
  const tx = [];
  if (!rows2d || !rows2d.length) return tx;

  const looksYYYYMMDD = (s) => /^\d{8}$/.test(String(s || '').trim());

  let idxFecha = 0;
  let idxCuenta = 1;
  let idxDesc = 6;
  let idxMonto = 8;

  const first = rows2d[0].map(v => String(v ?? '').trim());

  /* =====================================================
     NUEVO FORMATO BANCOLOMBIA (el que subiste)
     Cuenta | codigo | | FECHA | | VALOR | codigo | DESC
  ===================================================== */
  if (looksYYYYMMDD(first[3])) {
    idxCuenta = 0;
    idxFecha = 3;
    idxMonto = 5;
    idxDesc = 7;
  }

  /* =====================================================
     FORMATO ORIGINAL (el que ya soportaba el sistema)
  ===================================================== */
  else if (!looksYYYYMMDD(first[0])) {

    const header = first.map(h => h.toLowerCase());

    const findCol = (needles, fallback) => {
      const i = header.findIndex(h =>
        needles.some(n => h.includes(n))
      );
      return i >= 0 ? i : fallback;
    };

    idxFecha  = findCol(['fecha'], idxFecha);
    idxCuenta = findCol(['cuenta'], idxCuenta);
    idxDesc   = findCol(
      ['descripcion','descripción','concepto','detalle','motivo'],
      idxDesc
    );
    idxMonto  = findCol(['valor','monto','importe'], idxMonto);

    rows2d = rows2d.slice(1);
  }

  /* =====================================================
     CONVERSIÓN
  ===================================================== */

  for (const r of rows2d) {

    if (!r || !r.length) continue;

    const cuenta = normSpaces(r[idxCuenta] ?? '');
    const fecha = toISODateFromYYYYMMDD(
      normSpaces(r[idxFecha])
    );

    const desc = normSpaces(r[idxDesc] ?? '');
    const monto = parseMoneyAny(r[idxMonto]);

    if (!fecha || !Number.isFinite(monto)) continue;

    if (/^SALDO\b/i.test(desc)) continue;

    tx.push({
      fecha,
      tipo: monto >= 0 ? 'Ingreso' : 'Egreso',
      descripcion: desc || '(Sin descripción)',
      monto: Math.round(monto * 100) / 100,
      metodo: 'Bancolombia',
      categoria: '',
      observacion: cuenta ? `Cuenta ${cuenta}` : ''
    });
  }

  return tx;
}

// ✅ DAVIVIENDA: usa "Descripción motivo" como descripción real
function convertDaviviendaFrom2d(rows2d) {
  if (!rows2d || rows2d.length < 2) return [];
  const header = rows2d[0].map(h => normSpaces(h).toLowerCase());
  const idxFecha = header.indexOf('fecha de movimiento');
  const idxTran = header.indexOf('transacción') >= 0 ? header.indexOf('transacción') : header.indexOf('transaccion');
  const idxMotivo = header.indexOf('descripción motivo') >= 0 ? header.indexOf('descripción motivo') : header.indexOf('descripcion motivo');
  const idxValor = header.indexOf('valor total');

  if (idxFecha < 0 || idxTran < 0 || idxValor < 0) throw new Error('Davivienda: faltan columnas mínimas.');

  const tx = [];
  for (const r of rows2d.slice(1)) {
    const fechaISO = toISODateFromDMY(r[idxFecha]) || String(r[idxFecha]).slice(0, 10);
    const tran = normSpaces(r[idxTran]);
    const motivo = idxMotivo >= 0 ? normSpaces(r[idxMotivo]) : '';
    const valor = parseMoneyAny(r[idxValor]);
    if (!fechaISO || !Number.isFinite(valor)) continue;

    const isIngreso = /nota\s*cr[eé]dito/i.test(tran);
    const isEgreso = /nota\s*d[eé]bito/i.test(tran);
    const tipo = isIngreso ? 'Ingreso' : (isEgreso ? 'Egreso' : (valor >= 0 ? 'Ingreso' : 'Egreso'));
    const monto = (tipo === 'Egreso') ? -Math.abs(valor) : Math.abs(valor);

    tx.push({
      fecha: fechaISO,
      tipo,
      descripcion: motivo ? motivo : (tran || '(Sin descripción)'),
      monto: Math.round(monto * 100) / 100,
      metodo: 'Davivienda',
      categoria: '',
      observacion: (motivo && tran) ? `Transacción: ${tran}` : ''
    });
  }
  return tx;
}

function findBoldHeaderRow(rows2d) {
  const want = ['ID TRANSACCION', 'FECHA', 'ESTADO ACTUAL'];
  for (let i = 0; i < Math.min(rows2d.length, 50); i++) {
    const row = rows2d[i].map(v => String(v ?? '').trim().toUpperCase());
    if (want.every(w => row.includes(w))) return i;
  }
  return -1;
}

// ✅ BOLD: desglosa retefuente/reteica y comisión
function convertBoldFrom2d(rows2d, opts) {
  const headerRow = findBoldHeaderRow(rows2d);
  if (headerRow < 0) throw new Error('Bold: no pude detectar encabezados.');
  const headers = rows2d[headerRow].map(h => normSpaces(h).toUpperCase());
  const data = rows2d.slice(headerRow + 1);
  const col = (name) => headers.indexOf(name.toUpperCase());

  const iId = col('ID TRANSACCION');
  const iFecha = col('FECHA');
  const iEstado = col('ESTADO ACTUAL');
  const iDesc = col('DESCRIPCIÓN');
  const iValorTotal = col('VALOR TOTAL');
  const iDeposito = col('DEPOSITO EN CUENTA BOLD');

  const iRfuente = col('VALOR RETE FUENTE');
  const iRiva = col('VALOR RETE IVA');
  const iRica = col('VALOR RETE ICA');
  const iDed = col('TOTAL DEDUCCIÓN');

  if (iFecha < 0 || iDesc < 0) throw new Error('Bold: faltan columnas (FECHA / DESCRIPCIÓN).');

  const tx = [];
  for (const r of data) {
    if (!r || r.every(v => String(v ?? '').trim() === '')) continue;

    const estado = iEstado >= 0 ? normSpaces(r[iEstado]) : '';
    if (opts.onlyOk && estado && estado.toUpperCase() !== 'COBRO EXITOSO') continue;

    const fecha = String(r[iFecha]).slice(0, 10);
    const desc = normSpaces(r[iDesc] ?? '');
    const id = iId >= 0 ? normSpaces(r[iId]) : '';

    let principal = NaN;
    if (opts.mode === 'deposito' && iDeposito >= 0) principal = parseMoneyAny(r[iDeposito]);
    else principal = iValorTotal >= 0 ? parseMoneyAny(r[iValorTotal]) : NaN;

    if (!fecha || !Number.isFinite(principal)) continue;

    tx.push({
      fecha,
      tipo: principal >= 0 ? 'Ingreso' : 'Egreso',
      descripcion: desc || '(Pago Bold)',
      monto: Math.round(principal * 100) / 100,
      metodo: 'Bold',
      categoria: '',
      observacion: [id ? `ID: ${id}` : '', estado ? `Estado: ${estado}` : ''].filter(Boolean).join(' · ')
    });

    if (opts.splitFees) {
      const safe = (n) => Number.isFinite(n) ? n : 0;

      const vRfuente = iRfuente >= 0 ? safe(parseMoneyAny(r[iRfuente])) : 0;
      const vRiva = iRiva >= 0 ? safe(parseMoneyAny(r[iRiva])) : 0;
      const vRica = iRica >= 0 ? safe(parseMoneyAny(r[iRica])) : 0;
      const vDed = iDed >= 0 ? safe(parseMoneyAny(r[iDed])) : 0;

      const pushFee = (label, amount, categoria) => {
        if (!amount || Math.abs(amount) < 0.000001) return;
        tx.push({
          fecha,
          tipo: 'Egreso',
          descripcion: `${label} Bold`,
          monto: Math.round(-Math.abs(amount) * 100) / 100,
          metodo: 'Bold',
          categoria,
          observacion: id ? `ID: ${id}` : ''
        });
      };

      pushFee('Retefuente', vRfuente, 'Impuestos');
      pushFee('ReteIVA', vRiva, 'Impuestos');
      pushFee('ReteICA', vRica, 'Impuestos');

      const comision = vDed ? (vDed - (Math.abs(vRfuente) + Math.abs(vRiva) + Math.abs(vRica))) : 0;
      if (vDed && Math.abs(comision) > 0.000001) pushFee('Comisión', comision, 'Comisiones');
    }
  }
  return tx;
}

function findHeaderRowGeneric(rows2d, mustHave) {
  for (let i = 0; i < Math.min(rows2d.length, 40); i++) {
    const row = rows2d[i].map(v => String(v ?? '').trim().toLowerCase());
    if (mustHave.every(w => row.some(c => c.includes(w)))) return i;
  }
  return -1;
}

// ✅ NEQUI: intenta detectar columnas de rete/comisión si existen
function convertNequiFrom2d(rows2d, opts) {
  const hr = findHeaderRowGeneric(rows2d, ['fecha', 'valor']);
  const start = hr >= 0 ? hr : 0;
  const headers = rows2d[start].map(h => normSpaces(h).toLowerCase());
  const data = rows2d.slice(start + 1);

  const findCol = (containsArr) => {
    for (let i = 0; i < headers.length; i++) {
      const h = headers[i];
      if (!h) continue;
      if (containsArr.some(s => h.includes(s))) return i;
    }
    return -1;
  };

  const iFecha = findCol(['fecha']);
  const iValor = findCol(['valor', 'monto', 'importe', 'total']);
  const iDesc = findCol(['descrip', 'concept', 'detalle', 'motivo', 'referencia', 'transac']);

  const iRica = findCol(['reteica', 'rete ica', 'rte ica']);
  const iRfu = findCol(['retefuente', 'rete fuente', 'rte fuente', 'rtefuente']);
  const iCom = findCol(['comision', 'comisión', 'fee', 'tarifa']);
  const iDed = findCol(['deduccion', 'deducción', 'total deduccion', 'total deducción']);

  if (iFecha < 0 || iValor < 0) throw new Error('Nequi: no pude detectar columnas mínimas.');

  const tx = [];
  for (const r of data) {
    if (!r || r.every(v => String(v ?? '').trim() === '')) continue;
    const fecha = toISODateFromDMY(r[iFecha]) || String(r[iFecha]).slice(0, 10);
    const valor = parseMoneyAny(r[iValor]);
    if (!fecha || !Number.isFinite(valor)) continue;

    const desc = iDesc >= 0 ? normSpaces(r[iDesc]) : 'Movimiento Nequi';

    tx.push({
      fecha,
      tipo: valor >= 0 ? 'Ingreso' : 'Egreso',
      descripcion: desc || 'Movimiento Nequi',
      monto: Math.round(valor * 100) / 100,
      metodo: 'Nequi',
      categoria: '',
      observacion: ''
    });

    if (opts.splitFees) {
      const safe = (n) => Number.isFinite(n) ? n : 0;
      const vRica = iRica >= 0 ? safe(parseMoneyAny(r[iRica])) : 0;
      const vRfu = iRfu >= 0 ? safe(parseMoneyAny(r[iRfu])) : 0;

      let vCom = iCom >= 0 ? safe(parseMoneyAny(r[iCom])) : 0;
      const vDed = iDed >= 0 ? safe(parseMoneyAny(r[iDed])) : 0;
      if (!vCom && vDed) vCom = vDed - (Math.abs(vRica) + Math.abs(vRfu));

      const pushFee = (label, amount, categoria) => {
        if (!amount || Math.abs(amount) < 0.000001) return;
        tx.push({
          fecha,
          tipo: 'Egreso',
          descripcion: `${label} Nequi`,
          monto: Math.round(-Math.abs(amount) * 100) / 100,
          metodo: 'Nequi',
          categoria,
          observacion: ''
        });
      };

      pushFee('ReteICA', vRica, 'Impuestos');
      pushFee('Retefuente', vRfu, 'Impuestos');
      pushFee('Comisión', vCom, 'Comisiones');
    }
  }
  return tx;
}

function readFileAsText(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = () => rej(fr.error);
    fr.readAsText(file, 'utf-8');
  });
}
function readFileAsArrayBuffer(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => res(fr.result);
    fr.onerror = () => rej(fr.error);
    fr.readAsArrayBuffer(file);
  });
}

/**
 * ✅ XLSX reader configurable:
 * - raw:false -> mantiene strings formateados (bueno para algunos bancos/fechas)
 * - raw:true  -> mantiene números como number real (ideal para Bold para NO romper montos)
 */
async function readXlsxTo2d(file, { raw = false } = {}) {
  if (!window.XLSX) throw new Error('No cargó SheetJS (XLSX).');
  const buf = await readFileAsArrayBuffer(file);
  const wb = XLSX.read(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];

  const rows2d = XLSX.utils.sheet_to_json(ws, { header: 1, raw, defval: '' });

  while (rows2d.length && rows2d[0].every(v => String(v ?? '').trim() === '')) rows2d.shift();
  return rows2d;
}

async function processFile(file) {
  state.file = file;
  state.tx = [];
  el.filePill.textContent = file ? file.name : 'Sin archivo';
  el.sourcePill.textContent = 'Fuente: —';
  el.countPill.textContent = '0 transacciones';
  el.tbody.innerHTML = '';
  el.btnUpload.disabled = true;

  if (!file) return;

  const selected = el.sourceSelect.value;

  try {
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    let rows2d = null;

    if (ext === 'csv') {
      const txt = await readFileAsText(file);
      rows2d = parseCsv(txt).map(r => r.map(c => String(c ?? '').trim()));

      // Detect normal
      const detected = (selected === 'auto') ? detectSourceFromFile(file, rows2d) : selected;
      state.source = detected;

    } else if (ext === 'xlsx') {
      // 1) Preview raw:false para detectar headers con seguridad
      const preview = await readXlsxTo2d(file, { raw: false });
      const detectedPreview = (selected === 'auto') ? detectSourceFromFile(file, preview) : selected;
      state.source = detectedPreview;

      // 2) ✅ SOLO si es Bold, releemos con raw:true (montos como number)
      const mustUseRaw = (detectedPreview === 'bold');
      rows2d = mustUseRaw ? await readXlsxTo2d(file, { raw: true }) : preview;

    } else {
      throw new Error('Formato no soportado. Usa .csv o .xlsx');
    }

    el.sourcePill.textContent = `Fuente: ${state.source}`;
    log(`Archivo: ${file.name}`);
    log(`Fuente: ${selected} → ${state.source}`);

    let tx = [];
    if (state.source === 'bancolombia') tx = convertBancolombiaFromCsv2d(rows2d);
    else if (state.source === 'davivienda') {
      const idxHeader = rows2d.findIndex(r => r.map(v => String(v).toLowerCase()).includes('fecha de movimiento'));
      const sliced = idxHeader > 0 ? rows2d.slice(idxHeader) : rows2d;
      tx = convertDaviviendaFrom2d(sliced);
    } else if (state.source === 'bold') {
      tx = convertBoldFrom2d(rows2d, {
        mode: el.boldMode.value,
        onlyOk: !!el.boldOnlyOk.checked,
        splitFees: !!el.splitFees.checked
      });
    } else if (state.source === 'nequi') {
      tx = convertNequiFrom2d(rows2d, { splitFees: !!el.splitFees.checked });
    } else {
      throw new Error('No pude determinar la fuente. Elige el banco manualmente.');
    }

    applyAutoCategories(tx);

    tx.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '') || (b.monto - a.monto));
    state.tx = tx;
    renderPreview();
    log(`Convertidas: ${tx.length}`);
  } catch (err) {
    console.error(err);
    log(`ERROR: ${err?.message || err}`);
    state.tx = [];
    renderPreview();
  }
}

async function uploadToFlow() {
  if (!state.tx.length) { log('No hay transacciones para subir.'); return; }
  el.btnUpload.disabled = true;
  log('Subiendo al Flujo de Caja…');

  try {
    const payload = {
      token: AUTH_TOKEN,
      source: state.source,
      fileName: state.file?.name || '',
      createdAt: new Date().toISOString(),
      tx: state.tx
    };

    log(`POST → ${WEBAPP_URL}`);
    log(`Payload: ${state.tx.length} tx · source=${state.source} · file=${payload.fileName}`);

    const res = await fetch(WEBAPP_URL, {
      method: 'POST',
      mode: 'cors',
      redirect: 'follow',
      cache: 'no-store',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });

    const text = await res.text();

    log(`Respuesta: HTTP ${res.status} ${res.statusText}`);
    log(`Body (head): ${text.slice(0, 220)}${text.length > 220 ? '…' : ''}`);

    let data = null;
    try { data = JSON.parse(text); } catch { }

    if (!res.ok) {
      throw new Error((data && data.error) ? data.error : `HTTP ${res.status} — ${text.slice(0, 180)}`);
    }
    if (data && data.ok === false) {
      throw new Error(data.error || 'Error desconocido en backend');
    }

    log(`Subida lista ✅ (${data?.appended ?? '¿?'} filas)`);
  } catch (e) {
    log(`FETCH FAILED: ${e?.message || e}`);
    console.error('[uploadToFlow] error:', e);

    if (String(e?.message || e).toLowerCase().includes('failed to fetch')) {
      log('Tip: si estás en localhost (127.0.0.1), prueba desde GitHub Pages/https. Localhost a veces rompe con Apps Script.');
    }
  } finally {
    renderPreview();
    el.btnUpload.disabled = !(state.tx.length);
  }
}

/* =========================
   UI events
========================= */

el.fileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  processFile(file);
});
el.dropzone.addEventListener('click', () => el.fileInput.click());
el.dropzone.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.fileInput.click(); }
});
['dragenter', 'dragover'].forEach(ev => {
  el.dropzone.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); el.dropzone.classList.add('drag'); });
});
['dragleave', 'drop'].forEach(ev => {
  el.dropzone.addEventListener(ev, (e) => { e.preventDefault(); e.stopPropagation(); el.dropzone.classList.remove('drag'); });
});
el.dropzone.addEventListener('drop', (e) => {
  const file = e.dataTransfer?.files?.[0];
  if (file) { el.fileInput.value = ''; processFile(file); }
});

el.sourceSelect.addEventListener('change', () => { if (state.file) processFile(state.file); });
el.boldMode.addEventListener('change', () => { if (state.file) processFile(state.file); });
el.boldOnlyOk.addEventListener('change', () => { if (state.file) processFile(state.file); });
el.splitFees.addEventListener('change', () => { if (state.file) processFile(state.file); });

el.btnUpload.addEventListener('click', uploadToFlow);


// Categoría editable en la vista previa (antes de subir)
el.tbody.addEventListener('change', (e) => {
  const sel = e.target;
  if (!(sel && sel.classList && sel.classList.contains('catSel'))) return;
  const idx = Number(sel.getAttribute('data-idx'));
  if (!Number.isFinite(idx) || !state.tx[idx]) return;
  state.tx[idx].categoria = sel.value || '';
});


el.btnDownloadCsv.addEventListener('click', () => {
  const content = txToCsv(state.tx);
  const base = (state.file?.name || 'convertido').replace(/\.[^.]+$/, '');
  downloadText(`${base}_transacciones.csv`, content, 'text/csv;charset=utf-8');
  log('CSV descargado ✅');
});
el.btnCopyTsv.addEventListener('click', async () => {
  try { await copyToClipboard(txToTsv(state.tx)); log('TSV copiado ✅'); }
  catch { log('No pude copiar (permiso del navegador). Descarga CSV y ya.'); }
});
el.btnReset.addEventListener('click', () => {
  state.file = null; state.tx = [];
  el.fileInput.value = '';
  el.filePill.textContent = 'Sin archivo';
  el.sourcePill.textContent = 'Fuente: —';
  el.countPill.textContent = '0 transacciones';
  el.tbody.innerHTML = '';
  el.btnDownloadCsv.disabled = true;
  el.btnCopyTsv.disabled = true;
  el.btnUpload.disabled = true;
  el.log.textContent = '';
});

renderPreview();
log('Listo. Sube un archivo para empezar.');