import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/audit_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/audit_dto.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The audit log page: a document filter, then pages of rows.
class AuditView extends StatelessWidget {
  const AuditView({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    return Scaffold(
      appBar: adminBar(strings, context),
      body: BlocSelector<AuditCubit, AuditState, AuditState>(
        selector: (state) => state,
        builder: (context, state) {
          final cubit = context.read<AuditCubit>();
          final rows = state.rows;
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                strings('audit.title'),
                style: flowText(
                  Tk.tDisplay,
                  w: FontWeight.w600,
                  height: 1.15,
                  letter: -0.68,
                ),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                strings('audit.subtitle'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s4),
              FlowField(
                label: strings('audit.docFilter'),
                initialValue: state.documentFilter,
                onChanged: cubit.filterChanged,
                onSubmitted: (_) => cubit.more(reset: true),
              ),
              const SizedBox(height: Tk.s4),
              if (state.failure != null)
                FlowCard(
                  child: Text(
                    strings(state.failure!.messageKey),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              if (!state.loading && state.failure == null && rows.isEmpty)
                FlowEmpty(strings('audit.empty')),
              for (final row in rows) _AuditRowCard(strings: strings, row: row),
              if (state.loading) FlowLoadingView(size: 64, inCard: true),
              if (!state.loading && rows.length < state.total)
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: TextButton(
                    onPressed: () => cubit.more(),
                    child: Text(strings('audit.more')),
                  ),
                ),
            ],
          );
        },
      ),
    );
  }
}

class _AuditRowCard extends StatelessWidget {
  const _AuditRowCard({required this.strings, required this.row});

  final Strings strings;
  final AuditRowDto row;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              row.titleFor(strings),
              style: flowText(Tk.tSm, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s1),
            Text(
              row.actorLabelFor(strings),
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
            if (row.documentNumber != null)
              Text(
                row.documentNumber!,
                textDirection: TextDirection.ltr,
                style: flowText(Tk.tXs, color: Palette.muted),
              ),
            Text(
              row.whenLabelFor(strings),
              textDirection: TextDirection.ltr,
              style: flowText(Tk.tXs, color: Palette.subtle),
            ),
          ],
        ),
      ),
    );
  }
}
