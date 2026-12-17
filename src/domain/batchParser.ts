import { checkDuplicateTransaction } from './dedupe';
import { parseReceiptText } from './parser';
import type { MerchantRule, Transaction } from './types';

export interface GmailBridgeMessage {
  messageId?: string;
  from?: string;
  subject?: string;
  date?: string;
  body?: string;
}

export interface BatchParsedItem {
  tx: Omit<Transaction, 'id' | 'userId' | 'createdAt'>;
  warnings: string[];
  duplicateStatus: 'unique' | 'exact_duplicate' | 'potential_duplicate';
  duplicateReason?: string;
}

export interface BatchParseSummary {
  items: BatchParsedItem[];
  errors: Array<{ index: number; snippet: string; reason: string }>;
  kind: 'gmail_json' | 'multi_text' | 'single_text';
}

export const GMAIL_APPS_SCRIPT = `// Moola Gmail Receipt Bridge (Zero Google Cloud Console setup)
// 1. Open https://script.google.com -> New project
// 2. Paste this code, click Run, and approve your own script
// 3. Copy the JSON output from Execution Log into Moola

function exportMoolaReceipts() {
  var query = 'from:(gtbank OR accessbank OR zenithbank OR uba OR opay OR kuda OR palmpay OR moniepoint OR paystack OR flutterwave) newer_than:30d';
  var threads = GmailApp.search(query, 0, 20);
  var out = [];

  for (var i = 0; i < threads.length; i++) {
    var msgs = threads[i].getMessages();
    for (var j = 0; j < msgs.length; j++) {
      var m = msgs[j];
      out.push({
        messageId: m.getId(),
        from: m.getFrom(),
        subject: m.getSubject(),
        date: m.getDate().toISOString(),
        body: (m.getPlainBody() || '').slice(0, 2000)
      });
    }
  }
  Logger.log('===MOOLA_START===');
  Logger.log(JSON.stringify(out));
  Logger.log('===MOOLA_END===');
}`;

function extractJsonPayload(raw: string): GmailBridgeMessage[] | null {
  let candidate = raw.trim();

  // Support pasting directly from Google Apps Script Execution Log (with ===MOOLA_START=== markers or timestamps)
  const markerMatch = candidate.match(/===MOOLA_START===([\s\S]*?)===MOOLA_END===/);
  if (markerMatch) {
    candidate = markerMatch[1]
      .replace(/^\d{4}-\d{2}-\d{2}.*?Info\s+/gm, '')
      .trim();
  }

  // Fallback: find outermost JSON array [...]
  if (!candidate.startsWith('[')) {
    const startIdx = candidate.indexOf('[');
    const endIdx = candidate.lastIndexOf(']');
    if (startIdx !== -1 && endIdx > startIdx) {
      candidate = candidate.slice(startIdx, endIdx + 1);
    }
  }

  if (!candidate.startsWith('[')) return null;

  try {
    const parsed = JSON.parse(candidate);
    if (!Array.isArray(parsed)) return null;
    const valid = parsed.filter(
      (item) => item && typeof item === 'object' && ('body' in item || 'subject' in item)
    );
    return valid.length > 0 ? (valid as GmailBridgeMessage[]) : null;
  } catch {
    return null;
  }
}

function splitMultiReceiptText(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // Explicit --- separator
  if (/^---+\s*$/m.test(trimmed)) {
    return trimmed
      .split(/^---+\s*$/m)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  // Check if multiple blank-line chunks each look like independent alerts (2+ blocks with currency/amount)
  const blocks = trimmed
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length > 1) {
    const blocksWithAmounts = blocks.filter((b) =>
      /(NGN|USD|GBP|EUR|₦|\$|£|€)\s*[\d,]+/i.test(b)
    );
    if (blocksWithAmounts.length >= 2) {
      return blocks;
    }
  }

  return [trimmed];
}

export function parseBatchInput(
  rawInput: string,
  existingTransactions: Transaction[],
  merchantRules: MerchantRule[]
): BatchParseSummary {
  const items: BatchParsedItem[] = [];
  const errors: Array<{ index: number; snippet: string; reason: string }> = [];

  // Track cumulative list so duplicates inside the same batch are also caught
  const runningExisting: Transaction[] = [...existingTransactions];

  const jsonMsgs = extractJsonPayload(rawInput);
  if (jsonMsgs) {
    jsonMsgs.forEach((msg, index) => {
      const syntheticEml = [
        msg.from ? `From: ${msg.from}` : '',
        msg.subject ? `Subject: ${msg.subject}` : '',
        msg.date ? `Date: ${msg.date}` : '',
        msg.messageId ? `Message-ID: ${msg.messageId}` : '',
        '',
        msg.body ?? '',
      ]
        .filter((line, idx, arr) => !(line === '' && idx > 0 && arr[idx - 1] === ''))
        .join('\n');

      const res = parseReceiptText(syntheticEml, merchantRules);
      if (!res.ok || !res.transaction) {
        errors.push({
          index,
          snippet: msg.subject || (msg.body ?? '').slice(0, 50) || 'Empty message',
          reason: res.reason ?? 'Could not extract amount',
        });
        return;
      }

      const txWithMsgId = {
        ...res.transaction,
        sourceMessageId: msg.messageId || res.transaction.sourceMessageId,
      };
      const dedupe = checkDuplicateTransaction(txWithMsgId, runningExisting);
      items.push({
        tx: txWithMsgId,
        warnings: res.warnings,
        duplicateStatus: dedupe.status,
        duplicateReason: dedupe.status === 'unique' ? undefined : dedupe.reason,
      });

      if (dedupe.status !== 'exact_duplicate') {
        runningExisting.push({
          ...txWithMsgId,
          id: `batch-tmp-${index}`,
          userId: 'tmp',
          createdAt: new Date().toISOString(),
        });
      }
    });

    return { items, errors, kind: 'gmail_json' };
  }

  const chunks = splitMultiReceiptText(rawInput);
  chunks.forEach((chunk, index) => {
    const res = parseReceiptText(chunk, merchantRules);
    if (!res.ok || !res.transaction) {
      errors.push({
        index,
        snippet: chunk.slice(0, 60),
        reason: res.reason ?? 'Unsupported receipt format',
      });
      return;
    }

    const dedupe = checkDuplicateTransaction(res.transaction, runningExisting);
    items.push({
      tx: res.transaction,
      warnings: res.warnings,
      duplicateStatus: dedupe.status,
      duplicateReason: dedupe.status === 'unique' ? undefined : dedupe.reason,
    });

    if (dedupe.status !== 'exact_duplicate') {
      runningExisting.push({
        ...res.transaction,
        id: `batch-tmp-${index}`,
        userId: 'tmp',
        createdAt: new Date().toISOString(),
      });
    }
  });

  return {
    items,
    errors,
    kind: chunks.length > 1 ? 'multi_text' : 'single_text',
  };
}
