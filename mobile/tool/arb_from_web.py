#!/usr/bin/env python3
"""Fills the mobile ARB files from the web catalogue, so both apps say the same words.

The web app's catalogue is the single source of truth (web/src/i18n/en.json and ar.json,
nested dotted keys). This script maps each dotted key to the camelCase ARB key the mobile
lookup uses (`actions.approveTitle` -> `actionsApproveTitle`) and adds the keys the mobile
file does not have yet, with the web's exact wording. Existing entries are never rewritten:
a value that differs is printed as a difference for a human to reconcile, so the phone can
never silently drift into a second translation.

Placeholders: the web writes `{{name}}`, the mobile Strings facade substitutes `{name}`.

Usage (from mobile/):  python3 tool/arb_from_web.py [--write]
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT.parent / "web" / "src" / "i18n"
L10N = ROOT / "lib" / "core" / "l10n"


def flatten(node, prefix=""):
    for key, value in node.items():
        if isinstance(value, dict):
            yield from flatten(value, f"{prefix}{key}.")
        else:
            yield f"{prefix}{key}", value


def camel(dotted):
    """actions.approveTitle -> actionsApproveTitle; detail.tabs.flow -> detailTabsFlow.

    A web key may carry a character Dart does not allow in a name - `qrReason.Awaiting-eta-uuid`
    does - and one such key stops gen-l10n generating the whole file, which is how 225 keys can be
    in the ARB and absent from the app. Every run of separators is a word break, and anything that
    is still not a letter or a digit is dropped.
    """
    out = ""
    for part in re.split(r"[._\-\s]+", dotted):
        piece = re.sub(r"[^A-Za-z0-9]", "", part)
        if not piece:
            continue
        if piece[0].isdigit():
            piece = "n" + piece
        out += piece[0].upper() + piece[1:] if out else piece[0].lower() + piece[1:]
    return out


PLACEHOLDER = re.compile(r"\{\{([^{}]+)\}\}")
ASCII_NAME = re.compile(r"[A-Za-z_]\w*")


def to_mobile(text):
    """The web's {{name}} becomes the mobile lookup's {name}.

    A name the phone cannot substitute - a dotted path like {{paper.amount}}, or an Arabic word
    used as an example for a person to read - is text, not a placeholder. The ARB compiler refuses
    an unescaped brace and does not accept ICU quoting here, so those read with guillemets, which
    say the same thing to a person and compile.
    """
    def one(m):
        name = m.group(1)
        return "{%s}" % name if ASCII_NAME.fullmatch(name) else "«%s»" % name
    return PLACEHOLDER.sub(one, str(text))


def load_web(lang):
    merged = {}
    def merge(dst, src):
        for k, v in src.items():
            if isinstance(v, dict) and isinstance(dst.get(k), dict): merge(dst[k], v)
            else: dst[k] = v
    for part in sorted((WEB / f"{lang}_parts").glob("part_*.json"), key=lambda p: int(p.stem.split("_")[1])):
        merge(merged, json.loads(part.read_text(encoding="utf-8")))
    return merged

def main():
    write = "--write" in sys.argv
    # The web is where the rules and the capabilities are corrected, so where the two already
    # disagree the web wins. --reconcile writes that decision; without it the script only reports.
    reconcile = "--reconcile" in sys.argv
    en_web = dict(flatten(load_web("en")))
    ar_web = dict(flatten(load_web("ar")))
    # Both locales must gain the same keys, so the files keep identical key sets (the app's own
    # rule, and what gen_strings_lookup checks). A key the web has in one language only is skipped
    # and reported: the phone never invents a translation the web does not have.
    files = {name: json.loads((L10N / name).read_text(encoding="utf-8")) for name in ("app_en.arb", "app_ar.arb")}
    added, differing, one_sided = [], [], []
    for dotted in sorted(set(en_web) & set(ar_web)):
        key = camel(dotted)
        texts = {"app_en.arb": to_mobile(en_web[dotted]), "app_ar.arb": to_mobile(ar_web[dotted])}
        for name, data in files.items():
            if key in data:
                if data[key] != texts[name]:
                    differing.append((name, key, dotted, data[key], texts[name]))
                    if reconcile:
                        data[key] = texts[name]
                continue
        if any(key in data for data in files.values()):
            continue
        for name, data in files.items():
            data[key] = texts[name]
        added.append(key)
    one_sided = sorted(set(en_web) ^ set(ar_web))
    if write:
        for name, data in files.items():
            (L10N / name).write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"added {len(added)} keys per locale; {len(differing)} values differ from the web; {len(one_sided)} keys exist in one language only")
    for name, key, dotted, mine, theirs in differing[:40]:
        print(f"  DIFF {name} {key} ({dotted})\n    mobile: {mine}\n    web   : {theirs}")


if __name__ == "__main__":
    main()
