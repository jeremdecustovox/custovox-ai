/**
 * CustoVox - anonymous page-view and cookie-choice counter (sent by consent.js on custovox.ai).
 *
 * consent.js sends one event per page view ("view") with the visitor's consent state, and one
 * event when the visitor answers the banner ("choice"). States: granted, denied, gpc (Global
 * Privacy Control = automatic refusal), none (banner not answered yet).
 * No identifier, no IP, no cookie: only the date, event, state, page language, page path and
 * utm_source. It tells how many page views Google Analytics never sees (refusals, no answer).
 */

const CONSENT_SHEET = 'Consentement';
const CONSENT_HEADERS = ['date', 'event', 'state', 'language', 'page', 'utm source'];
const CONSENT_EVENTS = ['view', 'choice'];
const CONSENT_STATES = ['granted', 'denied', 'gpc', 'none'];

function handleConsent_(p) {
  const event = String(p.event || ''), state = String(p.state || '');
  if (CONSENT_EVENTS.indexOf(event) === -1 || CONSENT_STATES.indexOf(state) === -1) {
    return ContentService.createTextOutput('ignored');
  }
  const clean = (v, n) => String(v || '').replace(/[^\w\-\/.]/g, '').slice(0, n);
  consentSheet_().appendRow([new Date(), event, state, clean(p.language, 5), clean(p.page, 120), clean(p.utm, 40)]);
  return ContentService.createTextOutput('ok');
}

function consentSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(CONSENT_SHEET);
  if (!sheet) {
    sheet = ss.insertSheet(CONSENT_SHEET);
    sheet.appendRow(CONSENT_HEADERS);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

/** Deletes rows older than 13 months (retention stated in the privacy policy). Rows are in date order. */
function purgeConsent_() {
  const sheet = consentSheet_();
  const limit = new Date();
  limit.setMonth(limit.getMonth() - 13);
  const dates = sheet.getRange(1, 1, sheet.getLastRow(), 1).getValues();
  let old = 0;
  while (old + 1 < dates.length && dates[old + 1][0] instanceof Date && dates[old + 1][0] < limit) old++;
  if (old) sheet.deleteRows(2, old);
}

/** Digest lines: page views by consent state and banner answers, last 7 days and since the start. */
function consentLines_(since) {
  purgeConsent_();
  const rows = consentSheet_().getDataRange().getValues().slice(1);
  const n = (list, ev, st) => list.filter(r => r[1] === ev && r[2] === st).length;
  const line = (label, list) => {
    const views = list.filter(r => r[1] === 'view').length;
    const seen = n(list, 'view', 'granted');
    const rate = views ? Math.round(100 * seen / views) + ' %' : '—';
    return '  ' + label + ' : ' + views + ' pages vues, dont ' + seen + ' mesurées par GA4 (' + rate + ')' +
      ' · refus ' + n(list, 'view', 'denied') + ' · GPC ' + n(list, 'view', 'gpc') +
      ' · sans réponse ' + n(list, 'view', 'none') +
      ' — réponses au bandeau : accepté ' + n(list, 'choice', 'granted') + ', refusé ' + n(list, 'choice', 'denied');
  };
  return ['Audience anonyme (compteur sans cookie, toutes les pages vues) :',
    line('Cette semaine', rows.filter(r => r[0] >= since)), line('Depuis le début', rows)];
}
