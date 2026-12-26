// Design tokens mirrored from the web app (web/src/design-system/tokens/*.css) so both clients look
// and move the same. Sizes, spacing, radii and motion are compile-time constants; colour is not,
// because an account can wear three appearances and three accents. A widget asks `Palette.bg`, never a
// colour, and the active palette decides what that is worth.
import 'package:material_ui/material_ui.dart';

/// One appearance: the palette an account picked. Values are the web tokens' own numbers.

part 'tokens_parts/palette.dart';
part 'tokens_parts/accent.dart';
part 'tokens_parts/bases.dart';
part 'tokens_parts/paletteFor.dart';
part 'tokens_parts/palette_class.dart';
part 'tokens_parts/tk.dart';
