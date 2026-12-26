#!/usr/bin/env python3
"""Sort generated Global*Localizations.delegate entries.

Flutter 3.50.1 gen-l10n emits them in a nondeterministic order, flipping
the CI drift check between runs. Order is semantically irrelevant.
"""
import pathlib
import re

path = pathlib.Path(__file__).resolve().parent.parent / "lib/core/l10n/app_localizations.dart"
lines = path.read_text().splitlines(keepends=True)
delegate = re.compile(r"^\s*Global(Material|Cupertino|Widgets)Localizations\.delegate,\s*$")
i = 0
while i < len(lines):
    if delegate.match(lines[i]):
        j = i
        while j < len(lines) and delegate.match(lines[j]):
            j += 1
        lines[i:j] = ["        " + line.strip() + "\n" for line in sorted(lines[i:j], key=str.strip)]
        i = j
    else:
        i += 1
text = "".join(lines)
text = re.sub(
    r"Global(?:Material|Cupertino|Widgets)Localizations\.delegate, "
    r"Global(?:Material|Cupertino|Widgets)Localizations\.delegate,\n"
    r"  /// and Global(?:Material|Cupertino|Widgets)Localizations\.delegate\.",
    "GlobalCupertinoLocalizations.delegate, GlobalMaterialLocalizations.delegate,\n"
    "  /// and GlobalWidgetsLocalizations.delegate.",
    text,
    count=1,
)
path.write_text(text)
