import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_settings_dto.dart';

/// One tax rate a factory charges, as `GET /eta/tax-codes` lists it.
class EtaTaxCodeDto {
  const EtaTaxCodeDto({
    required this.code,
    required this.subtype,
    required this.nameEn,
    required this.nameAr,
    required this.rate,
    required this.active,
  });

  factory EtaTaxCodeDto.fromPayload(SettingsPayload payload) => EtaTaxCodeDto(
    code: payload.stringOr('code'),
    subtype: payload.stringOr('subtype'),
    nameEn: payload.stringOr('nameEn'),
    nameAr: payload.stringOr('nameAr'),
    rate: payload.decimal('rate') ?? payload.number('rate')?.toDouble() ?? 0,
    active: payload.boolean('active'),
  );

  final String code;
  final String subtype;
  final String nameEn;
  final String nameAr;
  final double rate;
  final bool active;

  String get codeLabel => subtype.isEmpty ? code : '$code / $subtype';
  String get rateLabel => '${rate.toStringAsFixed(2)}%';
  String nameFor(bool isAr) => isAr ? nameAr : nameEn;
}

/// The rate being added or re-saved under the list. Saving an existing
/// code/subtype pair replaces that row, as on the web screen.
class EtaTaxDraftDto {
  const EtaTaxDraftDto({
    required this.code,
    required this.subtype,
    required this.nameEn,
    required this.nameAr,
    required this.rate,
    required this.active,
  });

  const EtaTaxDraftDto.blank()
    : code = 'T1',
      subtype = 'V009',
      nameEn = '',
      nameAr = '',
      rate = '14',
      active = true;

  /// The codes ETA's table defines, as the web picker offers them.
  static const codes = [
    'T1',
    'T2',
    'T3',
    'T4',
    'T5',
    'T6',
    'T7',
    'T8',
    'T9',
    'T10',
    'T11',
    'T12',
  ];

  final String code;
  final String subtype;
  final String nameEn;
  final String nameAr;
  final String rate;
  final bool active;

  double? get parsedRate => double.tryParse(rate.trim());

  bool get valid =>
      nameEn.trim().isNotEmpty &&
      nameAr.trim().isNotEmpty &&
      parsedRate != null &&
      parsedRate! >= 0 &&
      parsedRate! <= 999;

  EtaTaxDraftDto copyWith({
    String? code,
    String? subtype,
    String? nameEn,
    String? nameAr,
    String? rate,
    bool? active,
  }) => EtaTaxDraftDto(
    code: code ?? this.code,
    subtype: subtype ?? this.subtype,
    nameEn: nameEn ?? this.nameEn,
    nameAr: nameAr ?? this.nameAr,
    rate: rate ?? this.rate,
    active: active ?? this.active,
  );

  Object get payload => {
    'code': code,
    'subtype': subtype.trim(),
    'nameEn': nameEn.trim(),
    'nameAr': nameAr.trim(),
    'rate': parsedRate,
    'active': active,
  };
}

/// Everything the ETA settings screen holds for the chosen factory.
class EtaSettingsStateDto {
  const EtaSettingsStateDto({
    required this.loading,
    required this.saving,
    required this.failure,
    required this.sites,
    required this.siteId,
    required this.profile,
    required this.draft,
    required this.taxCodes,
    required this.taxDraft,
  });

  const EtaSettingsStateDto.loading()
    : loading = true,
      saving = false,
      failure = null,
      sites = const [],
      siteId = '',
      profile = null,
      draft = const EtaProfileDraftDto.blank(),
      taxCodes = const [],
      taxDraft = const EtaTaxDraftDto.blank();

  final bool loading;
  final bool saving;
  final Object? failure;
  final List<SiteDto> sites;
  final String siteId;
  final EtaProfileDto? profile;
  final EtaProfileDraftDto draft;
  final List<EtaTaxCodeDto> taxCodes;
  final EtaTaxDraftDto taxDraft;

  SiteDto? get site {
    for (final candidate in sites) {
      if (candidate.id == siteId) return candidate;
    }
    return null;
  }

  bool get canSaveProfile =>
      !saving &&
      siteId.isNotEmpty &&
      draft.valid(hasClientSecret: profile?.hasClientSecret ?? false);

  EtaSettingsStateDto copyWith({
    bool? loading,
    bool? saving,
    Object? failure,
    bool clearFailure = false,
    List<SiteDto>? sites,
    String? siteId,
    EtaProfileDto? profile,
    EtaProfileDraftDto? draft,
    List<EtaTaxCodeDto>? taxCodes,
    EtaTaxDraftDto? taxDraft,
  }) => EtaSettingsStateDto(
    loading: loading ?? this.loading,
    saving: saving ?? this.saving,
    failure: clearFailure ? null : failure ?? this.failure,
    sites: sites ?? this.sites,
    siteId: siteId ?? this.siteId,
    profile: profile ?? this.profile,
    draft: draft ?? this.draft,
    taxCodes: taxCodes ?? this.taxCodes,
    taxDraft: taxDraft ?? this.taxDraft,
  );
}
