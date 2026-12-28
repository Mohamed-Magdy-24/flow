import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/rules/domain/entities/access_rule.dart';
import 'package:flow_mobile/features/rules/domain/entities/rule_answers.dart';
import 'package:flow_mobile/features/rules/domain/repositories/rules_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_editor_dto.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';

class ParityRulesRepo extends Fake implements RulesRepository {
  @override
  Future<RuleCatalog> catalog() async => const RuleCatalog(
    rules: [],
    actions: [
      RuleActionOption(
        code: 'documents.approve',
        verb: 'approve',
        area: 'documents',
        description: '',
      ),
    ],
  );
  @override
  Future<List<RuleHistoryEntry>> history() async => const [];
  @override
  Future<RuleReferenceData> referenceData() async => const RuleReferenceData(
    stages: [RuleOption(id: 'step-9', nameEn: 'PR · 2', nameAr: 'PR · 2')],
  );
}

class ParityShellRepo extends Fake implements ShellRepository {
  ShellView? listed;
  @override
  Stream<void> realtimePings() => const Stream.empty();
  @override
  Future<List<ShellDocumentTypeDto>> documentTypes() async => const [];
  @override
  Future<ShellCounts> counts({
    required bool approver,
    required bool manageRequests,
    bool checkPendingChanges = false,
  }) async => const ShellCounts();
  @override
  Future<List<ShellListItemDto>> list(
    ShellView view, {
    String query = '',
    String status = '',
    String type = '',
    String sort = '',
    DocumentFilterParams filters = const DocumentFilterParams.empty(),
  }) async {
    listed = view;
    return const [];
  }
}

class ParityProfileRepo extends Fake implements ProfileRepository {}

CycleEditorNodeDto parityNode(Map<String, Object?> grant) =>
    CycleEditorNodeDto.fromPayload(
      SettingsPayload(
        PayloadDto({
          'id': 'n1',
          'kind': 'approval',
          'label': 'Approve',
          'stepNo': 2,
          'stageGrant': grant,
        }),
      ),
    );
