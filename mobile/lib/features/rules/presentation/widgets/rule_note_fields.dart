import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_draft.dart';

/// The rule's priority and note fields.
class RuleNoteFields extends StatelessWidget {
  const RuleNoteFields({
    super.key,
    required this.strings,
    required this.draft,
    required this.onPriority,
    required this.onNote,
  });

  final Strings strings;
  final RuleDraft draft;
  final ValueChanged<String> onPriority;
  final ValueChanged<String> onNote;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FlowField(
        label: strings('rules.field.priority'),
        optional: true,
        initialValue: '${draft.priority}',
        keyboard: const TextInputType.numberWithOptions(signed: true),
        onChanged: onPriority,
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('rules.field.note'),
        optional: true,
        initialValue: draft.note,
        onChanged: onNote,
      ),
    ],
  );
}
