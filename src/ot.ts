import type { TextEditOp } from './protocol';

/**
 * Apply a sequence of TextEditOp to a string document.
 * Edits within a single VS Code change event are ordered from end to start or
 * relative to the document state; we sort descending by offset when applying
 * multiple independent edits from the same batch, or apply sequentially.
 */
export function applyEditsToText(text: string, edits: TextEditOp[]): string {
  let result = text;
  // VS Code's contentChanges are already ordered so that applying them
  // sequentially (one after another) produces the exact new document text.
  for (const edit of edits) {
    const start = Math.max(0, Math.min(edit.offset, result.length));
    const end = Math.max(start, Math.min(start + edit.length, result.length));
    result = result.slice(0, start) + edit.text + result.slice(end);
  }
  return result;
}

/**
 * Transform `op` so it can be applied AFTER `against` has already been applied.
 * Both `op` and `against` were originally created against the same document state.
 */
export function transformEdit(
  op: TextEditOp,
  against: TextEditOp,
  opHasPriority = false
): TextEditOp {
  const delta = against.text.length - against.length;
  const aStart = against.offset;
  const aEnd = against.offset + against.length;
  const bStart = op.offset;
  const bEnd = op.offset + op.length;

  // Case 1: op is strictly before against
  if (bEnd < aStart || (bEnd === aStart && op.length === 0 && !opHasPriority && against.length === 0 && aStart === bStart)) {
    if (bEnd < aStart) {
      return { ...op };
    }
  }

  if (bEnd <= aStart) {
    if (bEnd === aStart && bStart === aStart && against.length === 0 && !opHasPriority) {
      // Both are pure insertions at the exact same offset; tie-break by priority
      return { offset: op.offset + delta, length: op.length, text: op.text };
    }
    return { ...op };
  }

  // Case 2: op is strictly after against
  if (bStart >= aEnd) {
    return {
      offset: op.offset + delta,
      length: op.length,
      text: op.text,
    };
  }

  // Case 3: Overlapping ranges
  if (bStart >= aStart && bEnd <= aEnd) {
    // op is completely inside against's deleted range
    return {
      offset: aStart + against.text.length,
      length: 0,
      text: op.text,
    };
  }

  if (aStart >= bStart && aEnd <= bEnd) {
    // against is completely inside op's deleted range
    return {
      offset: bStart,
      length: op.length + delta,
      text: op.text,
    };
  }

  if (bStart < aStart && bEnd > aStart && bEnd <= aEnd) {
    // op starts before against and ends inside against
    return {
      offset: bStart,
      length: aStart - bStart,
      text: op.text,
    };
  }

  // op starts inside against and ends after against
  const overlap = aEnd - bStart;
  return {
    offset: aStart + against.text.length,
    length: Math.max(0, op.length - overlap),
    text: op.text,
  };
}

/**
 * Transform a list of edits `ops` against a single `against` edit.
 */
export function transformEditsAgainstOne(
  ops: TextEditOp[],
  against: TextEditOp,
  opHasPriority = false
): TextEditOp[] {
  return ops.map((op) => transformEdit(op, against, opHasPriority));
}

/**
 * Transform `ops` against a sequence of already-applied `history` edits.
 */
export function transformEdits(
  ops: TextEditOp[],
  history: TextEditOp[],
  opHasPriority = false
): TextEditOp[] {
  let current = ops.map((e) => ({ ...e }));
  for (const h of history) {
    current = transformEditsAgainstOne(current, h, opHasPriority);
  }
  return current;
}
