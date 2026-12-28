/**
 * The `@name` a mention pick writes into the message body, and the
 * clean removal of that text when its chip is removed. The mobile
 * composer does the same (`paper_chat_mention_text_dto.dart`): the
 * chip and the body text are one fact, so a reader of the plain
 * message sees who was addressed, where in the sentence they were
 * addressed, and removing the chip never leaves a name behind that
 * no longer notifies anyone. The notification itself rides the
 * mention ids, never this text.
 */
export interface MentionTextEdit {
  text: string;
  cursor: number;
}

const NAME_CHAR = /[\p{L}\p{M}\p{N}_'’-]/u;
const LEAD_IN = /[\s([{]/;

/**
 * Inserts `@fullName` at the cursor with the spacing the mobile
 * pick leaves: a separating space before it when it would touch
 * the previous word, a space behind it to keep typing (or the
 * cursor stepped over the space already there). Null when the
 * insertion would pass the message cap: the pick is refused
 * whole, never truncated, exactly as on mobile.
 */
export function insertMentionText(
  text: string,
  cursor: number,
  fullName: string,
  maxLength: number,
): MentionTextEdit | null {
  const name = fullName.trim();
  if (!name) return null;
  const at = Math.min(Math.max(cursor, 0), text.length);
  const lead = at > 0 && !LEAD_IN.test(text[at - 1]!) ? ' ' : '';
  const followedBySpace = text[at] === ' ';
  const inserted = `${lead}@${name}${followedBySpace ? '' : ' '}`;
  if (text.length + inserted.length > maxLength) return null;
  return {
    text: text.slice(0, at) + inserted + text.slice(at),
    cursor: at + inserted.length + (followedBySpace ? 1 : 0),
  };
}

/**
 * Removes one `@fullName` the pick wrote, with one adjacent space,
 * so the sentence closes up cleanly in either direction and in
 * Arabic as in Latin (the string is logical order either way). An
 * occurrence inside a word (an email), one that runs into a
 * longer word, and one that is really a longer-named person's
 * mention are never taken; text the author edited away from the
 * exact `@name` is theirs and stays.
 */
export function removeMentionText(
  text: string,
  fullName: string,
  cursor: number,
  otherNames: readonly string[] = [],
): MentionTextEdit {
  const name = fullName.trim();
  if (!name) return { text, cursor };
  const needle = `@${name}`;
  for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + 1)) {
    const end = at + needle.length;
    if (at > 0 && !LEAD_IN.test(text[at - 1]!)) continue;
    if (end < text.length && NAME_CHAR.test(text[end]!)) continue;
    if (otherNames.some((other) => other.trim().length > name.length && text.startsWith(`@${other.trim()}`, at))) continue;
    const [from, to] = removalSpan(text, at, end);
    return {
      text: text.slice(0, from) + text.slice(to),
      cursor: cursor <= from ? cursor : cursor >= to ? cursor - (to - from) : from,
    };
  }
  return { text, cursor };
}

/** The span to cut: the name plus the space that joined it to the sentence. */
function removalSpan(text: string, at: number, end: number): [number, number] {
  if (text[end] === ' ') return [at, end + 1];
  if (at > 0 && text[at - 1] === ' ') return [at - 1, end];
  return [at, end];
}
