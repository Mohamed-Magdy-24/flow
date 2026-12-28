import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// The signed-in signer, as the approve dialog names them: the person
/// and their Flow ID, read once from the account.
class DocumentSignerDto {
  const DocumentSignerDto({required this.name, required this.publicId});

  factory DocumentSignerDto.fromMe(MeAccount me) =>
      DocumentSignerDto(name: me.fullName, publicId: me.publicId);

  final String name;
  final String publicId;

  /// The signature-on-file sentence, filled with this signer.
  String onFileSentence(Strings t) =>
      t('actionsSignatureOnFile')
          .replaceAll('{name}', name)
          .replaceAll('{id}', publicId);
}
