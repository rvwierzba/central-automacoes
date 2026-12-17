/**
 * Central de Automações — API Backend (Google Apps Script Web App)
 * Projeto: R V Wierzba
 *
 * Planilha base: Central_Automacoes_DB
 * ID: 1_lxPjUctIX3tQatu0kfXXgSON8sc-QClxpypielaSes
 *
 * Pasta LinkedIn_Imagens:
 * ID: 1Q86lAc3NF6c9zYfcqyd2fHSZYxZBZYat
 *
 * IMPORTANTE (CORS):
 * O front-end (GitHub Pages) envia POST com Content-Type: text/plain;charset=utf-8
 * para evitar preflight OPTIONS (que o Apps Script não responde).
 * Este script lê o JSON a partir de e.postData.contents.
 */

const SPREADSHEET_ID = '1_lxPjUctIX3tQatu0kfXXgSON8sc-QClxpypielaSes';

const TABS = {
  vagas: 'Vagas',
  posts: 'Posts_LinkedIn',
  casas: 'Casas_Piracaia',
  logs: 'Logs',
};

/**
 * Execute esta função manualmente uma vez no editor do Apps Script
 * para gerar e salvar seu token secreto nas Script Properties.
 * Copie o valor exibido no Log de execução para colar no painel PWA.
 */
function setupToken() {
  const props = PropertiesService.getScriptProperties();
  let token = props.getProperty('API_TOKEN');
  if (!token) {
    token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    props.setProperty('API_TOKEN', token);
  }
  Logger.log('API_TOKEN configurado: ' + token);
  return token;
}

/**
 * Define manualmente um token personalizado, se preferir.
 */
function setCustomToken(novoToken) {
  if (!novoToken || String(novoToken).trim().length < 12) {
    throw new Error('Use um token com pelo menos 12 caracteres.');
  }
  PropertiesService.getScriptProperties().setProperty('API_TOKEN', String(novoToken).trim());
  Logger.log('API_TOKEN atualizado com sucesso.');
}

function getExpectedToken_() {
  return PropertiesService.getScriptProperties().getProperty('API_TOKEN') || '';
}

function isAuthorized_(providedToken) {
  const expected = getExpectedToken_();
  if (!expected) return false;
  return String(providedToken || '') === expected;
}

function jsonResponse_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * GET /exec?token=SEU_TOKEN&includeHistory=0|1
 * Retorna os itens das 3 abas em JSON.
 * Por padrão retorna apenas status === 'pendente'.
 * Para vagas do tipo 'email' com rascunho_id, carrega a prévia do rascunho do Gmail.
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    if (!isAuthorized_(params.token)) {
      return jsonResponse_({ ok: false, error: 'Token inválido ou não configurado.' });
    }

    const includeHistory = params.includeHistory === '1' || params.includeHistory === 'true';
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

    const vagas = readTab_(ss, TABS.vagas, includeHistory).map(attachDraftPreview_);
    const posts = readTab_(ss, TABS.posts, includeHistory);
    const casas = readTab_(ss, TABS.casas, includeHistory);
    const logs = readTab_(ss, TABS.logs, false);

    return jsonResponse_({
      ok: true,
      updatedAt: new Date().toISOString(),
      data: { vagas, posts, casas, logs },
    });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * POST /exec
 * Corpo (text/plain contendo JSON):
 * {
 *   "token": "SEU_TOKEN",
 *   "action": "send_draft" | "update_status",
 *   "tab": "vagas" | "posts" | "casas",
 *   "id": "vaga-20261218-1",
 *   "status": "enviado" | "concluido" | "postado" | "visitado" | "descartado",
 *   "rascunho_id": "..." // opcional em send_draft
 * }
 */
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);

    if (!isAuthorized_(body.token)) {
      return jsonResponse_({ ok: false, error: 'Token inválido ou não autorizado.' });
    }

    const tabKey = body.tab;
    const sheetName = TABS[tabKey];
    if (!sheetName) {
      return jsonResponse_({ ok: false, error: 'Aba inválida: ' + String(tabKey) });
    }

    const itemId = String(body.id || '').trim();
    if (!itemId) {
      return jsonResponse_({ ok: false, error: 'Campo "id" é obrigatório.' });
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      return jsonResponse_({ ok: false, error: 'Aba não encontrada na planilha: ' + sheetName });
    }

    const action = body.action;

    if (action === 'send_draft') {
      if (tabKey !== 'vagas') {
        return jsonResponse_({ ok: false, error: 'Ação send_draft só está disponível para vagas.' });
      }
      const rowInfo = findRowById_(sheet, itemId);
      if (!rowInfo) {
        return jsonResponse_({ ok: false, error: 'Registro não encontrado: ' + itemId });
      }

      const rascunhoIdIdx = rowInfo.headers.indexOf('rascunho_id');
      const statusIdx = rowInfo.headers.indexOf('status');
      const draftId = String(body.rascunho_id || (rascunhoIdIdx >= 0 ? rowInfo.values[rascunhoIdIdx] : '') || '').trim();

      if (!draftId) {
        return jsonResponse_({ ok: false, error: 'Esta vaga não possui rascunho_id registrado.' });
      }

      const draft = GmailApp.getDraft(draftId);
      if (!draft) {
        return jsonResponse_({ ok: false, error: 'Rascunho não encontrado no Gmail (pode já ter sido enviado ou apagado).' });
      }

      draft.send();

      if (statusIdx >= 0) {
        sheet.getRange(rowInfo.rowNumber, statusIdx + 1).setValue('enviado');
      }

      return jsonResponse_({
        ok: true,
        action: 'send_draft',
        id: itemId,
        status: 'enviado',
        message: 'Rascunho enviado pelo Gmail com sucesso.',
      });
    }

    if (action === 'update_status') {
      const newStatus = String(body.status || '').trim();
      if (!newStatus) {
        return jsonResponse_({ ok: false, error: 'Campo "status" é obrigatório.' });
      }

      const rowInfo = findRowById_(sheet, itemId);
      if (!rowInfo) {
        return jsonResponse_({ ok: false, error: 'Registro não encontrado: ' + itemId });
      }

      const statusIdx = rowInfo.headers.indexOf('status');
      if (statusIdx < 0) {
        return jsonResponse_({ ok: false, error: 'Coluna "status" não encontrada.' });
      }

      sheet.getRange(rowInfo.rowNumber, statusIdx + 1).setValue(newStatus);

      return jsonResponse_({
        ok: true,
        action: 'update_status',
        id: itemId,
        status: newStatus,
      });
    }

    return jsonResponse_({ ok: false, error: 'Ação desconhecida: ' + String(action) });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function readTab_(ss, sheetName, includeHistory) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) return [];

  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(function (h) { return String(h).trim(); });

  const items = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[0]) continue;

    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      let cell = row[j];
      if (cell instanceof Date) {
        cell = Utilities.formatDate(cell, Session.getScriptTimeZone() || 'America/Sao_Paulo', 'yyyy-MM-dd');
      }
      obj[headers[j]] = cell === null || cell === undefined ? '' : String(cell);
    }

    const st = (obj.status || '').toLowerCase().trim();
    if (!includeHistory && st !== 'pendente') continue;

    items.push(obj);
  }

  return items.reverse();
}

function findRowById_(sheet, itemId) {
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return null;

  const data = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = data[0].map(function (h) { return String(h).trim(); });
  const idIdx = headers.indexOf('id');
  if (idIdx < 0) return null;

  for (let i = 1; i < data.length; i++) {
    if (String(data[i][idIdx]).trim() === itemId) {
      return {
        rowNumber: i + 1,
        headers: headers,
        values: data[i],
      };
    }
  }
  return null;
}

function attachDraftPreview_(vaga) {
  if ((vaga.tipo || '').toLowerCase() !== 'email' || !vaga.rascunho_id) {
    return vaga;
  }
  try {
    const draft = GmailApp.getDraft(String(vaga.rascunho_id).trim());
    if (!draft) {
      vaga.draft_missing = true;
      return vaga;
    }
    const msg = draft.getMessage();
    vaga.draft_to = msg.getTo() || '';
    vaga.draft_subject = msg.getSubject() || '';
    vaga.draft_body_plain = msg.getPlainBody() || '';
    vaga.draft_attachments = msg.getAttachments().map(function (a) { return a.getName(); });
  } catch (e) {
    vaga.draft_missing = true;
  }
  return vaga;
}
