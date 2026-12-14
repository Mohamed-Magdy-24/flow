import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Wraps every route: reading direction follows the language, and every [Notice] from a cubit becomes a snack bar.
Widget flowAppBuilder(BuildContext context, Widget? child) => BlocBuilder<LocaleCubit, Strings>(
      builder: (context, strings) => Directionality(
        textDirection: strings.isAr ? TextDirection.rtl : TextDirection.ltr,
        child: BlocListener<NoticeCubit, Notice?>(
          listener: (context, notice) {
            if (notice != null) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(notice.failure?.sentence(strings) ?? notice.args.entries.fold(strings(notice.messageKey), (text, e) => text.replaceAll('{${e.key}}', e.value)))));
          },
          child: child!,
        ),
      ),
    );
