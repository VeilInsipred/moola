/**
 * ============================================================
 *  Moola Gmail Receipt Bridge — Google Apps Script
 * ============================================================
 * Reads your real Gmail mailbox through Google's built-in GmailApp
 * service. Everything runs inside your own Google account, so there
 * is no Google Cloud Console, no API key and no client secret: you
 * approve the script once (read-only Gmail scope) and it reads the
 * mail you are already signed in with.
 *
 *  SETUP (about 60 seconds)
 *   1. Open https://script.google.com  ->  New project
 *   2. Replace the placeholder code with this file, then Ctrl+S
 *   3. Pick `testConnection` in the function dropdown -> Run
 *   4. Approve the authorization prompt (your script, your mailbox)
 *   5. In the Execution Log you must see your address, your inbox
 *      counts and the subject of a real message, ending with
 *      ===MOOLA_TEST_OK===   <- this proves the Gmail connection
 *   6. Pick `exportMoolaReceipts` -> Run, then copy everything
 *      between ===MOOLA_START=== and ===MOOLA_END=== into Moola
 *
 *  Each export is also written to a spreadsheet named
 *  "Moola Gmail Export" (Date / From / Subject / Body) so you can
 *  read your emails in a table without touching the log.
 *
 *  PERMISSIONS: gmail.readonly (reading mail), spreadsheets
 *  (the optional readable table), logging, script storage.
 *  Nothing is sent, deleted or modified in Gmail.
 *  Want the absolute minimum? Delete writeReadableSheet() and
 *  getTargetSpreadsheet_() below and the script only asks for
 *  gmail.readonly.
 * ============================================================
 */

var CONFIG = {
  // Gmail search query. Swap it for anything you like, e.g.
  //   'in:inbox newer_than:7d'                -> any recent mail
  //   'is:unread'                             -> everything unread
  //   'from:(gtbank OR opay) newer_than:30d'  -> receipts only (default)
  query:
    'from:(gtbank OR accessbank OR zenithbank OR uba OR opay OR kuda OR palmpay OR moniepoint OR paystack OR flutterwave) newer_than:30d',

  maxThreads: 100, // search() pages through 50 threads at a time
  maxMessages: 250, // hard cap so the export stays easy to copy
  maxBodyChars: 1500, // bodies are truncated to this length
  logChunkChars: 3000, // long JSON is logged in chunks (keeps lines copyable)
  sheetName: 'Moola Export',
};

/**
 * STEP 1 — connection test. Run this first.
 * If it prints your account, your inbox counts and a real subject,
 * the script is genuinely connected to your Gmail.
 */
function testConnection() {
  var email = Session.getActiveUser().getEmail();
  Logger.log('1. Signed-in account : ' + (email || '(hidden by Google, connection still active)'));

  Logger.log('2. Unread in inbox   : ' + GmailApp.getInboxUnreadCount());

  var inbox = GmailApp.getInboxThreads(0, 100);
  Logger.log(
    '3. Inbox threads read : ' + inbox.length + (inbox.length === 100 ? '+ (first 100)' : '')
  );

  if (inbox.length > 0) {
    var sample = inbox[0].getMessages()[0];
    var sampleDate = sample.getDate();
    Logger.log(
      '4. Real message read : ' +
        sample.getFrom() +
        ' | ' +
        sample.getSubject() +
        ' | ' +
        (sampleDate ? sampleDate.toISOString() : 'no date')
    );
  } else {
    Logger.log('4. Real message read : inbox is empty');
  }

  var matches = GmailApp.search(CONFIG.query, 0, 5);
  Logger.log('5. Query matches     : ' + matches.length + ' thread(s) on this page');
  if (matches.length > 0) {
    Logger.log('   First match       : ' + matches[0].getFirstMessageSubject());
  }

  Logger.log('===MOOLA_TEST_OK===');
}

/** STEP 2 — export the receipt emails configured in CONFIG.query. */
function exportMoolaReceipts() {
  runExport(CONFIG.query);
}

/** Alternative — read ANY recent mail instead of bank/fintech senders. */
function readRecentEmails() {
  runExport('in:inbox newer_than:7d');
}

/** Runs a search, builds the Moola JSON payload and writes both outputs. */
function runExport(query) {
  var started = Date.now();
  Logger.log('Query: ' + query);

  var messages = collectMessages(query);
  if (messages.length === 0) {
    Logger.log('No messages matched. Widen CONFIG.query (e.g. "in:inbox newer_than:30d").');
    return;
  }

  var payload = messages.map(function (m) {
    var when = m.getDate();
    return {
      messageId: m.getId(),
      from: m.getFrom(),
      subject: m.getSubject(),
      date: when ? when.toISOString() : '',
      body: readBody(m),
    };
  });

  logJsonForMoola(payload);
  writeReadableSheet(payload);

  Logger.log(
    'Exported ' + payload.length + ' message(s) in ' + ((Date.now() - started) / 1000).toFixed(1) + 's'
  );
}

/**
 * Pages through GmailApp.search() (max 50 threads per call) and collects
 * de-duplicated messages so replies inside a thread are not exported twice.
 */
function collectMessages(query) {
  var pageSize = 50;
  var seen = {};
  var messages = [];

  for (var start = 0; start < CONFIG.maxThreads && messages.length < CONFIG.maxMessages; start += pageSize) {
    var threads = GmailApp.search(query, start, pageSize);
    if (threads.length === 0) break;

    for (var i = 0; i < threads.length && messages.length < CONFIG.maxMessages; i++) {
      var msgs = threads[i].getMessages();
      for (var j = 0; j < msgs.length && messages.length < CONFIG.maxMessages; j++) {
        var id = msgs[j].getId();
        if (seen[id]) continue;
        seen[id] = true;
        messages.push(msgs[j]);
      }
    }

    if (threads.length < pageSize) break; // last page
  }

  return messages;
}

/** Plain-text body with an HTML fallback (never mutates the mailbox). */
function readBody(message) {
  var body = message.getPlainBody();
  if (!body) {
    body = (message.getBody() || '')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&');
  }
  return body.replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, CONFIG.maxBodyChars);
}

/**
 * Prints the JSON between ===MOOLA_START=== / ===MOOLA_END===, chunked so no
 * single log line is enormous. Chunks never begin with a digit, which lets the
 * Moola parser strip Apps Script's per-line timestamps and rejoin safely.
 */
function logJsonForMoola(payload) {
  var json = JSON.stringify(payload);
  Logger.log('===MOOLA_START===');

  var start = 0;
  while (start < json.length) {
    var end = Math.min(start + CONFIG.logChunkChars, json.length);
    while (end < json.length && /\d/.test(json.charAt(end))) end++;
    Logger.log(json.slice(start, end));
    start = end;
  }

  Logger.log('===MOOLA_END===');
}

/** Human-readable table of the same emails, for reading your mail directly. */
function writeReadableSheet(payload) {
  try {
    var ss = getTargetSpreadsheet_();
    var sheet = ss.getSheetByName(CONFIG.sheetName) || ss.insertSheet(CONFIG.sheetName);
    sheet.clearContents();
    sheet.appendRow(['Date', 'From', 'Subject', 'Message ID', 'Body']);
    payload.forEach(function (row) {
      sheet.appendRow([row.date, row.from, row.subject, row.messageId, row.body]);
    });
    sheet.setFrozenRows(1);
    Logger.log('Readable copy     : ' + ss.getUrl());
  } catch (e) {
    Logger.log('Sheet copy skipped (' + e.message + ') — the log export above still works.');
  }
}

/**
 * Uses the attached spreadsheet when the script is bound to a Sheet,
 * otherwise reuses (or creates once) a standalone "Moola Gmail Export"
 * spreadsheet. The ID is cached in Script Properties — no Drive scope.
 */
function getTargetSpreadsheet_() {
  var bound = SpreadsheetApp.getActiveSpreadsheet();
  if (bound) return bound;

  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty('MOOLA_SPREADSHEET_ID');
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (err) {
      // Spreadsheet was deleted — fall through and create a new one.
    }
  }

  var created = SpreadsheetApp.create('Moola Gmail Export');
  props.setProperty('MOOLA_SPREADSHEET_ID', created.getId());
  return created;
}

/** Optional menu when the script is attached to a Google Sheet. */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('Moola')
      .addItem('1 · Test Gmail connection', 'testConnection')
      .addItem('2 · Export bank receipts', 'exportMoolaReceipts')
      .addItem('Read recent inbox (7 days)', 'readRecentEmails')
      .addToUi();
  } catch (e) {
    // Standalone project: run functions from the editor instead.
  }
}
