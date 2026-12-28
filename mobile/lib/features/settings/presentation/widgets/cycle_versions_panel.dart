import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_versions_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';

/// Cycle version history, publish and rollback, for mobile parity with
/// the web board. The fetch and the failure flag live in
/// [CycleVersionsCubit], fresh per cycle identity; publishing or
/// rolling back reloads the board, so the stages below never keep
/// showing the definition that was replaced.
class CycleVersionsPanel extends StatelessWidget {
  const CycleVersionsPanel({
    super.key,
    required this.admin,
    required this.cycleId,
    required this.strings,
    required this.onChanged,
  });

  final AdminRepository admin;
  final String cycleId;
  final Strings strings;
  final Future<void> Function() onChanged;

  @override
  Widget build(BuildContext context) => BlocProvider(
    key: ValueKey(cycleId),
    create: (_) =>
        CycleVersionsCubit(admin, cycleId: cycleId, onChanged: onChanged),
    child: CycleVersionsList(strings: strings),
  );
}

/// The publish button, the failure row when a read or an action was
/// refused, and one row per saved version.
class CycleVersionsList extends StatelessWidget {
  const CycleVersionsList({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<CycleVersionsCubit, CycleVersionsState, CycleVersionsState>(
        selector: (state) => state,
        builder: (context, state) {
          final cubit = context.read<CycleVersionsCubit>();
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  FilledButton(
                    onPressed: cubit.publish,
                    child: Text(strings('canvas.publishDraft')),
                  ),
                ],
              ),
              if (state.failed)
                Row(
                  children: [
                    Expanded(child: Text(strings('failed'))),
                    TextButton(
                      onPressed: cubit.retry,
                      child: Text(strings('retry')),
                    ),
                  ],
                ),
              for (final version in state.versions)
                CycleVersionRow(
                  version: version,
                  rollbackLabel: strings('canvas.rollback'),
                  onRollback: () => cubit.rollback(version.version),
                ),
            ],
          );
        },
      );
}

/// One saved cycle version, with rollback while it is the published one.
class CycleVersionRow extends StatelessWidget {
  const CycleVersionRow({
    super.key,
    required this.version,
    required this.rollbackLabel,
    required this.onRollback,
  });

  final CycleVersionDto version;
  final String rollbackLabel;
  final VoidCallback onRollback;

  @override
  Widget build(BuildContext context) => ListTile(
    title: Text(version.label),
    trailing: version.isPublished
        ? TextButton(onPressed: onRollback, child: Text(rollbackLabel))
        : null,
  );
}
