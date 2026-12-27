import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// One connection as the integrations screen prints it.
class IntegrationConnectionDto {
  const IntegrationConnectionDto({
    required this.code,
    required this.nameAr,
    required this.nameEn,
    required this.enabled,
    required this.hasSite,
    required this.siteNameAr,
    required this.siteNameEn,
    required this.endpointUrls,
  });

  factory IntegrationConnectionDto.fromPayload(PayloadDto connection) =>
      IntegrationConnectionDto(
        code: connection.value('code'),
        nameAr: connection.value('nameAr'),
        nameEn: connection.value('nameEn'),
        enabled: connection.boolean('enabled'),
        hasSite: connection.hasValue('siteId'),
        siteNameAr: connection.value('siteNameAr'),
        siteNameEn: connection.value('siteNameEn'),
        endpointUrls: connection.value('endpoints') is List
            ? [
                for (final endpoint in connection.list('endpoints'))
                  '${endpoint.value('url') ?? ''}',
              ]
            : const [],
      );

  static List<IntegrationConnectionDto> listFromPayloads(
    List<PayloadDto> connections,
  ) => [
    for (final connection in connections)
      IntegrationConnectionDto.fromPayload(connection),
  ];

  final Object? code;
  final Object? nameAr;
  final Object? nameEn;
  final bool enabled;
  final bool hasSite;
  final Object? siteNameAr;
  final Object? siteNameEn;
  final List<String> endpointUrls;

  String titleFor(bool isAr) =>
      '$code · ${isAr ? nameAr ?? nameEn : nameEn ?? nameAr}';

  String factoryLabel(Strings strings) =>
      '${strings('integrations.factory')}: '
      '${strings.isAr ? siteNameAr ?? siteNameEn ?? '' : siteNameEn ?? siteNameAr ?? ''}';

  String enabledLabel(Strings strings) =>
      enabled ? strings('common.active') : strings('common.inactive');

  Tone get enabledTone => enabled ? Tone.success : Tone.neutral;
}

