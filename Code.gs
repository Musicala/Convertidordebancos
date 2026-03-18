const CFG = {
  SHEET_ID: '110X_qU2L7lnVc-VpP1Iq8J2DhkP8KHOSPyFaMvy16sI', // <- entre /d/ y /edit
  SHEET_NAME: 'Transacciones',
  TOKEN: 'MUSICALA-SECRET-2026',

  // fila plantilla para copiar formato/validación (tu hoja tiene dropdowns desde la fila 2)
  TEMPLATE_ROW: 2,
  START_COL: 1,
  NUM_COLS: 7
};

function doPost(e){
  try{
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);

    if((payload.token || '') !== CFG.TOKEN){
      return jsonOut({ ok:false, error:'TOKEN inválido. No autorizado.' });
    }

    const tx = Array.isArray(payload.tx) ? payload.tx : [];
    if(!tx.length) return jsonOut({ ok:true, appended:0, msg:'Sin transacciones.' });

    const ss = SpreadsheetApp.openById(CFG.SHEET_ID);
    const sh = ss.getSheetByName(CFG.SHEET_NAME);
    if(!sh) throw new Error('No existe la hoja: ' + CFG.SHEET_NAME);

    // Header si está vacío (o si la hoja está recién creada)
    if(sh.getLastRow() === 0){
      sh.appendRow(['Fecha','Tipo','Descripción','Monto','Categoría','Método de pago','Observación']);
    }

    // Construir filas en el ORDEN EXACTO de tu hoja (según tu screenshot):
    // A Fecha | B Tipo | C Descripción | D Monto | E Categoría | F Método de pago | G Observación
    const rows = tx.map(r => ([
      r.fecha || '',
      r.tipo || '',
      r.descripcion || '',
      Number(r.monto || 0),
      r.categoria || '',
      r.metodo || '',
      r.observacion || ''
    ]));

    const lock = LockService.getScriptLock();
    lock.waitLock(20000);

    const last = sh.getLastRow();
    const startRow = last + 1;

    // Inserta filas para que quede “como pegar” (y no pisar nada raro)
    sh.insertRowsAfter(last, rows.length);

    // Rango destino
    const dest = sh.getRange(startRow, CFG.START_COL, rows.length, CFG.NUM_COLS);

    // 1) Copiar formato + validación desde la fila plantilla (si existe)
    // Esto hace que los dropdowns se “hereden” igualitos.
    if(sh.getLastRow() >= CFG.TEMPLATE_ROW){
      const template = sh.getRange(CFG.TEMPLATE_ROW, CFG.START_COL, 1, CFG.NUM_COLS);

      // Formato
      template.copyTo(dest, SpreadsheetApp.CopyPasteType.PASTE_FORMAT, false);

      // Validaciones (dropdowns)
      template.copyTo(dest, SpreadsheetApp.CopyPasteType.PASTE_DATA_VALIDATION, false);
    }

    // 2) Pegar valores
    dest.setValues(rows);

    SpreadsheetApp.flush();
    lock.releaseLock();

    return jsonOut({ ok:true, appended: rows.length, sheet: CFG.SHEET_NAME, startRow });

  }catch(err){
    return jsonOut({ ok:false, error: String(err && err.message ? err.message : err) });
  }
}

function doGet(){
  return jsonOut({ ok:true, msg:'WebApp listo. Usa POST con JSON.' });
}

function jsonOut(obj){
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
