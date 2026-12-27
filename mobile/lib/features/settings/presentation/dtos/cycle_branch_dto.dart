import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// Which side of a branch a wire leaves from.
enum CycleBranchSide {
  taken('true'),
  notTaken('false');

  const CycleBranchSide(this.wire);

  final String wire;

  String labelKey({required bool isSubflow}) =>
      isSubflow ? 'canvas.subflowBranch.$wire' : 'canvas.branch.$wire';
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

  factory CycleConditionDto.fromPayload(PayloadDto payload) =>
      CycleConditionDto(
        field: payload.stringOr('field'),
        op: payload.stringOr('op'),
        value: payload.stringOr('value'),
      );

  final String field;
  final String op;
  final String value;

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
