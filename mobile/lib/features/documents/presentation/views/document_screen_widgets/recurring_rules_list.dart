import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_extras_dto.dart';

/// The reader's recurring-paper rules (#54), pausable and deletable.
class RecurringRulesList extends StatelessWidget {
  const RecurringRulesList({
    super.key,
    required this.rules,
    required this.t,
    required this.busy,
    required this.onToggle,
    required this.onDelete,
  });

  final List<RecurringPaperDto> rules;
  final Strings t;
  final bool busy;
  final void Function(RecurringPaperDto rule) onToggle;
  final void Function(RecurringPaperDto rule) onDelete;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      for (final rule in rules)
        ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text('${rule.typeNameFor(t.isAr)} · ${rule.summary}'),
          subtitle: Text(
            '${t('extrasCadence${rule.cadence[0].toUpperCase()}${rule.cadence.substring(1)}')} · '
            '${rule.nextRunAt.length >= 10 ? rule.nextRunAt.substring(0, 10) : rule.nextRunAt}'
            '${rule.active ? '' : ' · ${t('extrasPaused')}'}',
          ),
          trailing: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              IconButton(
                tooltip: t(rule.active ? 'extrasPause' : 'extrasResume'),
                icon: Icon(rule.active ? Icons.pause : Icons.play_arrow),
                onPressed: busy ? null : () => onToggle(rule),
              ),
              IconButton(
                tooltip: t('extrasDelete'),
                icon: const Icon(Icons.delete_outline),
                onPressed: busy ? null : () => onDelete(rule),
              ),
            ],
          ),
        ),
    ],
  );
}
