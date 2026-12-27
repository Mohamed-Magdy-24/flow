import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Beside-the-paper extras (#40/#52/#53): follow state, the amount in words
/// and the QR modules a printed label carries, as the extras endpoint sends
/// them. A masked amount arrives as no words at all, never invented ones.
class PaperExtrasDto {
  const PaperExtrasDto({
    required this.following,
    required this.followerCount,
    required this.amountWordsAr,
    required this.amountWordsEn,
    required this.qrModules,
    required this.number,
  });

  factory PaperExtrasDto.fromPayload(PayloadDto payload) {
    final words = payload.childOrNull('amountWords');
    final qr = payload.dto('qr');
    return PaperExtrasDto(
      following: payload.boolean('following'),
      followerCount: payload.integer('followerCount') ?? 0,
      amountWordsAr: words?.string('ar'),
      amountWordsEn: words?.string('en'),
      qrModules: qr.strings('modules'),
      number: qr.string('number'),
    );
  }

  final bool following;
  final int followerCount;
  final String? amountWordsAr;
  final String? amountWordsEn;
  final List<String> qrModules;
  final String? number;

  String? wordsFor(bool isAr) => isAr ? amountWordsAr : amountWordsEn;
}

/// One recurring-paper rule (#54) as its owner lists it.
class RecurringPaperDto {
  const RecurringPaperDto({
    required this.id,
    required this.summary,
    required this.cadence,
    required this.active,
    required this.nextRunAt,
    required this.typeNameEn,
    required this.typeNameAr,
  });

  factory RecurringPaperDto.fromPayload(PayloadDto payload) =>
      RecurringPaperDto(
        id: payload.stringOr('id'),
        summary: payload.stringOr('summary'),
        cadence: payload.stringOr('cadence', 'monthly'),
        active: payload.boolean('active'),
        nextRunAt: payload.stringOr('nextRunAt'),
        typeNameEn: payload.stringOr('typeNameEn'),
        typeNameAr: payload.stringOr('typeNameAr'),
      );

  static List<RecurringPaperDto> listFromPayload(PayloadDto payload) => [
    for (final item in payload.list('items'))
      RecurringPaperDto.fromPayload(item),
  ];

  final String id;
  final String summary;
  final String cadence;
  final bool active;
  final String nextRunAt;
  final String typeNameEn;
  final String typeNameAr;

  String typeNameFor(bool isAr) => isAr ? typeNameAr : typeNameEn;
}
