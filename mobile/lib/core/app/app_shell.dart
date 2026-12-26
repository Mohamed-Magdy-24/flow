import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Wraps every route: reading direction follows the language, and every [Notice] from a cubit becomes a snack bar.
Widget flowAppBuilder(BuildContext context, Widget? child) =>
    BlocSelector<LocaleCubit, Strings, Strings>(selector: (state) => state, builder: (context, strings) => MediaQuery(
        // Honour the system text size, bounded: below 0.85 the label steps stop reading, above
        // 1.3 the drawn plates (a stamp, a count, a table row) break apart instead of growing.
        data: MediaQuery.of(context).copyWith(
          textScaler: MediaQuery.textScalerOf(context)
              .clamp(minScaleFactor: 0.85, maxScaleFactor: 1.3),
        ),
        child: Directionality(
          textDirection: strings.isAr ? TextDirection.rtl : TextDirection.ltr,
          child: BlocListener<NoticeCubit, Notice?>(
            listener: (context, notice) {
              if (notice != null) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(
                    content: Text(
                      notice.failure?.sentence(strings) ??
                          notice.args.entries.fold(
                            strings(notice.messageKey),
                            (text, e) => text.replaceAll('{${e.key}}', e.value),
                          ),
                    ),
                  ),
                );
              }
            },
            child: child!,
          ),
        ),
      ),
    );
