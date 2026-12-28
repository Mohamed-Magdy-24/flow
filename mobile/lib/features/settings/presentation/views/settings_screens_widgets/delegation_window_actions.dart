import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';

/// The window pickers and the cancel/create row.
class DelegationWindowActions extends StatelessWidget {
  const DelegationWindowActions({
    super.key,
    required this.strings,
    required this.draft,
    required this.busy,
    required this.onPickStart,
    required this.onPickEnd,
    required this.onSave,
  });

  final Strings strings;
  final DelegationDraftDto draft;
  final bool busy;
  final VoidCallback onPickStart;
  final VoidCallback onPickEnd;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        OutlinedButton(
          onPressed: onPickStart,
          child: Text(
            '${strings('delegation.startsAt')}: ${draft.startLabel(strings)}',
          ),
        ),
        const SizedBox(height: Tk.s2),
        OutlinedButton(
          onPressed: onPickEnd,
          child: Text(
            '${strings('delegation.endsAt')}: ${draft.endLabel(strings)}',
          ),
        ),
        const SizedBox(height: Tk.s4),
        Wrap(
          alignment: WrapAlignment.spaceBetween,
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            TextButton(
              onPressed: () => FlowPop.safePop<Object?>(context, false),
              child: Text(strings('cancel')),
            ),
            FilledButton(
              onPressed: draft.valid && !busy ? onSave : null,
              child: Text(strings('delegation.create')),
            ),
          ],
        ),
      ],
    );
  }
}
