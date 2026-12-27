import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/portal/presentation/dtos/portal_view_dto.dart';

/// One portal paper: tap opens its PDF, the buttons control it through the
/// owner's own sign-in.
class PortalPaperCard extends StatelessWidget {
  const PortalPaperCard({
    super.key,
    required this.paper,
    required this.onOpen,
    required this.onAct,
  });

  final PortalPaperDto paper;
  final VoidCallback onOpen;
  final ValueChanged<PortalAction> onAct;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        onTap: onOpen,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    paper.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: flowText(Tk.tMd, w: FontWeight.w600),
                  ),
                ),
                FlowBadge(paper.typeLabel, tone: Tone.neutral),
              ],
            ),
            const SizedBox(height: Tk.s1),
            Text(
              paper.metaLine,
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              paper.amountLine,
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s2),
            Text(
              t('portal.controlHint'),
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
            const SizedBox(height: Tk.s2),
            Wrap(
              spacing: Tk.s2,
              children: [
                FilledButton(
                  onPressed: () => onAct(PortalAction.accept),
                  child: Text(t(PortalAction.accept.labelKey)),
                ),
                OutlinedButton(
                  onPressed: () => onAct(PortalAction.reject),
                  child: Text(t(PortalAction.reject.labelKey)),
                ),
                OutlinedButton(
                  onPressed: () => onAct(PortalAction.cancel),
                  child: Text(t(PortalAction.cancel.labelKey)),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
