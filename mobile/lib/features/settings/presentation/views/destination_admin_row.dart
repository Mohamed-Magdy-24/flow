import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/destination_row_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/destination_admin_decision.dart';

/// One registry row as the approver decides it. The decision state
/// lives in [DestinationRowCubit], fresh per row identity and status
/// so a reload never shows a stale acknowledgement.
class DestinationAdminRow extends StatelessWidget {
  const DestinationAdminRow({
    super.key,
    required this.destination,
    required this.onDecided,
  });

  final OutboundDestinationDto destination;
  final Future<void> Function() onDecided;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      key: ValueKey(
        '${destination.id}:${destination.status.wire}'
        ':${destination.allowPrivate}',
      ),
      create: (context) => DestinationRowCubit(
        context.read<AdminRepository>(),
        context.read<NoticeCubit>(),
        destination: destination,
        onDecided: onDecided,
      ),
      child: DestinationAdminCard(destination: destination),
    );
  }
}

/// The row card: the address, its badges, and the decision controls.
class DestinationAdminCard extends StatelessWidget {
  const DestinationAdminCard({super.key, required this.destination});

  final OutboundDestinationDto destination;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final decided = destination.status == DestinationStatus.approved;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s2),
      child: FlowCard(
        padding: const EdgeInsets.all(Tk.s4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              destination.label,
              style: flowText(Tk.tSm, w: FontWeight.w500),
              textDirection: TextDirection.ltr,
            ),
            const SizedBox(height: Tk.s2),
            DestinationAdminMeta(t: t, destination: destination),
            BlocSelector<
              DestinationRowCubit,
              DestinationRowState,
              DestinationRowState
            >(
              selector: (state) => state,
              builder: (context, row) => Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (!decided) DestinationPrivateChecks(t: t, row: row),
                  DestinationDecisionButtons(
                    t: t,
                    destination: destination,
                    row: row,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The row's badges and the quiet lines under them: who asked, and
/// the note they left.
class DestinationAdminMeta extends StatelessWidget {
  const DestinationAdminMeta({
    super.key,
    required this.t,
    required this.destination,
  });

  final Strings t;
  final OutboundDestinationDto destination;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            FlowBadge(
              t(destination.status.labelKey),
              tone: destination.status.tone,
            ),
            FlowBadge(t(destination.purpose.labelKey)),
            if (destination.allowPrivate)
              FlowBadge(t('destinations.privateBadge'), tone: Tone.warning),
          ],
        ),
        if (destination.requestedByName != null)
          Text(
            t('destinations.requestedBy')
                .replaceAll('{name}', destination.requestedByName!),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
        if (destination.note != null)
          Text(
            destination.note!,
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
      ],
    );
  }
}
