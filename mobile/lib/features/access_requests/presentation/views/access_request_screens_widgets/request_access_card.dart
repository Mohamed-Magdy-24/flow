import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/request_access_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_request_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/ask_access_sheet.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens_widgets/request_access_history.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_inbox_view_dto.dart';

/// The account-screen card: send a request, watch the pending one,
/// withdraw it, read the answer.
class RequestAccessCard extends StatelessWidget {
  const RequestAccessCard({super.key, required this.me});
  final PayloadDto me;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => RequestAccessCubit(
      context.read<AccessRequestRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: _RequestAccessView(me: me),
  );
}

class _RequestAccessView extends StatefulWidget {
  const _RequestAccessView({required this.me});
  final PayloadDto me;

  @override
  State<_RequestAccessView> createState() => __RequestAccessViewState();
}

class __RequestAccessViewState extends State<_RequestAccessView> {
  bool _asking = false;
  bool _cancelling = false;

  Strings get t => context.read<LocaleCubit>().state;

  Future<void> _ask(AccessOptions opts) async {
    if (_asking) return;
    _asking = true;
    final cubit = context.read<RequestAccessCubit>();
    try {
      final sent = await showModalBottomSheet<bool>(
        context: context,
        isScrollControlled: true,
        // Not swipe-dismissible: dismissing mid-send would lose the result.
        isDismissible: false,
        enableDrag: false,
        backgroundColor: Palette.surface,
        builder: (_) => AskAccessSheet(opts: opts, me: widget.me),
      );
      if (sent == true) cubit.sent();
    } finally {
      _asking = false;
    }
  }

  Future<void> _cancel(AccessRequestRowDto pending) async {
    if (_cancelling) return;
    final cubit = context.read<RequestAccessCubit>();
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => CancelRequestDialog(strings: t, reason: pending.reason),
    );
    if (ok != true || _cancelling) return;
    if (mounted) setState(() => _cancelling = true);
    try {
      await cubit.cancel(pending.id);
    } finally {
      if (mounted) setState(() => _cancelling = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocSelector<
      RequestAccessCubit,
      ResourceState<MyRequests>,
      MyRequestsViewDto
    >(
      selector: (state) => MyRequestsViewDto.fromState(state, strings: strings),
      builder: (context, dto) => RequestAccessBody(
        strings: strings,
        dto: dto,
        cancelling: _cancelling,
        onRetry: context.read<RequestAccessCubit>().reload,
        onAsk: _ask,
        onCancel: _cancel,
      ),
    );
  }
}

/// The card itself: title, then failure, loading, the pending request or
/// the ask button, then the answered ones.
class RequestAccessBody extends StatelessWidget {
  const RequestAccessBody({
    super.key,
    required this.strings,
    required this.dto,
    required this.cancelling,
    required this.onRetry,
    required this.onAsk,
    required this.onCancel,
  });

  final Strings strings;
  final MyRequestsViewDto dto;
  final bool cancelling;
  final VoidCallback onRetry;
  final void Function(AccessOptions opts) onAsk;
  final void Function(AccessRequestRowDto pending) onCancel;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('req.requestTitle'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        const SizedBox(height: Tk.s3),
        switch (dto.phase) {
          AccessCardPhase.failed => RequestAccessFailure(
            strings: strings,
            message: dto.failureMessage!,
            onRetry: onRetry,
          ),
          AccessCardPhase.loading => const FlowLoadingView(size: 32),
          AccessCardPhase.ready when dto.pending != null => MyPendingRequest(
            strings: strings,
            pending: dto.pending!,
            cancelling: cancelling,
            onCancel: onCancel,
          ),
          AccessCardPhase.ready => Align(
            alignment: AlignmentDirectional.centerStart,
            child: OutlinedButton(
              onPressed: dto.options == null ? null : () => onAsk(dto.options!),
              child: Text(strings('req.request')),
            ),
          ),
        },
        if (dto.history.isNotEmpty)
          MyRequestHistory(strings: strings, history: dto.history),
      ],
    ),
  );
}

/// The load failure with its retry.
class RequestAccessFailure extends StatelessWidget {
  const RequestAccessFailure({
    super.key,
    required this.strings,
    required this.message,
    required this.onRetry,
  });

  final Strings strings;
  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        message,
        style: flowText(Tk.tSm, color: Palette.warning, height: 1.5),
      ),
      const SizedBox(height: Tk.s2),
      OutlinedButton(onPressed: onRetry, child: Text(strings('retry'))),
    ],
  );
}
