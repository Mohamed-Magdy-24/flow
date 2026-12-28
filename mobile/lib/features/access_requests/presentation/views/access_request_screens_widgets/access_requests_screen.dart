import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request_grant.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/access_requests_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_request_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/edit_grant_sheet.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/approval_inbox_body.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/access_decision_dialogs.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_inbox_view_dto.dart';

/// The approver inbox: pending requests with the requester's profile,
/// then the answered ones.
class AccessRequestsScreen extends StatelessWidget {
  const AccessRequestsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AccessRequestsCubit(
      context.read<AccessRequestRepository>(),
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const AccessRequestsView(),
  );
}

class AccessRequestsView extends StatelessWidget {
  const AccessRequestsView({super.key});

  Future<void> _approve(BuildContext context, AccessRequestRowDto row) async {
    final cubit = context.read<AccessRequestsCubit>();
    if (cubit.isDeciding(row.id)) return;
    final strings = context.read<LocaleCubit>().state;
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => ApproveRequestDialog(strings: strings, row: row),
    );
    if (ok == true) {
      await cubit.decide(
        row.id,
        'approve',
        const AccessDecision(),
        'settings.saved',
      );
    }
  }

  Future<void> _edit(
    BuildContext context,
    AccessRequestRowDto row,
    AccessOptions opts,
    bool canRoles,
  ) async {
    final cubit = context.read<AccessRequestsCubit>();
    if (cubit.isDeciding(row.id)) return;
    final grant = await showModalBottomSheet<AccessDecision>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) =>
          EditGrantSheet(request: row.request, opts: opts, canRoles: canRoles),
    );
    if (grant != null) {
      await cubit.decide(row.id, 'approve', grant, 'settings.saved');
    }
  }

  Future<void> _reject(BuildContext context, AccessRequestRowDto row) async {
    final cubit = context.read<AccessRequestsCubit>();
    if (cubit.isDeciding(row.id)) return;
    final strings = context.read<LocaleCubit>().state;
    final note = await showDialog<String>(
      context: context,
      builder: (_) => RejectRequestDialog(strings: strings),
    );
    if (note != null) {
      await cubit.decide(
        row.id,
        'reject',
        AccessDecision(note: note.isEmpty ? null : note),
        'settings.saved',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final cubit = context.read<AccessRequestsCubit>();
    return Scaffold(
      appBar: ApprovalInboxTopBar(strings: strings),
      body:
          BlocSelector<
            AccessRequestsCubit,
            ResourceState<ApprovalInbox>,
            ApprovalInboxViewDto
          >(
            selector: (state) =>
                ApprovalInboxViewDto.fromState(state, strings: strings),
            builder: (context, dto) => ValueListenableBuilder<Set<String>>(
              valueListenable: cubit.decidingIds,
              builder: (context, busyIds, _) => ApprovalInboxBody(
                strings: strings,
                dto: dto,
                busyIds: busyIds,
                onRetry: cubit.reload,
                onApprove: (row) => _approve(context, row),
                onEdit: (row) =>
                    _edit(context, row, dto.options!, dto.canGrantRoles),
                onReject: (row) => _reject(context, row),
              ),
            ),
          ),
    );
  }
}

/// Back arrow only; the title lives in the list.
class ApprovalInboxTopBar extends StatelessWidget
    implements PreferredSizeWidget {
  const ApprovalInboxTopBar({super.key, required this.strings});

  final Strings strings;

  @override
  Size get preferredSize => const Size.fromHeight(60);

  @override
  Widget build(BuildContext context) => FlowTopBar(
    leading: RoundIconButton(
      icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
      tooltip: strings('back'),
      onPressed: () => FlowPop.safePop<Object?>(context),
    ),
  );
}
