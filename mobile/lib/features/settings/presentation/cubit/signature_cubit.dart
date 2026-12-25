import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/utils/signature_image.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

class SignatureState {
  const SignatureState({
    this.loading = true,
    this.failure,
    this.items = const [],
    this.images = const {},
    this.draft,
    this.busy = false,
  });

  final bool loading;
  final Failure? failure;

  /// The account's signatures as the server lists them; the active one —
  /// the one approvals carry — is flagged `active`.
  final List<JsonMap> items;

  /// Each signature's picture by [SignatureCubit.keyOf], for the list.
  final Map<String, List<int>> images;

  /// A signature drawn or extracted from a photo, not saved yet. Always a
  /// PNG of the signature alone; a photo is never kept as the draft.
  final Uint8List? draft;
  final bool busy;

  SignatureState copyWith({
    bool? loading,
    Failure? failure,
    bool clearFailure = false,
    List<JsonMap>? items,
    Map<String, List<int>>? images,
    Uint8List? draft,
    bool clearDraft = false,
    bool? busy,
  }) => SignatureState(
    loading: loading ?? this.loading,
    failure: clearFailure ? null : (failure ?? this.failure),
    items: items ?? this.items,
    images: images ?? this.images,
    draft: clearDraft ? null : (draft ?? this.draft),
    busy: busy ?? this.busy,
  );
}

/// The signatures on this account: several may be kept, one is active and
/// signs every approval. A new one is drawn, or extracted from a photo of
/// the signature on paper — only the extracted signature is ever stored.
class SignatureCubit extends Cubit<SignatureState> {
  SignatureCubit(this._repo, this._notice) : super(const SignatureState()) {
    load();
  }
  final ProfileRepository _repo;
  final NoticeCubit _notice;

  /// How a row is named in [SignatureState.images]. The single signature of
  /// a single-signature server has no id; it is the active one by definition.
  static String keyOf(JsonMap item) => '${item['id'] ?? 'active'}';
  static bool isActive(JsonMap item) =>
      item['active'] == true || item['isActive'] == true;

  Future<void> load() async {
    if (!isClosed) emit(state.copyWith(loading: true, clearFailure: true));
    try {
      final items = await _repo.mySignatures();
      if (isClosed) return;
      emit(state.copyWith(loading: false, items: items));
      await _loadImages(items);
    } catch (e) {
      if (!isClosed) {
        emit(state.copyWith(loading: false, failure: Failure.from(e)));
      }
    }
  }

  Future<void> _loadImages(List<JsonMap> items) async {
    final images = <String, List<int>>{};
    for (final item in items) {
      try {
        final bytes = await _repo.signatureImage(item['id']?.toString());
        if (bytes != null) images[keyOf(item)] = bytes;
      } catch (e, st) {
        // A row without its picture still lists; it can be activated or removed.
        FlowErrorLog.swallowed('signature', e, st);
      }
    }
    if (!isClosed) emit(state.copyWith(images: images));
  }

  /// The pad's PNG as base64, or null once the pad is cleared.
  void draftDrawn(String? base64Png) => emit(
    state.copyWith(
      draft: base64Png == null ? null : base64Decode(base64Png),
      clearDraft: base64Png == null,
    ),
  );

  /// A photo of the signature on paper: extract the ink, keep only that.
  /// True when a draft is ready to preview and save.
  Future<bool> draftFromPhoto(Uint8List photo) async {
    emit(state.copyWith(busy: true));
    try {
      final png = await extractSignaturePng(photo);
      if (png == null) {
        _notice.show('actionsSignatureType');
        return false;
      }
      if (!isClosed) emit(state.copyWith(draft: png));
      return true;
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  void clearDraft() => emit(state.copyWith(clearDraft: true));

  /// Saves the draft as another signature on the account, named and made
  /// active when asked; with [replacingId] it replaces that signature's
  /// picture in place instead (PATCH), keeping its label and active flag.
  Future<void> saveDraft({
    String? label,
    bool activate = false,
    String? replacingId,
  }) async {
    final draft = state.draft;
    if (draft == null || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      if (replacingId != null) {
        await _repo.updateSignature(replacingId, data: base64Encode(draft));
      } else {
        await _repo.addSignature(
          'image/png',
          base64Encode(draft),
          label: label,
          activate: activate,
        );
      }
      _notice.show('account.signatureSaved');
      if (!isClosed) emit(state.copyWith(clearDraft: true));
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  /// Renames one signature (PATCH); its picture and active flag stay.
  Future<void> rename(JsonMap item, String label) async {
    final id = item['id']?.toString();
    if (id == null || label.trim().isEmpty || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _repo.updateSignature(id, label: label.trim());
      _notice.show('account.signatureSaved');
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  /// Makes this the signature approvals carry.
  Future<void> activate(JsonMap item) async {
    final id = item['id']?.toString();
    if (id == null || isActive(item) || state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _repo.activateSignature(id);
      _notice.show('saved');
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  Future<void> remove(JsonMap item) async {
    if (state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _repo.deleteSignature(item['id']?.toString());
      _notice.show('account.signatureRemoved');
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }
}
