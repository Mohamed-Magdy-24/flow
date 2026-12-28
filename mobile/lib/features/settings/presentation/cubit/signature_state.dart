import 'dart:typed_data';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';

/// Each signature's picture by its row key, for the list.
final class SignatureImages {
  const SignatureImages([this._byKey = const {}]);

  const SignatureImages.empty() : _byKey = const {};

  final Map<String, List<int>> _byKey;

  List<int>? operator [](String key) => _byKey[key];

  Iterable<String> get keys => _byKey.keys;

  SignatureImages withImage(String key, List<int> bytes) =>
      SignatureImages({..._byKey, key: bytes});
}

class SignatureState {
  const SignatureState({
    this.loading = true,
    this.failure,
    this.items = const [],
    this.images = const SignatureImages.empty(),
    this.draft,
    this.busy = false,
    this.padEpoch = 0,
    this.activateOnAdd = true,
    this.replacing,
  });

  final bool loading;
  final Failure? failure;

  /// The account's signatures as the server lists them; the active one —
  /// the one approvals carry — is flagged `active`.
  final List<SignatureItemDto> items;

  final SignatureImages images;

  /// A signature drawn or extracted from a photo, not saved yet. Always a
  /// PNG of the signature alone; a photo is never kept as the draft.
  final Uint8List? draft;
  final bool busy;

  /// Bumped when a photo draft replaces the pad, or a replace starts, so
  /// the pad starts empty instead of showing strokes that are no longer
  /// the draft. The view keys the pad by this.
  final int padEpoch;

  /// Whether a newly saved signature becomes the active one.
  final bool activateOnAdd;

  /// The signature whose picture the draft replaces in place, if any.
  final SignatureItemDto? replacing;

  SignatureState copyWith({
    bool? loading,
    Failure? failure,
    bool clearFailure = false,
    List<SignatureItemDto>? items,
    SignatureImages? images,
    Uint8List? draft,
    bool clearDraft = false,
    bool? busy,
    int? padEpoch,
    bool? activateOnAdd,
    SignatureItemDto? replacing,
    bool clearReplacing = false,
  }) => SignatureState(
    loading: loading ?? this.loading,
    failure: clearFailure ? null : (failure ?? this.failure),
    items: items ?? this.items,
    images: images ?? this.images,
    draft: clearDraft ? null : (draft ?? this.draft),
    busy: busy ?? this.busy,
    padEpoch: padEpoch ?? this.padEpoch,
    activateOnAdd: activateOnAdd ?? this.activateOnAdd,
    replacing: clearReplacing ? null : (replacing ?? this.replacing),
  );
}
