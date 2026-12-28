import 'dart:convert';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/idempotency.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_draft_dto.dart';
import 'package:flow_mobile/features/documents/domain/entities/field_values.dart';

export 'package:flow_mobile/features/documents/presentation/dtos/new_document_draft_dto.dart'
    show DocumentDraft;

/// How a save ended. [draftId] is set whenever a draft exists, even when submitting it failed, so the screen opens it and nothing is created twice.
class SaveOutcome {
  const SaveOutcome({this.draftId, this.submitFailed = false});
  final String? draftId;
  final bool submitFailed;
}

class NewDocumentState {
  const NewDocumentState({
    this.busy = false,
    this.errorKey,
    this.fieldErrors = const FieldErrors.empty(),
  });
  final bool busy;

  /// String-table key of the last refusal, shown under the form.
  final String? errorKey;

  /// The server's refusal per field (field key to reason code), so each one
  /// is shown under its own field instead of as one sentence at the bottom.
  final FieldErrors fieldErrors;
}

class NewDocumentCubit extends Cubit<NewDocumentState> {
  NewDocumentCubit(this._docs) : super(const NewDocumentState());
  final DocumentRepository _docs;

  /// One idempotency key per intended paper: retrying the same body (a lost
  /// answer, a double tap) replays the first creation instead of raising a
  /// duplicate draft, and editing the form mints a fresh key for the new body.
  String? _createBody;
  String? _createKey;

  /// One key per intended submit of one draft version, like the create key:
  /// a retry after a timeout replays the first submit on the server.
  String? _submitFor;
  String? _submitKey;

  String _keyForSubmit(String id, Object? version) {
    final fingerprint = '$id@$version';
    if (_submitFor != fingerprint || _submitKey == null) {
      _submitFor = fingerprint;
      _submitKey = newIdempotencyKey();
    }
    return _submitKey!;
  }

  String _keyFor(Map<String, Object?> body) {
    final fingerprint = jsonEncode(body);
    if (_createBody != fingerprint || _createKey == null) {
      _createBody = fingerprint;
      _createKey = newIdempotencyKey();
    }
    return _createKey!;
  }

  Future<SaveOutcome?> save(DocumentDraft draft, {required bool submit}) async {
    if (state.busy || isClosed) return null;
    emit(const NewDocumentState(busy: true));
    String? id;
    try {
      final created = await _docs.create(
        draft,
        idempotencyKey: _keyFor(draft.toJson()),
      );
      // A creation answer without an id names no draft: surface it as
      // a failure instead of crashing on a force-unwrap.
      id = created.id;
      if (id == null || id.isEmpty) {
        id = null;
        throw StateError('Created document has no id');
      }
      if (submit) {
        await _docs.submit(
          id,
          created.version,
          idempotencyKey: _keyForSubmit(id, created.version),
        );
      }
      if (!isClosed) emit(const NewDocumentState());
      return SaveOutcome(draftId: id);
    } catch (e) {
      if (id != null) {
        if (!isClosed) emit(const NewDocumentState());
        return SaveOutcome(draftId: id, submitFailed: true);
      }
      // Failure already parsed the refusal's per-field reasons once;
      // each one is shown under its own field.
      final fieldErrors = e is ApiException
          ? FieldErrors(Failure.from(e).details)
          : const FieldErrors.empty();
      if (!isClosed) {
        emit(
          NewDocumentState(
            errorKey: e is ApiException && e.status == 422
                ? 'fieldsRequired'
                : Failure.from(e).messageKey,
            fieldErrors: fieldErrors,
          ),
        );
      }
      return null;
    }
  }
}
