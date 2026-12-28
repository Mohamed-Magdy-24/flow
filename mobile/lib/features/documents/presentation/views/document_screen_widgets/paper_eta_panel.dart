import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_eta_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_eta_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_eta_entry_form.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_eta_summary.dart';

/// The e-invoice on this paper (#34): receiver and line entry, the
/// built document's state and what was sent before, with build/sign/send
/// for the accounts the server allows — the web screen's work, on the
/// phone, through the same endpoints.
class PaperEtaPanel extends StatelessWidget {
  const PaperEtaPanel({
    super.key,
    required this.documentId,
    required this.canSubmit,
    required this.t,
  });

  final String documentId;
  final bool canSubmit;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      key: ValueKey('eta-$documentId'),
      create: (_) => PaperEtaCubit(
        getIt<PaperEtaRepository>(),
        getIt<NoticeCubit>(),
        documentId: documentId,
      ),
      child: PaperEtaBody(canSubmit: canSubmit, t: t),
    );
  }
}

class PaperEtaBody extends StatelessWidget {
  const PaperEtaBody({super.key, required this.canSubmit, required this.t});

  final bool canSubmit;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    return BlocSelector<PaperEtaCubit, PaperEtaState, PaperEtaState>(
      selector: (state) => state,
      builder: (context, state) {
        final eta = state.eta;
        if (eta == null) return const SizedBox.shrink();
        final cubit = context.read<PaperEtaCubit>();
        final receiver = eta.receiver;
        return FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                t('etaPaperTitle'),
                style: flowText(Tk.tMd, w: FontWeight.w600),
              ),
              const SizedBox(height: Tk.s2),
              PaperEtaSummary(t: t, eta: eta),
              if (eta.canEditData) ...[
                const SizedBox(height: Tk.s3),
                PaperEtaEntryForm(
                  // Re-seed the form only when the saved entry itself
                  // changes (a save re-reads it), never while typing.
                  key: ValueKey(
                    'eta-entry-${receiver?.id}-${receiver?.invoiceDate}'
                    '-${eta.lines.length}'
                    '-${eta.lines.map((line) => line.description).join()}',
                  ),
                  t: t,
                  eta: eta,
                  taxCodes: state.taxCodes,
                  busy: state.busy,
                  onSave: cubit.save,
                ),
              ],
              const SizedBox(height: Tk.s3),
              PaperEtaActions(
                t: t,
                eta: eta,
                busy: state.busy,
                canSubmit: canSubmit,
                onGenerate: cubit.generate,
                onSign: cubit.sign,
                onSubmit: cubit.submit,
              ),
              PaperEtaAttempts(t: t, attempts: state.attempts),
            ],
          ),
        );
      },
    );
  }
}
