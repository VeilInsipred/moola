import { checkDuplicateTransaction } from './dedupe';
import { parseReceiptText } from './parser';
import type { MerchantRule, Transaction } from './types';
// Single source of truth: the copy-pasteable Apps Script lives next to package.json.
import gmailBridgeScript from '../../gmail-bridge.gs?raw';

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

export const GMAIL_APPS_SCRIPT = gmailBridgeScript;

// Apps Script prefixes every Execution Log line with a timestamp and level.
// The real format (verified against a live execution log) is tab-separated and
// time-only — "7:51:23 PM\tInfo\t<payload>" — while older editors used
// "2026-12-17 17:00:00 Info", "12/17/2026, 7:51:23 PM INFO" or ISO timestamps.
// Whitespace is matched with \s* because the separators are tabs, not spaces.
const LOG_LINE_PREFIX_PATTERNS: RegExp[] = [
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z?\s*(?:[A-Za-z]{2,})?\s*/i,
  /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}(?:\.\d+)?\s*(?:[A-Za-z]{2,})?\s*/i,
  /^\d{1,2}\/\d{1,2}\/\d{4},?\s+\d{1,2}:\d{2}:\d{2}\s*(?:AM|PM)?\s*(?:[A-Za-z]{2,})?\s*/i,
  /^\d{1,2}:\d{2}:\d{2}\s*(?:AM|PM)?\s*(?:[A-Za-z]{2,})?\s*/i,
];

/**
 * Strips log line prefixes and re-joins the chunked JSON lines the Apps Script
 * emits. JSON.stringify never contains literal newlines, so dropping the
 * newlines between log entries reconstructs the original payload exactly —
 * and is harmless for pretty-printed JSON, where newlines are only whitespace.
 */
function normalizeLogOutput(raw: string): string {
  return raw
    .split(/\r?\n/)
    .map((line) => LOG_LINE_PREFIX_PATTERNS.reduce((acc, pattern) => acc.replace(pattern, ''), line))
    .join('');
}

function extractJsonPayload(raw: string): GmailBridgeMessage[] | null {
  // Support pasting directly from the Apps Script Execution Log (timestamped,
  // marker-wrapped or chunked) as well as a bare JSON array.
  let candidate = normalizeLogOutput(raw).trim();

  const markerMatch = candidate.match(/===MOOLA_START===([\s\S]*?)===MOOLA_END===/);
  if (markerMatch) {
    candidate = markerMatch[1].trim();
  }

  // Try the payload as-is first, then fall back to the outermost JSON array [...]
  // so stray text around (or inside) the markers never breaks the import.
  const direct = parseJsonMessageArray(candidate);
  if (direct) return direct;

  const startIdx = candidate.indexOf('[');
  const endIdx = candidate.lastIndexOf(']');
  if (startIdx === -1 || endIdx <= startIdx) return null;
  return parseJsonMessageArray(candidate.slice(startIdx, endIdx + 1));
}

function parseJsonMessageArray(text: string): GmailBridgeMessage[] | null {
  try {
    const parsed = JSON.parse(text);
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
