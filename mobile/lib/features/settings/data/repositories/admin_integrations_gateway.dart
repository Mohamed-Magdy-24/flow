import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_dtos.dart';

/// The admin repository's integration surface: the connections Flow may
/// dial, the log of calls across them, and the outbound-destination
/// registry that decides which addresses may be called at all.
class AdminIntegrationsGateway {
  const AdminIntegrationsGateway(this._api);
  final ApiClient _api;

  Future<List<IntegrationConnectionDto>> integrations() async => [
    for (final row in (await _api.getDto(ApiPaths.integrations)).list('items'))
      IntegrationConnectionDto.fromPayload(SettingsPayload(row)),
  ];

  Future<List<IntegrationCallDto>> integrationCalls({
    String direction = '',
    String state = '',
  }) async => [
    for (final row in (await _api.getDto(
      ApiPaths.integrationCalls(direction: direction, state: state),
    )).list('items'))
      IntegrationCallDto.fromPayload(SettingsPayload(row)),
  ];

  Future<void> replayIntegrationCall(String id) =>
      _api.post(ApiPaths.integrationCallReplay(id), {});

  Future<List<OutboundDestinationDto>> outboundDestinations() async => [
    for (final row in (await _api.getDto(
      ApiPaths.outboundDestinations,
    )).list('items'))
      ?OutboundDestinationDto.fromPayload(SettingsPayload(row)),
  ];

  Future<OutboundDestinationDto> requestOutboundDestination({
    required String url,
    required DestinationPurpose purpose,
    String? note,
  }) async => _destination(
    SettingsPayload(
      await _api.postDto(ApiPaths.outboundDestinations, {
        'url': url,
        'purpose': purpose.wire,
        'note': note,
      }),
    ),
  );

  Future<OutboundDestinationDto> approveOutboundDestination(
    String id, {
    required bool allowPrivate,
  }) async => _destination(
    SettingsPayload(
      await _api.postDto(ApiPaths.outboundDestinationApprove(id), {
        'allowPrivate': allowPrivate,
      }),
    ),
  );

  Future<OutboundDestinationDto> revokeOutboundDestination(String id) async =>
      _destination(
        SettingsPayload(
          await _api.postDto(ApiPaths.outboundDestinationRevoke(id), {}),
        ),
      );

  OutboundDestinationDto _destination(SettingsPayload payload) {
    final destination = OutboundDestinationDto.fromPayload(payload);
    if (destination == null) {
      throw StateError('The destination answer could not be read');
    }
    return destination;
  }
}
