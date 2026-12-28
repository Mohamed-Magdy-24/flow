import 'package:flow_mobile/features/automation/domain/entities/automation_node_config.dart';

/// One named setting on a canvas card, read out of its typed config.
/// [key] is the config's own name; presentation turns it into the
/// catalogue's label, never a raw map.
final class AutomationConfigFact {
  const AutomationConfigFact({required this.key, required this.value});

  final String key;
  final String value;
}

/// The settings worth reading back on a card, in the web inspector's
/// order. Anything else the config holds is preserved on save but not
/// printed here.
List<AutomationConfigFact> automationConfigFacts(AutomationNodeConfig c) {
  final pairs = <(String, String?)>[
    ('type', c.type),
    ('action', c.action),
    ('typeCode', c.typeCode),
    ('summary', c.summary),
    ('amount', c.amount),
    ('submit', c.submit ? 'true' : null),
    ('target', c.target),
    ('field', c.field),
    ('value', c.value),
    ('toRole', c.toRole),
    ('decision', c.decision),
    ('comment', c.comment),
    ('url', c.url),
    ('method', c.method),
    ('audience', c.audience),
    ('subjectEn', c.subjectEn),
    ('subjectAr', c.subjectAr),
    ('workflowId', c.workflowId),
    ('kind', c.waitKind),
    ('seconds', c.seconds?.toString()),
    ('at', c.at),
    ('items', c.items),
    ('maxIterations', c.maxIterations?.toString()),
    ('statuses', c.statuses.isEmpty ? null : c.statuses.join(', ')),
  ];
  return [
    for (final (key, value) in pairs)
      if (value != null && value.trim().isNotEmpty)
        AutomationConfigFact(key: key, value: value.trim()),
  ];
}
