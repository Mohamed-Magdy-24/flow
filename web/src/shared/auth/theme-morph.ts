/**
 * Theme morph (#33): when the account's appearance or accent changes, the
 * old look cross-fades into the new one instead of snapping. Colours,
 * themes and contrast themselves are untouched — only the swap is eased,
 * with the motion tokens. The first apply (sign-in, page load) is instant:
 * there is no old look to morph from. Browsers without view transitions
 * swap instantly, exactly as before.
 */
export function applyThemeMorph(root: HTMLElement, theme: string, accent: string): void {
  const changed = root.dataset.theme !== undefined && (root.dataset.theme !== theme || root.dataset.accent !== accent);
  const apply = () => {
    root.dataset.theme = theme;
    root.dataset.accent = accent;
  };
  const doc = root.ownerDocument as Document & {
    startViewTransition?: (update: () => void) => unknown;
  };
  if (changed && typeof doc.startViewTransition === 'function') {
    doc.startViewTransition(apply);
  } else {
    apply();
  }
}
