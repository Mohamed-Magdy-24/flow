import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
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

class AccessRequestsView extends StatefulWidget {
  const AccessRequestsView({super.key});

  @override
  State<AccessRequestsView> createState() => _AccessRequestsViewState();
}

class _AccessRequestsViewState extends State<AccessRequestsView> {
  /// Requests with an answer already in flight; their buttons stay
  /// disabled until it lands, so one request cannot be answered twice.
  final Set<String> _busyIds = {};

  Strings get t => context.read<LocaleCubit>().state;

  Future<bool> _runDecision(
    AccessRequestsCubit cubit,
    AccessRequestRowDto row,
    String action,
    PayloadDto body,
  ) async {
    if (!_busyIds.add(row.id)) return false;
    if (mounted) setState(() {});
    try {
      return await cubit.decide(row.id, action, body, 'settings.saved');
    } finally {
      _busyIds.remove(row.id);
      if (mounted) setState(() {});
    }
  }

  Future<void> _approve(AccessRequestRowDto row) async {
    if (_busyIds.contains(row.id)) return;
    final cubit = context.read<AccessRequestsCubit>();
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => ApproveRequestDialog(strings: t, row: row),
    );
    if (ok == true) {
      await _runDecision(cubit, row, 'approve', const PayloadDto.empty());
    }
  }

  Future<void> _edit(
    AccessRequestRowDto row,
    AccessOptions opts,
    bool canRoles,
  ) async {
    if (_busyIds.contains(row.id)) return;
    final cubit = context.read<AccessRequestsCubit>();
    final grant = await showModalBottomSheet<PayloadDto>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) =>
          EditGrantSheet(request: row.request, opts: opts, canRoles: canRoles),
    );
    if (grant != null) await _runDecision(cubit, row, 'approve', grant);
  }

  Future<void> _reject(AccessRequestRowDto row) async {
    if (_busyIds.contains(row.id)) return;
    final cubit = context.read<AccessRequestsCubit>();
    final note = await showDialog<String>(
      context: context,
      builder: (_) => RejectRequestDialog(strings: t),
    );
    if (note != null) {
      await _runDecision(
        cubit,
        row,
        'reject',
        note.isEmpty ? const PayloadDto.empty() : PayloadDto({'note': note}),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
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
            builder: (context, dto) => ApprovalInboxBody(
              strings: strings,
              dto: dto,
              busyIds: _busyIds,
              onRetry: context.read<AccessRequestsCubit>().reload,
              onApprove: _approve,
              onEdit: (row) => _edit(row, dto.options!, dto.canGrantRoles),
              onReject: _reject,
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
      onPressed: () => context.safePop<Object?>(),
    ),
  );
}
