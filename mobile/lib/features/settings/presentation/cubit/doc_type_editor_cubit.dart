import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_definition_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_save_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';

/// What the editor opens with: the roles to choose from, the people a stage
/// can be handed to and, when editing, the current definition.
class DocTypeEditorData {
  const DocTypeEditorData(
    this.roles,
    this.definition, [
    this.people = const [],
  ]);

  final List<String> roles;
  final DocTypeDefinitionDto? definition;
  final List<DocTypePersonDto> people;
}

/// What is in flight around the draft: saving, a template upload being
/// read and what it yielded, and a revision that moves on every draft
/// edit so the page rebuilds. Kept beside the resource state, which
/// only says whether the editor data loaded.
class DocTypeEditorFormState {
  const DocTypeEditorFormState({
    this.saving = false,
    this.templateBusy = false,
    this.templateFields = const [],
    this.templateOcr = false,
    this.revision = 0,
  });

  final bool saving;
  final bool templateBusy;
  final List<TemplateFieldDto> templateFields;
  final bool templateOcr;
  final int revision;

  DocTypeEditorFormState copyWith({
    bool? saving,
    bool? templateBusy,
    List<TemplateFieldDto>? templateFields,
    bool? templateOcr,
    int? revision,
  }) => DocTypeEditorFormState(
    saving: saving ?? this.saving,
    templateBusy: templateBusy ?? this.templateBusy,
    templateFields: templateFields ?? this.templateFields,
    templateOcr: templateOcr ?? this.templateOcr,
    revision: revision ?? this.revision,
  );
}

class DocTypeEditorCubit extends ResourceCubit<DocTypeEditorData> {
  DocTypeEditorCubit(
    AdminRepository admin,
    ProfileRepository profile,
    this._notice,
    this.typeId,
  ) : _admin = admin,
      super(() => _load(admin, profile, typeId));

  final AdminRepository _admin;
  final NoticeCubit _notice;
  final String? typeId;

  /// The definition being edited, with its text controllers. Owned
  /// here and disposed on close, so the form stays stateless.
  final draft = DocTypeEditorDraft();

  /// Saving/template/revision, for the page to listen to.
  final form = ValueNotifier(const DocTypeEditorFormState());

  bool get creating => typeId == null;

  void _emitForm(DocTypeEditorFormState next) {
    if (!isClosed) form.value = next;
  }

  /// The loaded definition fills the draft (once per load, as the
  /// form's listener did) and the page rebuilds around it.
  void applyLoaded(DocTypeEditorData data) {
    draft.applyData(data);
    changed();
  }

  /// A draft edit the page must repaint for.
  void changed() =>
      _emitForm(form.value.copyWith(revision: form.value.revision + 1));

  static Future<DocTypeEditorData> _load(
    AdminRepository admin,
    ProfileRepository profile,
    String? typeId,
  ) async {
    final me = await profile.me();
    var roles = me.catalogRoles;
    if (roles.isEmpty) roles = AppConfig.fallbackRoles;
    DocTypeDefinitionDto? definition;
    if (typeId != null) {
      final items = await admin.documentTypes();
      definition = items.firstWhere(
        (item) => item.id == typeId,
        orElse: () => throw ApiException(404),
      );
    }
    var people = const <DocTypePersonDto>[];
    try {
      people = [
        for (final user in await admin.users()) DocTypePersonDto.fromUser(user),
      ];
    } catch (error, stack) {
      // The holder dropdown still offers roles without the people list.
      FlowErrorLog.swallowed('docTypeEditor.people', error, stack);
    }
    return DocTypeEditorData(roles, definition, people);
  }

  /// Saves the whole definition. Returns true when the server accepted it.
  Future<bool> save(DocTypeSaveDto body, {String? code}) async {
    try {
      if (creating) {
        await _admin.createDocumentType(body.withCode(code));
      } else {
        await _admin.updateDocumentType(typeId!, body);
      }
      _notice.show(creating ? 'docadmin.created' : 'docadmin.saved');
      return true;
    } catch (error) {
      _notice.fail(error);
      return false;
    }
  }

  /// Saves the draft as it stands. True when the server accepted it;
  /// the saving flag clears only on failure, as the form left it set
  /// while the screen popped on success.
  Future<bool> saveDraft() async {
    _emitForm(form.value.copyWith(saving: true));
    final saved = await save(draft.saveBody(), code: draft.code.text.trim());
    if (!saved) _emitForm(form.value.copyWith(saving: false));
    return saved;
  }

  /// Uploads the picked paper template and keeps the fields the server
  /// detected, for the page to show. A second upload while one is being
  /// read is dropped.
  Future<void> uploadTemplate(
    String filename,
    Future<List<int>> Function() readBytes,
  ) async {
    final id = typeId;
    if (id == null || form.value.templateBusy) return;
    _emitForm(form.value.copyWith(templateBusy: true));
    try {
      final result = await _admin.uploadPdfTemplate(
        id,
        filename,
        await readBytes(),
      );
      _emitForm(
        form.value.copyWith(
          templateFields: result.fields,
          templateOcr: result.ocr,
        ),
      );
    } catch (error) {
      if (!isClosed) _notice.fail(error);
    } finally {
      _emitForm(form.value.copyWith(templateBusy: false));
    }
  }

  @override
  Future<void> close() {
    form.dispose();
    draft.dispose();
    return super.close();
  }
}
