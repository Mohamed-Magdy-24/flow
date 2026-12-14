#!/usr/bin/env python3
"""Fails when a string in the ARB did not reach the generated localizations.

`flutter gen-l10n` can refuse a whole file and still exit 0: it prints one line about l10n.yaml,
generates nothing, and the build stays green. That is how 227 strings from the web catalogue were
missing from the phone while every test passed - a test that asks for a string and gets the key back
still passes.

The existing drift check catches a hand edit to a generated file. This one catches the other half:
the generator declining to produce the file at all. It compares what the ARB declares with what
app_localizations.dart actually declares, and exits 1 on the difference.

Run from mobile/:  python3 tool/check_l10n_complete.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
L10N = ROOT / "lib" / "core" / "l10n"

# A key with placeholders becomes a method, one without becomes a getter. Both count as generated.
DECLARED = re.compile(r"^\s*String\s+(?:get\s+)?([A-Za-z][A-Za-z0-9]*)\s*[;(]", re.M)


def arb_keys(path: Path) -> set[str]:
    data = json.loads(path.read_text(encoding="utf-8"))
    return {k for k in data if not k.startswith("@")}


def generated_keys(path: Path) -> set[str]:
    return set(DECLARED.findall(path.read_text(encoding="utf-8")))


def main() -> int:
    generated = L10N / "app_localizations.dart"
    if not generated.exists():
        print(f"FAIL {generated} does not exist: gen-l10n produced nothing")
        return 1
    have = generated_keys(generated)
    failed = False
    for lang in ("en", "ar"):
        wanted = arb_keys(L10N / f"app_{lang}.arb")
        missing = sorted(wanted - have)
        print(f"{lang}: {len(wanted)} in the ARB, {len(wanted) - len(missing)} in the generated localizations")
        if missing:
            failed = True
            print(f"FAIL {len(missing)} ARB keys never reached the generated localizations, first 10:")
            for key in missing[:10]:
                print(f"  {key}")
    if failed:
        print("A gen-l10n refusal exits 0. Read the gen-l10n output above for the key it refused.")
        return 1
    print("PASS every ARB key is in the generated localizations")
    return 0


if __name__ == "__main__":
    sys.exit(main())
