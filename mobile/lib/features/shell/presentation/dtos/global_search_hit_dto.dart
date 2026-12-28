import 'package:flow_mobile/core/domain/payload_dto.dart';

/// One global-search hit (#28), parsed at the boundary.
class GlobalSearchHitDto {
  const GlobalSearchHitDto({
    required this.id,
    required this.number,
    required this.summary,
    required this.typeName,
    required this.siteCode,
    required this.creatorName,
    required this.attachmentName,
    required this.amount,
    required this.currency,
  });

  factory GlobalSearchHitDto.fromPayload(PayloadDto item, {required bool ar}) =>
      GlobalSearchHitDto(
        id: item.stringOr('id'),
        number: item.stringOr('number'),
        summary: item.stringOr('summary'),
        typeName: ar
            ? item.stringOr('typeNameAr')
            : item.stringOr('typeNameEn'),
        siteCode: item.stringOr('siteCode'),
        creatorName: item.stringOr('creatorName'),
        attachmentName: item.stringOr('attachmentName'),
        amount: item.stringOr('amount'),
        currency: item.stringOr('currency'),
      );

  final String id;
  final String number;
  final String summary;
  final String typeName;
  final String siteCode;
  final String creatorName;
  final String attachmentName;
  final String amount;
  final String currency;

  String get metaLine => [
    if (number.isNotEmpty) number,
    if (typeName.isNotEmpty) typeName,
    if (siteCode.isNotEmpty) siteCode,
    if (creatorName.isNotEmpty) creatorName,
    if (attachmentName.isNotEmpty) attachmentName,
    if (amount.isNotEmpty) '$amount $currency'.trim(),
  ].join(' · ');
}
