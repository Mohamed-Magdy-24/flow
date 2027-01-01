import { describe, expect, it } from 'vitest';

/**
 * The editor's cards follow the order a paper is built in.
 *
 * The order is a product decision, not a matter of taste: an administrator says what the paper is, what it
 * carries, what files it needs, where signatures print, which stages it passes, what statuses it can hold,
 * and only then saves. The commit that introduced it (b179e708) shipped no test, and the one written first
 * was removed for being fragile: it rendered the whole page and needed a full fixture of the controller.
 *
 * This test reads the page's own composition instead of rendering it. It cannot be flaky - there is no
 * timing, no fixture and no state - and it fails the moment the cards are out of the documented order, a
 * card disappears, or a card is rendered twice.
 */
const PAGE = (import.meta.glob('/src/features/settings/DocTypeEditorPage/DocTypeEditorPage.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>)['/src/features/settings/DocTypeEditorPage/DocTypeEditorPage.tsx'] ?? '';

/** The order he asked for, written down once. */
const DOCUMENTED_ORDER = [
  'DocTypeBasicsCard', // the type itself
  'DocTypeFieldsCard', // what it carries
  'DocTypeSlotsAndPlacements', // the files it needs, and where signatures print
  'DocTypeStepsCard', // the stages it passes through
  'DocTypeStatusesCard', // the statuses it can hold
  'DocTypePdfAndSave', // and then save
];

/** The cards as the page composes them, in the order they are written inside the editor's column. */
function composedCards(): string[] {
  const column = PAGE.slice(PAGE.indexOf('<div className="docedit">'));
  const body = column.slice(0, column.indexOf('</div>'));
  return [...body.matchAll(/<(DocType\w+)/g)].map((match) => match[1]!);
}

describe('the document type editor composes its cards in the documented order', () => {
  it('reads the page at all, so an empty result cannot pass for agreement', () => {
    expect(PAGE.length).toBeGreaterThan(500);
    expect(composedCards().length).toBeGreaterThanOrEqual(DOCUMENTED_ORDER.length);
  });

  it('renders the cards in that order, each once', () => {
    expect(composedCards()).toEqual(DOCUMENTED_ORDER);
  });

  it('imports every card it renders, so a card cannot be drawn from somewhere else', () => {
    for (const card of DOCUMENTED_ORDER) {
      expect(PAGE).toContain(`import { ${card} } from './${card}'`);
    }
  });

  it('puts save last, never above a card that decides what is saved', () => {
    const cards = composedCards();
    expect(cards[cards.length - 1]).toBe('DocTypePdfAndSave');
  });
});
