export const PAYMENT_METHODS = [
  'Cash',
  'Bank Transfer',
  'bKash',
  'Nagad',
  'Rocket',
  'Debit Card',
  'Credit Card',
  'Other',
] as const;

export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

const METHOD_PREFIX_PATTERN = new RegExp(
  `^Via (${PAYMENT_METHODS.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?:\\s·\\s([\\s\\S]*))?$`
);

const MAX_NOTES_LENGTH = 500;

/**
 * Encodes an optional payment method into the existing `notes` Firestore field
 * so no unauthorized schema keys are added while preserving strict rule checks.
 */
export function encodePaymentMethodNote(
  method: PaymentMethod | '',
  rawNotes: string
): string | undefined {
  const cleaned = decodePaymentMethodNote(rawNotes).note.trim();
  if (!method) {
    return cleaned ? cleaned.slice(0, MAX_NOTES_LENGTH) : undefined;
  }
  const combined = cleaned ? `Via ${method} · ${cleaned}` : `Via ${method}`;
  return combined.slice(0, MAX_NOTES_LENGTH);
}

/**
 * Extracts a previously encoded payment method prefix from `notes`.
 * Safe for plain user notes and prevents duplicate prefixes on re-save.
 */
export function decodePaymentMethodNote(rawNotes?: string | null): {
  method: PaymentMethod | '';
  note: string;
} {
  if (!rawNotes) {
    return { method: '', note: '' };
  }
  const match = rawNotes.trim().match(METHOD_PREFIX_PATTERN);
  if (!match) {
    return { method: '', note: rawNotes };
  }
  return {
    method: match[1] as PaymentMethod,
    note: match[2] ?? '',
  };
}
