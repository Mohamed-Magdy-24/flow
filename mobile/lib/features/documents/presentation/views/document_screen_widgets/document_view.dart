import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_notify_intent.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_page_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_failed_view.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_notify_intent_gate.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_page.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_people_actions.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_top_bar.dart';

/// Turns the cubit state into a [DocumentPageDto] and picks the
/// page for it. All parsing lives in the DTO; this only wires it.
class DocumentView extends StatelessWidget {
  const DocumentView({super.key, this.notifyIntent});

  final DocumentNotifyIntent? notifyIntent;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return DocumentNotifyIntentGate(
      intent: notifyIntent,
      child: Scaffold(
        appBar: DocumentTopBar(t: t),
        body:
            BlocSelector<
              DocumentCubit,
              ResourceState<DocumentDetail>,
              ResourceState<DocumentDetail>
            >(
              selector: (state) => state,
              builder: (context, state) {
                if (state is ResourceLoading<DocumentDetail>) {
                  return ListView(
                    padding: const EdgeInsets.all(Tk.s4),
                    children: const [FlowCard(child: FlowLoadingView())],
                  );
                }
                if (state is ResourceFailed<DocumentDetail>) {
                  return DocumentFailedView(
                    failure: state.failure,
                    canBreakGlass: context
                        .read<DocumentCubit>()
                        .capabilities
                        .breakGlass,
                    t: t,
                    onBreakGlass: () => breakDocumentGlass(context, t),
                  );
                }
                final detail = (state as ResourceLoaded<DocumentDetail>).data;
                return DocumentPage(
                  dto: DocumentPageDto.fromDetail(detail, t),
                  t: t,
                );
              },
            ),
      ),
    );
  }
}
