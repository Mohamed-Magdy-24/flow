import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/bulk_approve_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';

/// Bulk approve (#56) on the phone: the papers ticked in the approvals
/// list, approved in one call once the person confirms. The state
/// lives in [BulkApproveCubit]; the list reloads either way.
class BulkApproveBar extends StatelessWidget {
  const BulkApproveBar({
    super.key,
    required this.strings,
    required this.selected,
    required this.onDone,
  });

  final Strings strings;
  final List<BulkApproveSelectionDto> selected;
  final VoidCallback onDone;

  @override
  Widget build(BuildContext context) {
    if (selected.isEmpty) return const SizedBox.shrink();
    return BlocProvider(
      create: (_) =>
          BulkApproveCubit(getIt<ShellRepository>(), getIt<NoticeCubit>()),
      child: BulkApproveCard(
        strings: strings,
        selected: selected,
        onDone: onDone,
      ),
    );
  }
}

/// The bar itself: how many papers are ticked, and the approve button
/// that asks first.
class BulkApproveCard extends StatelessWidget {
  const BulkApproveCard({
    super.key,
    required this.strings,
    required this.selected,
    required this.onDone,
  });

  final Strings strings;
  final List<BulkApproveSelectionDto> selected;
  final VoidCallback onDone;

  Future<void> _confirm(BuildContext context) async {
    final cubit = context.read<BulkApproveCubit>();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(strings('g.bulkApprove')),
        content: Text(
          strings('extrasBulkConfirm')
              .replaceAll('{count}', '${selected.length}'),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(strings('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(strings('g.bulkApprove')),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    await cubit.approve(selected);
    onDone();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        child: Row(
          children: [
            Expanded(
              child: Text(
                strings('extrasBulkSelected')
                    .replaceAll('{count}', '${selected.length}'),
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
            ),
            BlocSelector<BulkApproveCubit, BulkApproveState, bool>(
              selector: (state) => state.busy,
              builder: (context, busy) => FilledButton.icon(
                onPressed: busy ? null : () => _confirm(context),
                icon: const Icon(Icons.done_all, size: 16),
                label: Text(strings('g.bulkApprove')),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
