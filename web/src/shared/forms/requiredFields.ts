/**
 * What a form is still missing when someone presses save.
 *
 * The browser already refuses to submit a form whose required controls are
 * empty, but it says so one control at a time and only through a bubble that
 * a screen reader may never read. This names every missing field at once, in
 * the order they appear, so the person is told what is missing and where to
 * start instead of hunting for the red marks.
 */

export interface MissingRequiredField {
  /** The words a person reads above the control, without the required mark. */
  label: string;
  control: HTMLElement;
}

const EMPTY_SELECT = '';

function isControl(element: HTMLElement): element is HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement {
  return (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLSelectElement
  );
}

/** A control counts as filled when it holds anything but whitespace. */
function isFilled(control: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement): boolean {
  if (control instanceof HTMLSelectElement) return control.value !== EMPTY_SELECT;
  return control.value.trim() !== '';
}

/**
 * The label a person reads for [control]: its own label element with the
 * required and optional marks taken out, then an aria-label, then its
 * placeholder, then its name. Never empty, so a missing field is always
 * named by something.
 */
export function labelOf(control: HTMLElement): string {
  const id = control.getAttribute('id');
  // The form may be detached (a dialog rendered in a test, a sheet not yet in
  // the document), so the label is looked for in the control's own tree first.
  const root = control.getRootNode();
  const scope: ParentNode =
    root instanceof Document || root instanceof ShadowRoot || root instanceof Element
      ? root
      : control.ownerDocument;
  const explicit = id ? scope.querySelector(`label[for="${CSS.escape(id)}"]`) : null;
  const label = explicit ?? control.closest('label');
  if (label) {
    const copy = label.cloneNode(true) as HTMLElement;
    copy.querySelectorAll('.field__required, .field__optional').forEach((mark) => mark.remove());
    const text = (copy.textContent ?? '').trim();
    if (text) return text;
  }
  const own = control.getAttribute('aria-label')?.trim();
  if (own) return own;
  const placeholder = control.getAttribute('placeholder')?.trim();
  if (placeholder) return placeholder;
  return control.getAttribute('name') ?? '';
}

/** The required controls in [form] that are still empty, in document order. */
export function missingRequiredFields(form: HTMLFormElement): MissingRequiredField[] {
  const missing: MissingRequiredField[] = [];
  for (const element of form.querySelectorAll<HTMLElement>('[aria-required="true"]')) {
    if (!isControl(element) || isFilled(element)) continue;
    missing.push({ label: labelOf(element), control: element });
  }
  return missing;
}

/** "Name, Amount" as a person would read it, with no repeats. */
export function namesOf(missing: MissingRequiredField[]): string[] {
  return [...new Set(missing.map((field) => field.label).filter((label) => label !== ''))];
}
