import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/automation/domain/entities/automation_workflow_draft.dart';

/// One reason the server would not run a saved drawing yet, as the web
/// canvas lists them: a code the catalogue sentences, and the card it
/// belongs to when it belongs to one.
final class AutomationDefinitionIssue {
  const AutomationDefinitionIssue({required this.code, required this.nodeId});

  final String code;
  final String? nodeId;
}

/// What saving a definition answers: the draft version it landed in and
/// every issue still standing against it. Publishing names this version.
final class AutomationDefinitionSave {
  const AutomationDefinitionSave({
    required this.versionId,
    required this.versionNo,
    required this.issues,
  });

  factory AutomationDefinitionSave.fromPayload(PayloadDto payload) =>
      AutomationDefinitionSave(
        versionId: payload.stringOr('versionId'),
        versionNo: payload.stringOr('versionNo'),
        issues: [
          for (final issue in payload.list('issues'))
            AutomationDefinitionIssue(
              code: issue.stringOr('code'),
              nodeId: issue.string('nodeId'),
            ),
        ],
      );

  final String versionId;
  final String versionNo;
  final List<AutomationDefinitionIssue> issues;
}

/// One paper type a create-paper card can raise, with the field keys its
/// form carries — the condition and set-field pickers read those too.
final class AutomationPaperType {
  const AutomationPaperType({
    required this.code,
    required this.nameEn,
    required this.nameAr,
    required this.fieldKeys,
  });

  factory AutomationPaperType.fromPayload(PayloadDto payload) =>
      AutomationPaperType(
        code: payload.stringOr('code'),
        nameEn: payload.stringOr('nameEn'),
        nameAr: payload.stringOr('nameAr'),
        fieldKeys: [
          for (final field in payload.dto('formSchema').list('fields'))
            if (field.stringOr('key').isNotEmpty) field.stringOr('key'),
        ],
      );

  final String code;
  final String nameEn;
  final String nameAr;
  final List<String> fieldKeys;
}

/// Everything the canvas inspector picks from, loaded together the way
/// the web page loads its types, directory and role catalogue.
final class AutomationCanvasOptions {
  const AutomationCanvasOptions({
    required this.people,
    required this.types,
    required this.roles,
    this.meId = '',
    this.meName = '',
  });

  static const empty = AutomationCanvasOptions(
    people: [],
    types: [],
    roles: [],
  );

  final List<AutomationPerson> people;
  final List<AutomationPaperType> types;
  final List<String> roles;

  /// Who is editing, for signing a node comment as the web does.
  final String meId;
  final String meName;

  /// Every field key any type carries, once, in the order types send
  /// them — the web inspector's field options.
  List<String> get fieldKeys {
    final keys = <String>[];
    for (final type in types) {
      for (final key in type.fieldKeys) {
        if (!keys.contains(key)) keys.add(key);
      }
    }
    return keys;
  }
}
