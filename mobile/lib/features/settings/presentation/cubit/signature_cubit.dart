import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/signature_image.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_state.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';

export 'signature_state.dart';

/// The signatures on this account: several may be kept, one is active and
/// signs every approval. A new one is drawn, or extracted from a photo of
/// the signature on paper — only the extracted signature is ever stored.
class SignatureCubit extends Cubit<SignatureState> {
  SignatureCubit(this._repo, this._notice) : super(const SignatureState()) {
    load();
  }
  final ProfileRepository _repo;
  final NoticeCubit _notice;

  /// The name being typed for a new signature; owned here and disposed
  /// on close, so the view stays stateless.
  final label = TextEditingController();

  static bool isActive(SignatureItemDto item) => item.active;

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

  Future<void> _loadImages(List<SignatureItemDto> items) async {
    var images = const SignatureImages.empty();
    for (final item in items) {
      try {
        final bytes = await _repo.signatureImage(item.id);
        if (bytes != null) images = images.withImage(item.key, bytes);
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
      if (!isClosed) {
        emit(state.copyWith(draft: png, padEpoch: state.padEpoch + 1));
      }
      return true;
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  void clearDraft() => emit(state.copyWith(clearDraft: true));

  void setActivateOnAdd(bool value) {
    if (!isClosed) emit(state.copyWith(activateOnAdd: value));
  }

  /// Replacing [item]'s picture: old draft goes, pad starts empty.
  void startReplacing(SignatureItemDto item) {
    if (isClosed) return;
    emit(
      state.copyWith(
        clearDraft: true,
        replacing: item,
        padEpoch: state.padEpoch + 1,
      ),
    );
  }

  void cancelReplace() {
    if (!isClosed) emit(state.copyWith(clearReplacing: true));
  }

  /// A save attempt finished: replace target and typed name clear.
  void draftSaveFinished() {
    label.clear();
    if (!isClosed) emit(state.copyWith(clearReplacing: true));
  }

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
  Future<void> rename(SignatureItemDto item, String label) async {
    final id = item.id;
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
  Future<void> activate(SignatureItemDto item) async {
    final id = item.id;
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

  Future<void> remove(SignatureItemDto item) async {
    if (state.busy) return;
    emit(state.copyWith(busy: true));
    try {
      await _repo.deleteSignature(item.id);
      _notice.show('account.signatureRemoved');
      await load();
    } catch (e) {
      _notice.fail(e);
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  @override
  Future<void> close() {
    label.dispose();
    return super.close();
  }
}
