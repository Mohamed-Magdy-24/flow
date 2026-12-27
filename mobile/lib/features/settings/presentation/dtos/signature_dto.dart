import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';

/// One signature on the account as its row prints it: the picture, the
/// name it was kept under, and whether approvals carry it.
class SignatureItemDto {
  const SignatureItemDto({
    required this.payload,
    required this.id,
    required this.hasId,
    required this.label,
    required this.renameText,
    required this.active,
    required this.image,
  });

  factory SignatureItemDto.fromPayload(
    PayloadDto item, {
    required Strings strings,
    required Map<String, List<int>> images,
  }) => SignatureItemDto(
    payload: item,
    id: item.value('id')?.toString(),
    hasId: item.hasValue('id'),
    label: '${item.value('label') ?? strings('account.signatureTitle')}',
    renameText: '${item.value('label') ?? ''}',
    active: SignatureCubit.isActive(item),
    image: images[SignatureCubit.keyOf(item)],
  );

  static List<SignatureItemDto> listFromState(
    SignatureState state, {
    required Strings strings,
  }) => [
    for (final item in state.items)
      SignatureItemDto.fromPayload(
        item,
        strings: strings,
        images: state.images,
      ),
  ];

  /// The server row itself, for the cubit's activate/rename/remove.
  final PayloadDto payload;
  final String? id;
  final bool hasId;
  final String label;
  final String renameText;
  final bool active;
  final List<int>? image;

  String statusLabel(Strings strings) => active
      ? strings('account.signatureOnFile')
      : strings('account.signatureNotActive');

  /// The replace heading names the signature being replaced.
  String replaceTitle(Strings strings) => strings(
    'account.signatureReplaceTitle',
  ).replaceAll('{label}', '${payload.value('label') ?? ''}');
}
