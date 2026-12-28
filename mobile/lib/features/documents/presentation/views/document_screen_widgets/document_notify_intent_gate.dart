import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_notify_intent_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_notify_intent.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_page_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_signer_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_approve_dialog.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_return_dialog.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

/// Landing from a notification Approve/Return button (#36): when the
/// paper read settles, the intent is consumed exactly once — the
/// same confirm dialog the page's own approve/return button opens
/// while the paper still offers this person that action, or a
/// stale-intent notice when it no longer does. It never decides by
/// itself: signature, version and authority checks are the dialog's
/// and the server's, unchanged.
class DocumentNotifyIntentGate extends StatelessWidget {
  const DocumentNotifyIntentGate({
    super.key,
    required this.intent,
    required this.child,
  });

  final DocumentNotifyIntent? intent;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    if (intent == null) return child;
    return BlocListener<DocumentCubit, ResourceState<DocumentDetail>>(
      listenWhen: (previous, current) =>
          current is! ResourceLoading<DocumentDetail>,
      listener: (context, state) => _landAfterFrame(context),
      child: child,
    );
  }
}

/// After this frame, like the web landing effect: opening a dialog
/// inside the listener's own frame corrupts layout, and re-reading
/// the paper then keeps the offer (and version) the freshest read.
/// A read that went back to loading leaves the intent pending for
/// the next settled state.
void _landAfterFrame(BuildContext context) {
  WidgetsBinding.instance.addPostFrameCallback((_) {
    if (!context.mounted) return;
    final paper = context.read<DocumentCubit>().state;
    final outcome = context.read<DocumentNotifyIntentCubit>().consume(paper);
    if (outcome == null) return;
    _openOutcome(context, outcome, paper);
  });
}

void _openOutcome(
  BuildContext context,
  DocumentNotifyOutcome outcome,
  ResourceState<DocumentDetail> paper,
) {
  final t = context.read<LocaleCubit>().state;
  final detail = switch (paper) {
    ResourceLoaded<DocumentDetail>(:final data) => data,
    _ => null,
  };
  switch (outcome) {
    case DocumentNotifyOutcome.stale:
      context.read<NoticeCubit>().show('actionsNotifyActionStale');
    case DocumentNotifyOutcome.approve:
      showDocumentApproveDialog(
        context,
        header: DocumentPageDto.fromDetail(detail!, t).header,
        t: t,
        loadSigner: () async => DocumentSignerDto.fromMe(
          await context.read<ProfileRepository>().me(),
        ),
      );
    case DocumentNotifyOutcome.returnPaper:
      showDocumentReturnDialog(
        context,
        header: DocumentPageDto.fromDetail(detail!, t).header,
        t: t,
      );
  }
}
