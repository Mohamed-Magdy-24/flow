import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// One signature on the account: the name it was kept under, whether
/// approvals carry it, and its picture once loaded. Parsed once in the
/// cubit; the printed label falls back in the reader's language.
class SignatureItemDto {
  const SignatureItemDto({
    required this.id,
    required this.hasId,
    required this.labelText,
    required this.active,
    this.image,
  });

  /// The one signature of a single-signature server: active by
  /// definition, and no id to name it by.
  const SignatureItemDto.single()
    : id = null,
      hasId = false,
      labelText = null,
      active = true,
      image = null;

  factory SignatureItemDto.fromPayload(SettingsPayload item) =>
      SignatureItemDto(
        id: item.string('id'),
        hasId: item.hasValue('id'),
        labelText: item.value('label')?.toString(),
        active: item.boolean('active') || item.boolean('isActive'),
      );

  final String? id;
  final bool hasId;

  /// The name as kept; null when the server sent none.
  final String? labelText;
  final bool active;
  final List<int>? image;

  /// How the row is named in the state's pictures. The single signature
  /// of a single-signature server has no id; it is the active one by
  /// definition.
  String get key => id ?? 'active';

  String labelFor(Strings strings) =>
      labelText ?? strings('account.signatureTitle');

  String get renameText => labelText ?? '';

  SignatureItemDto withImage(List<int>? bytes) => SignatureItemDto(
    id: id,
    hasId: hasId,
    labelText: labelText,
    active: active,
    image: bytes,
  );

  String statusLabel(Strings strings) => active
      ? strings('account.signatureOnFile')
      : strings('account.signatureNotActive');

  /// The replace heading names the signature being replaced.
  String replaceTitle(Strings strings) =>
      strings('account.signatureReplaceTitle')
          .replaceAll('{label}', renameText);
}
