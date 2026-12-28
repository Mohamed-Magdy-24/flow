import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/micro_interactions.dart';
import 'package:flow_mobile/core/theme/theme_cubit.dart';
import 'package:flow_mobile/core/theme/flow_palette.dart';

/// Wraps every route: reading direction follows the language, and every
/// [Notice] from a cubit becomes a snack bar.
class FlowAppFrame extends StatelessWidget {
  const FlowAppFrame({super.key, required this.child});

  final Widget? child;

  @override
  Widget build(
    BuildContext context,
  ) => BlocSelector<LocaleCubit, Strings, String>(
    selector: (strings) => strings.code,
    builder: (context, code) {
      final strings = Strings(code);
      return MediaQuery(
        // Honour the system text size, bounded: below 0.85 the label
        // steps stop reading, above 1.3 the drawn plates (a stamp, a
        // count, a table row) break apart instead of growing.
        data: MediaQuery.of(context).copyWith(
          textScaler: MediaQuery.textScalerOf(context)
              .clamp(minScaleFactor: 0.85, maxScaleFactor: 1.3),
        ),
        child: Directionality(
          textDirection: strings.isAr ? TextDirection.rtl : TextDirection.ltr,
          child:
              BlocSelector<ThemeCubit, FlowPalette, ({String name, Color bg})>(
                selector: (palette) => (name: palette.name, bg: palette.bg),
                builder: (context, palette) => ThemeMorphVeil(
                  paletteKey: palette.name,
                  veilColor: palette.bg,
                  child: BlocListener<NoticeCubit, Notice?>(
                    listener: (context, notice) {
                      if (notice != null) {
                        ScaffoldMessenger.of(context).showSnackBar(
                          SnackBar(content: Text(notice.sentence(strings))),
                        );
                      }
                    },
                    child: child!,
                  ),
                ),
              ),
        ),
      );
    },
  );
}

/// The [MaterialApp] builder that installs [FlowAppFrame].
Widget flowAppBuilder(BuildContext context, Widget? child) =>
    FlowAppFrame(child: child);
