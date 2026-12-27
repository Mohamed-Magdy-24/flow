/**
 * Filling {{path}} placeholders inside a JSON document without letting a value become JSON.
 *
 * The template is parsed first and placeholders are substituted into the parsed structure, so a
 * value carrying quotes, braces or backslashes stays one string value: it can never break out of
 * its field and add fields of its own to the body that leaves the installation. A placeholder
 * written without quotes (`"step": {{trigger.step}}`) keeps the value's own type (number, boolean,
 * object); a quoted one (`"step": "{{trigger.step}}"`) stays text, as it always has.
 */

/** Path segments that must never be read through a template: they reach the prototype chain, not data. */
const BLOCKED_SEGMENTS = new Set(['__proto__', 'constructor', 'prototype']);

export function isBlockedPathSegment(segment: string): boolean {
  return BLOCKED_SEGMENTS.has(segment);
}

/**
 * Reads one `a.b.c` reference out of plain data, or undefined when the path does not exist.
 * Only own properties are read, so inherited members (`toString`, `__proto__`, …) are not values
 * a template or a condition can observe.
 */
export function resolveOwnPath(root: unknown, path: string): unknown {
  let current: unknown = root;
  for (const part of path.split('.')) {
    if (isBlockedPathSegment(part)) return undefined;
    if (current === null || typeof current !== 'object') return undefined;
    if (!Object.hasOwn(current, part)) return undefined;
    current = (current as {[key: string]: unknown})[part];
  }
  return current;
}

const PLACEHOLDER = /\{\{\s*([\w.]+)\s*\}\}/g;
const EXACT_PLACEHOLDER = /^\{\{\s*([\w.]+)\s*\}\}$/;
/** Marks a placeholder that stood unquoted in the template, so its value keeps its type. */
const UNQUOTED_MARK = '\u0000flow-template:';
const DROP = Symbol('drop');

const text = (value: unknown): string => (value === null || value === undefined ? '' : String(value));

/** Quotes placeholders that stand outside a JSON string, so the template parses before any value is read. */
function quoteUnquotedPlaceholders(template: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < template.length; i += 1) {
    const ch = template[i]!;
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '{' && template[i + 1] === '{') {
      const match = /^\{\{\s*([\w.]+)\s*\}\}/.exec(template.slice(i));
      if (match) {
        out += JSON.stringify(`${UNQUOTED_MARK}${match[1]}`);
        i += match[0].length - 1;
        continue;
      }
    }
    out += ch;
  }
  return out;
}

export interface JsonTemplateOptions {
  /**
   * A key whose whole value is one placeholder the values do not hold is removed instead of sent
   * empty, so a field hidden from the acting account is absent from what leaves, not blanked.
   */
  dropMissingExact: boolean;
}

/**
 * Renders a JSON template against `resolve`. A template that is not JSON at all keeps the old
 * behaviour: the placeholders are filled as text and the result travels as one `raw` string,
 * never as structure a value could have shaped.
 */
export function renderJsonTemplate(
  template: string,
  resolve: (path: string) => unknown,
  options: JsonTemplateOptions,
): {[key: string]: unknown} {
  const fillText = (value: string): string => value.replace(PLACEHOLDER, (_m, path: string) => text(resolve(path)));

  const exact = (path: string, typed: boolean): unknown => {
    const value = resolve(path);
    if (value === null || value === undefined) return options.dropMissingExact ? DROP : '';
    return typed ? value : text(value);
  };

  const walk = (value: unknown): unknown => {
    if (typeof value === 'string') {
      if (value.startsWith(UNQUOTED_MARK)) {
        const path = value.slice(UNQUOTED_MARK.length);
        if (/^[\w.]+$/.test(path)) return exact(path, true);
      }
      const whole = EXACT_PLACEHOLDER.exec(value);
      if (whole) return exact(whole[1]!, false);
      return fillText(value);
    }
    if (Array.isArray(value)) return value.map((item) => {
      const walked = walk(item);
      return walked === DROP ? null : walked;
    });
    if (value !== null && typeof value === 'object') {
      // fromEntries defines each key as data, so a "__proto__" key in the template stays a field
      // of the body instead of becoming the body's prototype.
      return Object.fromEntries(
        Object.entries(value as {[key: string]: unknown}).flatMap(([key, item]) => {
          const walked = walk(item);
          return walked === DROP ? [] : [[fillText(key), walked] as const];
        }),
      );
    }
    return value;
  };

  try {
    const parsed = JSON.parse(quoteUnquotedPlaceholders(template)) as unknown;
    const walked = walk(parsed);
    if (typeof walked !== 'object' || walked === null || Array.isArray(walked)) {
      return { value: walked === DROP ? null : walked };
    }
    return walked as {[key: string]: unknown};
  } catch {
    return { raw: fillText(template) };
  }
}
