#!/usr/bin/env python3
"""Sort the generated localizationsDelegates entries.

Flutter 3.50.1's gen-l10n emits the Global*Localizations.delegate entries
in a nondeterministic order, so the CI drift check flips between runs even
though nothing changed. Sorting them (order is semantically irrelevant)
makes the generated file stable across runs.
"""
import pathlib
import re

path = pathlib.Path(__file__).resolve().parent.parent / "lib/core/l10n/app_localizations.dart"
text = path.read_text()
pattern = re.compile(
    r"(?P<indent>[ ]*)Global(?:Material|Cupertino|Widgets)Localizations\.delegate,\n"
    r"(?:[ ]*Global(?:Material|Cupertino|Widgets)Localizations\.delegate,\n)+"
)

def sort_block(match):
    lines = sorted(match.group(0).splitlines())
    return "\n".join(lines) + "\n"

text = pattern.sub(sort_block, text, count=1)
# Keep the doc comment in the same sorted order.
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
