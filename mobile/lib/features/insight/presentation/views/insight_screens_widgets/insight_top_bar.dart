import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The back bar both insight screens wear.
class InsightTopBar extends StatelessWidget implements PreferredSizeWidget {
  const InsightTopBar({super.key});

  @override
  Size get preferredSize => const Size.fromHeight(60);

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return FlowTopBar(
      leading: RoundIconButton(
        icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
        tooltip: t('back'),
        onPressed: () => FlowPop.safePop<Object?>(context),
      ),
    );
  }
}

/// Title, subtitle and the read-only line at the head of an insight screen.
class InsightScreenHead extends StatelessWidget {
  const InsightScreenHead({
    super.key,
    required this.titleKey,
    required this.subtitleKey,
    required this.readOnlyKey,
  });

  final String titleKey;
  final String subtitleKey;
  final String readOnlyKey;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t(titleKey),
          style: flowText(
            Tk.tDisplay,
            w: FontWeight.w600,
            height: 1.15,
            letter: -0.68,
          ),
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t(subtitleKey),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t(readOnlyKey),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s4),
      ],
    );
  }
}

/// A failure or empty sentence on its own card.
class InsightMessageCard extends StatelessWidget {
  const InsightMessageCard({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Text(message, style: flowText(Tk.tSm, color: Palette.muted)),
  );
}
