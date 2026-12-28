import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One sample value the test route reads a condition field with.
final class AutomationSimInput {
  const AutomationSimInput({required this.field, required this.value});

  final String field;
  final String value;

  AutomationSimInput withValue(String next) =>
      AutomationSimInput(field: field, value: next);
}

/// A condition tree as the canvas stores it: a leaf comparing one paper
/// field, or `and`/`or`/`not` over other conditions. Parsed once at the
/// payload boundary so no raw map reaches presentation or simulation.
final class AutomationCondition {
  const AutomationCondition._({
    this.op = '',
    this.field = '',
    this.cmp = '',
    this.value = '',
    this.items = const [],
    this.item,
  });

  factory AutomationCondition.fromPayload(PayloadDto payload) {
    if (payload.isEmpty) return const AutomationCondition._();
    final op = payload.stringOr('op');
    if (op == 'and' || op == 'or') {
      return AutomationCondition._(
        op: op,
        items: [
          for (final item in payload.list('items'))
            AutomationCondition.fromPayload(item),
        ],
      );
    }
    if (op == 'not') {
      return AutomationCondition._(
        op: op,
        item: AutomationCondition.fromPayload(payload.dto('item')),
      );
    }
    final raw = payload.value('value');
    return AutomationCondition._(
      field: payload.stringOr('field'),
      cmp: payload.stringOr('cmp', 'eq'),
      value: raw is List ? raw.map((e) => '$e').join(', ') : '${raw ?? ''}',
    );
  }

  /// One comparison, as the inspector edits it. Editing a tree on either
  /// canvas replaces it with the leaf being shown, as the web does; a
  /// tree nobody touches round-trips through [toPayload] unchanged.
  const AutomationCondition.leaf({
    required this.field,
    required this.cmp,
    required this.value,
  }) : op = '',
       items = const [],
       item = null;

  final String op;
  final String field;
  final String cmp;
  final String value;
  final List<AutomationCondition> items;
  final AutomationCondition? item;

  /// The first leaf a person reads in this tree, for the inspector.
  AutomationCondition get firstLeaf {
    if (isLeaf || isEmpty) return this;
    if (items.isNotEmpty) return items.first.firstLeaf;
    return item?.firstLeaf ?? this;
  }

  Map<String, Object?> toPayload() {
    if (op == 'and' || op == 'or') {
      return {
        'op': op,
        'items': [for (final entry in items) entry.toPayload()],
      };
    }
    if (op == 'not') return {'op': 'not', 'item': item?.toPayload()};
    return {'field': field, 'cmp': cmp.isEmpty ? 'eq' : cmp, 'value': value};
  }

  bool get isEmpty => op.isEmpty && field.isEmpty;
  bool get isLeaf => op.isEmpty && field.isNotEmpty;

  /// Every field this tree reads, in the order it asks for them.
  List<String> get fields {
    final found = <String>[];
    void collect(AutomationCondition node) {
      if (node.isLeaf && !found.contains(node.field)) {
        found.add(node.field);
      }
      node.items.forEach(collect);
      final inner = node.item;
      if (inner != null) collect(inner);
    }

    collect(this);
    return found;
  }

  /// The server's reading, mirrored from the web test route: text compares
  /// case-insensitively and a number that cannot be read is false.
  bool evaluate(List<AutomationSimInput> inputs) {
    if (isEmpty) return true;
    if (op == 'not') return !(item?.evaluate(inputs) ?? true);
    if (op == 'and') return items.every((node) => node.evaluate(inputs));
    if (op == 'or') return items.any((node) => node.evaluate(inputs));
    if (!isLeaf) return false;
    final left = inputs
        .where((input) => input.field == field)
        .map((input) => input.value)
        .firstOrNull;
    return _compare(left ?? '', cmp, value);
  }

  static bool _compare(String left, String cmp, String right) {
    switch (cmp) {
      case 'empty':
        return left.trim().isEmpty;
      case 'notEmpty':
        return left.trim().isNotEmpty;
      case 'contains':
        return left.toLowerCase().contains(right.toLowerCase());
      case 'in':
        return right
            .split(',')
            .map((part) => part.trim().toLowerCase())
            .where((part) => part.isNotEmpty)
            .contains(left.toLowerCase());
      case 'eq':
        return left.toLowerCase() == right.toLowerCase();
      case 'neq':
        return left.toLowerCase() != right.toLowerCase();
      case 'gt':
      case 'gte':
      case 'lt':
      case 'lte':
        final a = _number(left);
        final b = _number(right);
        if (a == null || b == null) return false;
        return switch (cmp) {
          'gt' => a > b,
          'gte' => a >= b,
          'lt' => a < b,
          _ => a <= b,
        };
      default:
        return false;
    }
  }

  static double? _number(String text) {
    final cleaned = text.replaceAll(',', '').trim();
    return cleaned.isEmpty ? null : double.tryParse(cleaned);
  }
}
