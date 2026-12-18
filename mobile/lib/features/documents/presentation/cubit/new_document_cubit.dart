import 'dart:convert';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/idempotency.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';

/// What the form sends. The server decides what is valid; the form only collects it.
class DocumentDraft {
  const DocumentDraft({required this.typeCode, required this.siteId, this.onBehalfOfId, required this.summary, this.amount, this.currency, required this.payload});
  final String typeCode;
  final String siteId;
  final String? onBehalfOfId;
  final String summary;
  final String? amount;
  final String? currency;
  final JsonMap payload;

  JsonMap toJson() => {'typeCode': typeCode, 'siteId': siteId, if (onBehalfOfId != null) 'onBehalfOfId': onBehalfOfId, 'summary': summary, 'amount': amount, 'currency': currency, 'payload': payload};
}

/// How a save ended. [draftId] is set whenever a draft exists, even when submitting it failed, so the screen opens it and nothing is created twice.
class SaveOutcome {
  const SaveOutcome({this.draftId, this.submitFailed = false});
  final String? draftId;
  final bool submitFailed;
}

class NewDocumentState {
  const NewDocumentState({this.busy = false, this.errorKey});
  final bool busy;

  /// String-table key of the last refusal, shown under the form.
  final String? errorKey;
}

class NewDocumentCubit extends Cubit<NewDocumentState> {
  NewDocumentCubit(this._docs) : super(const NewDocumentState());
  final DocumentRepository _docs;

  /// One idempotency key per intended paper: retrying the same body (a lost
  /// answer, a double tap) replays the first creation instead of raising a
  /// duplicate draft, and editing the form mints a fresh key for the new body.
  String? _createBody;
  String? _createKey;

  String _keyFor(JsonMap body) {
    final fingerprint = jsonEncode(body);
    if (_createBody != fingerprint || _createKey == null) {
      _createBody = fingerprint;
      _createKey = newIdempotencyKey();
    }
    return _createKey!;
  }

  Future<SaveOutcome?> save(DocumentDraft draft, {required bool submit}) async {
    if (state.busy) return null;
    emit(const NewDocumentState(busy: true));
    String? id;
    try {
      final body = draft.toJson();
      final created = await _docs.create(body, idempotencyKey: _keyFor(body));
      id = created['id'] as String;
      if (submit) await _docs.submit(id, created['version']);
      emit(const NewDocumentState());
      return SaveOutcome(draftId: id);
    } catch (e) {
      if (id != null) {
        emit(const NewDocumentState());
        return SaveOutcome(draftId: id, submitFailed: true);
      }
      emit(NewDocumentState(errorKey: e is ApiException && e.status == 422 ? 'fieldsRequired' : Failure.from(e).messageKey));
      return null;
    }
  }
}
