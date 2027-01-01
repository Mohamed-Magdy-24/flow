import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// Which side of a branch a wire leaves from.
enum CycleBranchSide {
  taken('true'),
  notTaken('false');

  const CycleBranchSide(this.wire);

  final String wire;

  String labelKey({required bool isSubflow, bool outcome = false}) => isSubflow
      ? 'canvas.subflowBranch.$wire'
      : outcome
          ? 'canvas.outcome.$wire'
          : 'canvas.branch.$wire';
}

/// Where one branch side leads: a numbered stage, a named end, or nowhere
/// the board wired up.
class CycleBranchDto {
  const CycleBranchDto({
    required this.side,
    required this.targetStepNo,
    required this.targetLabelKey,
  });

  final CycleBranchSide side;
  final int? targetStepNo;
  final String targetLabelKey;

  String targetLabel(Strings strings) {
    final stepNo = targetStepNo;
    if (stepNo != null) {
      return strings('common.step').replaceAll('{step}', '$stepNo');
    }
    if (targetLabelKey.isEmpty) return '';
    return strings(targetLabelKey);
  }

  /// "Yes → Step 2". A directional glyph points the way the reader
  /// travels, so it mirrors in Arabic.
  String lineFor(Strings strings, {required bool isSubflow}) {
    final target = targetLabel(strings);
    return '${strings(side.labelKey(isSubflow: isSubflow))} '
        '${strings.isAr ? '←' : '→'} '
        '${target.isEmpty ? strings('canvasBranchNone') : target}';
  }
}

/// The condition a stage branches on, as the keys the server stored.
class CycleConditionDto {
  const CycleConditionDto({
    required this.field,
    required this.op,
    required this.value,
  });

  factory CycleConditionDto.fromPayload(SettingsPayload payload) =>
      CycleConditionDto(
        field: payload.stringOr('field'),
        op: payload.stringOr('op'),
        value: payload.stringOr('value'),
      );

  final String field;
  final String op;
  final String value;

  /// The operators the editor offers, as the server stores them.
  static const ops = {'gt', 'gte', 'lt', 'lte', 'eq', 'neq', 'contains'};

  static const _legacyOps = {
    '>': 'gt',
    '>=': 'gte',
    '<': 'lt',
    '<=': 'lte',
    '=': 'eq',
    '!=': 'neq',
  };

  /// The same condition with a legacy operator spelling (`>`) written
  /// the way the save endpoint accepts it (`gt`).
  CycleConditionDto get normalized =>
      CycleConditionDto(field: field, op: _legacyOps[op] ?? op, value: value);

  CycleConditionDto edited({String? field, String? op, String? value}) =>
      CycleConditionDto(
        field: field ?? this.field,
        op: op ?? this.op,
        value: value ?? this.value,
      );

  /// What the server accepts: a field key, a known operator, a value.
  bool get isValid =>
      RegExp(r'^[A-Za-z][A-Za-z0-9_.-]{0,63}$').hasMatch(field.trim()) &&
      ops.contains(op) &&
      value.trim().isNotEmpty &&
      value.trim().length <= 200;

  Object toJson() => {'field': field.trim(), 'op': op, 'value': value.trim()};

  /// The field and the operator are keys, not words: `amount` and `gt`,
  /// and the demo data still carries the older `>` spelling. Both go
  /// through the catalogue, the same way a form's field labels do, and a
  /// key the catalogue has never heard of shows nothing rather than
  /// printing itself on the screen.
  String lineFor(Strings strings) =>
      '${_fieldLabel(strings)} ${_opLabel(strings)} $value';

  String _fieldLabel(Strings strings) {
    if (field.isEmpty) return '';
    final direct = strings('canvas.field.$field');
    if (direct != 'canvas.field.$field') return direct;
    final plain = strings(field);
    if (plain != field) return plain;
    debugPrint(
      'MISSING CONDITION FIELD LABEL: field=$field - the catalogue has no entry for it',
    );
    return '';
  }

  String _opLabel(Strings strings) {
    const legacy = {
      '>': 'gt',
      '>=': 'gte',
      '<': 'lt',
      '<=': 'lte',
      '=': 'eq',
      '!=': 'neq',
    };
    final key = legacy[op] ?? op;
    if (key.isEmpty) return '';
    final word = strings('canvas.op.$key');
    if (word != 'canvas.op.$key') return word;
    debugPrint(
      'MISSING CONDITION OPERATOR LABEL: op=$op - the catalogue has no entry for it',
    );
    return '';
  }
}
