import type { Transaction } from './types';

export type DedupeOutcome =
  | { status: 'unique' }
  | { status: 'exact_duplicate'; matchedId: string; reason: string }
  | { status: 'potential_duplicate'; matchedId: string; reason: string };

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;

export function checkDuplicateTransaction(
  candidate: Pick<
    Transaction,
    'source' | 'sourceMessageId' | 'reference' | 'amountMinor' | 'currency' | 'occurredAt' | 'recipient'
  >,
  existing: Transaction[]
): DedupeOutcome {
  if (candidate.sourceMessageId) {
    const byMsgId = existing.find(
      (t) => t.sourceMessageId && t.sourceMessageId === candidate.sourceMessageId
    );
    if (byMsgId) {
      return {
        status: 'exact_duplicate',
        matchedId: byMsgId.id,
        reason: `Matching message ID (${candidate.sourceMessageId})`,
      };
    }
  }

  if (candidate.reference) {
    const refLower = candidate.reference.toLowerCase();
    const byRef = existing.find(
      (t) =>
        t.reference &&
        t.reference.toLowerCase() === refLower &&
        (t.source === candidate.source ||
          (t.amountMinor === candidate.amountMinor && t.currency === candidate.currency))
    );
    if (byRef) {
      return {
        status: 'exact_duplicate',
        matchedId: byRef.id,
        reason: `Matching reference ${candidate.reference}`,
      };
    }
  }

  const candidateTime = Date.parse(candidate.occurredAt);
  if (!Number.isNaN(candidateTime)) {
    const similar = existing.find((t) => {
      if (t.amountMinor !== candidate.amountMinor || t.currency !== candidate.currency) {
        return false;
      }
      const tTime = Date.parse(t.occurredAt);
      if (Number.isNaN(tTime)) return false;
      return Math.abs(tTime - candidateTime) <= TWO_HOURS_MS;
    });
    if (similar) {
      return {
        status: 'potential_duplicate',
        matchedId: similar.id,
        reason: `Same amount & currency near ${similar.recipient}`,
      };
    }
  }

  return { status: 'unique' };
}
