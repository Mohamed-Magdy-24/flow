import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/destination_row_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';

/// The private-address acknowledgement an undecided row asks for
/// before it can be approved.
class DestinationPrivateChecks extends StatelessWidget {
  const DestinationPrivateChecks({
    super.key,
    required this.t,
    required this.row,
  });

  final Strings t;
  final DestinationRowState row;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<DestinationRowCubit>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DestinationCheck(
          label: t('destinations.allowPrivate'),
          value: row.allowPrivate,
          onChanged: row.busy ? null : cubit.setAllowPrivate,
        ),
        if (row.allowPrivate)
          DestinationCheck(
            label: t('destinations.allowPrivateAck'),
            value: row.acknowledged,
            onChanged: row.busy ? null : cubit.setAcknowledged,
          ),
      ],
    );
  }
}

/// Approve (while undecided) and reject/revoke for one registry row.
class DestinationDecisionButtons extends StatelessWidget {
  const DestinationDecisionButtons({
    super.key,
    required this.t,
    required this.destination,
    required this.row,
  });

  final Strings t;
  final OutboundDestinationDto destination;
  final DestinationRowState row;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<DestinationRowCubit>();
    final decided = destination.status == DestinationStatus.approved;
    return Wrap(
      spacing: Tk.s2,
      children: [
        if (!decided)
          FilledButton(
            onPressed: row.approveBlocked ? null : cubit.approve,
            child: Text(t('destinations.approve')),
          ),
        if (destination.status != DestinationStatus.revoked)
          OutlinedButton(
            onPressed: row.busy ? null : cubit.revoke,
            child: Text(
              t(
                destination.status == DestinationStatus.pending
                    ? 'destinations.reject'
                    : 'destinations.revoke',
              ),
            ),
          ),
      ],
    );
  }
}

/// A labelled checkbox row that sits inside a card without a ListTile's
/// Material-ancestor assertion.
class DestinationCheck extends StatelessWidget {
  const DestinationCheck({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  final String label;
  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Checkbox(
        value: value,
        onChanged: onChanged == null
            ? null
            : (next) => onChanged!(next ?? false),
      ),
      Expanded(
        child: Text(label, style: flowText(Tk.tSm, color: Palette.muted)),
      ),
    ],
  );
}
