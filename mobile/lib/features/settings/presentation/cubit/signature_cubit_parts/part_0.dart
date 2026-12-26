part of '../signature_cubit.dart';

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
  final List<PayloadDto> items;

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
    List<PayloadDto>? items,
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
