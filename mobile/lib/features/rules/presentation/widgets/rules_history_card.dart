import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';

/// The rule change log: every change, with who made it and when.
class RulesHistoryCard extends StatelessWidget {
  const RulesHistoryCard({
    super.key,
    required this.strings,
    required this.entries,
  });

  final Strings strings;
  final List<RuleHistoryEntry> entries;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            t('rules.history.title'),
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            t('rules.history.intro'),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s3),
          if (entries.isEmpty)
            FlowEmptyView(message: t('rules.history.empty'))
          else
            for (final entry in entries)
              RulesHistoryRow(strings: t, entry: entry),
        ],
      ),
    );
  }
}

/// One change-log line: created/changed/removed, then who and when.
class RulesHistoryRow extends StatelessWidget {
  const RulesHistoryRow({
    super.key,
    required this.strings,
    required this.entry,
  });

  final Strings strings;
  final RuleHistoryEntry entry;

  String get _sentence {
    final t = strings;
    return switch (entry.action) {
      'delete' => t(
        'rules.history.removedWords',
      ).replaceAll('{sentence}', entry.beforeCode),
      'update' =>
        t('rules.history.changedWords')
            .replaceAll('{before}', entry.beforeCode)
            .replaceAll('{after}', entry.afterCode),
      _ => t(
        'rules.history.createdWords',
      ).replaceAll('{sentence}', entry.afterCode),
    };
  }

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final when = entry.at == null
        ? ''
        : formatDateTime(entry.at!.toLocal(), isAr: t.isAr);
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(Strings.ltr(_sentence), style: flowText(Tk.tSm)),
          const SizedBox(height: Tk.s1),
          Text(
            t('rules.history.by')
                .replaceAll('{name}', entry.actorName)
                .replaceAll('{when}', when),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
        ],
      ),
    );
  }
}
