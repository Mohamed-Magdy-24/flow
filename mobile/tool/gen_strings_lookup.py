#!/usr/bin/env python3
"""Regenerates lib/core/l10n/strings_lookup.g.dart.

Pipeline: app_en.arb / app_ar.arb --(flutter gen-l10n)--> app_localizations*.dart
          app_localizations.dart (abstract API) + ARB files --(this script)--> strings_lookup.g.dart

The lookup maps each camelCase ARB key to the generated AppLocalizations
getter, or to the generated method called with the literal placeholder token
(e.g. gConfirmSuspend('{name}')) so callers keep receiving the raw template
and can substitute values with replaceAll exactly as before.

Run from the mobile/ directory after `flutter gen-l10n`.
"""
import json
import re
import sys
from pathlib import Path

L10N = Path(__file__).resolve().parent.parent / "lib" / "core" / "l10n"


def load_arb(name):
    data = json.loads((L10N / name).read_text(encoding="utf-8"))
    return [k for k in data if not k.startswith("@")]


def parse_api():
    """Returns {member: [param, ...]} for getters ([]) and methods."""
    text = (L10N / "app_localizations.dart").read_text(encoding="utf-8")
    api = {}
    for m in re.finditer(r"String get (\w+);", text):
        api[m.group(1)] = []
    for m in re.finditer(r"String (\w+)\(([^)]*)\);", text):
        params = [p.strip().split()[-1] for p in m.group(2).split(",") if p.strip()]
        api[m.group(1)] = params
    return api


def arb_key(key):
    """Mirror of Strings._arbKey in lib/core/l10n/strings.dart.

    Callers pass original keys (`imapError_sender_unknown`); the facade
    camelCases them (`imapErrorSenderUnknown`) before the lookup. An ARB
    key that is not already that camelCase form can therefore never be
    reached: the lookup would hold `imapError_auth` while every caller
    asks for `imapErrorAuth`, and the screen draws the raw key. That is
    exactly how the mailbox problem line shipped, so generation refuses
    such keys instead of emitting an unreachable lookup entry.
    """
    if re.fullmatch(r"[A-Z][A-Z0-9_]*", key):
        return "status" + "".join(
            s[:1].upper() + s[1:].lower() for s in key.split("_")
        )
    out = ""
    for i, part in enumerate(re.split(r"[._]", key)):
        if part and part == part.upper() and part != part.lower():
            part = part.lower()
        if not part:
            continue
        out += (part[0].lower() + part[1:]) if i == 0 else (part[0].upper() + part[1:])
    return out


def dart_str(s):
    return "'" + s.replace("\\", "\\\\").replace("'", "\\'").replace("$", "\\$") + "'"


def original_key_sets():
    """Original (pre-ARB) keys per locale, via the committed camel->original map."""
    keymap = json.loads(
        (Path(__file__).resolve().parent / "arb_key_map.json").read_text(encoding="utf-8")
    )
    sets = {}
    for name in ("app_en.arb", "app_ar.arb"):
        # A key added straight from the web catalogue (tool/arb_from_web.py) has no
        # pre-ARB spelling: its camelCase ARB name is the key callers already use.
        sets[name] = sorted(keymap.get(k, k) for k in load_arb(name))
    return sets["app_en.arb"], sets["app_ar.arb"]


def main():
    api = parse_api()
    en_keys = load_arb("app_en.arb")
    ar_keys = load_arb("app_ar.arb")
    missing = [k for k in en_keys if k not in api]
    if missing:
        sys.exit(f"ARB keys missing from generated API: {missing}")
    if set(en_keys) != set(ar_keys):
        sys.exit("EN/AR ARB key sets differ")
    unreachable = [k for k in en_keys if arb_key(k) != k]
    if unreachable:
        renamed = ", ".join(f"{k} -> {arb_key(k)}" for k in unreachable)
        sys.exit(f"ARB keys Strings.call can never reach, rename to camelCase: {renamed}")

    lines = [
        "// GENERATED CODE - DO NOT EDIT BY HAND.",
        "// Source of truth: app_en.arb / app_ar.arb (via flutter gen-l10n).",
        "// Regenerate with: flutter gen-l10n && python3 tool/gen_strings_lookup.py",
        "",
        "import 'app_localizations.dart';",
        "",
        "/// Looks up [arbKey] (camelCase ARB key) on [l]. Placeholder methods are",
        "/// called with their literal tokens ('{name}') so the raw template is",
        "/// returned and callers substitute values themselves, as they always have.",
        "String? appStringLookup(AppLocalizations l, String arbKey) => switch (arbKey) {",
    ]
    for key in en_keys:
        params = api[key]
        if params:
            args = ", ".join(dart_str("{" + p + "}") for p in params)
            lines.append(f"      {dart_str(key)} => l.{key}({args}),")
        else:
            lines.append(f"      {dart_str(key)} => l.{key},")
    lines += ["      _ => null,", "    };", ""]
    en_original, ar_original = original_key_sets()
    for var, keys in (("appEnOriginalKeys", en_original), ("appArOriginalKeys", ar_original)):
        lines.append(f"/// The original string keys (pre-ARB spelling) for this locale.")
        lines.append(f"const Set<String> {var} = {{")
        lines += [f"  {dart_str(k)}," for k in keys]
        lines += ["};", ""]
    out = "\n".join(lines)
    (L10N / "strings_lookup.g.dart").write_text(out, encoding="utf-8")
    print(f"wrote strings_lookup.g.dart with {len(en_keys)} entries")


if __name__ == "__main__":
    main()
