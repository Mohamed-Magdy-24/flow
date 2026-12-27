import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Back and the language pill, as on every document page.
class DocumentTopBar extends StatelessWidget implements PreferredSizeWidget {
  const DocumentTopBar({super.key, required this.t});

  final Strings t;

  @override
  Size get preferredSize => const Size.fromHeight(60);

  @override
  Widget build(BuildContext context) => FlowTopBar(
    leading: RoundIconButton(
      icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
      tooltip: t('back'),
      onPressed: () => Navigator.of(context).maybePop(),
    ),
    actions: [
      LangPill(
        label: t('language'),
        onPressed: context.read<LocaleCubit>().toggle,
      ),
    ],
  );
}
