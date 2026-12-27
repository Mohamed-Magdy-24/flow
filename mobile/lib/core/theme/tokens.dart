// Design tokens mirrored from the web app (web/src/design-system/tokens/*.css) so both clients look
// and move the same. Sizes, spacing, radii and motion are compile-time constants; colour is not,
// because an account can wear three appearances and three accents. A widget asks `Palette.bg`, never a
// colour, and the active palette decides what that is worth.
library;

export 'design_tokens.dart';
export 'flow_accent.dart';
export 'flow_appearance.dart';
export 'flow_palette.dart';
export 'palette_bases.dart';
export 'palette_roles.dart';
