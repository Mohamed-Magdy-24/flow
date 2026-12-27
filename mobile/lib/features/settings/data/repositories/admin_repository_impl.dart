import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/pending_changes/data/dtos/pending_change_dto.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';

class AdminRepositoryImpl implements AdminRepository {
  const AdminRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<List<PayloadDto>> documentTypes() async =>
      (await _api.getDto(ApiPaths.adminDocumentTypes)).list('items');

  @override
  Future<void> createDocumentType(PayloadDto definition) async {
    await _api.postDto(ApiPaths.adminDocumentTypes, definition);
  }

  @override
  Future<List<PayloadDto>> cycles() async =>
      ((await _api.getDto(ApiPaths.adminCycles))['items'] as List<dynamic>? ??
              const [])
          .map(PayloadDto.fromDynamic)
          .toList();

  @override
  Future<List<PayloadDto>> integrations() async =>
      ((await _api.getDto(ApiPaths.integrations))['items'] as List<dynamic>? ??
              const [])
          .map(PayloadDto.fromDynamic)
          .toList();

  @override
  Future<List<PayloadDto>> integrationCalls({
    String direction = '',
    String state = '',
  }) async =>
      ((await _api.getDto(
                    ApiPaths.integrationCalls(
                      direction: direction,
                      state: state,
                    ),
                  ))['items']
                  as List<dynamic>? ??
              const [])
          .map(PayloadDto.fromDynamic)
          .toList();

  @override
  Future<void> replayIntegrationCall(String id) =>
      _api.post(ApiPaths.integrationCallReplay(id), {});

  @override
  Future<List<OutboundDestinationDto>> outboundDestinations() async =>
      (await _api.getDto(ApiPaths.outboundDestinations))
          .list('items')
          .map(OutboundDestinationDto.fromPayload)
          .whereType<OutboundDestinationDto>()
          .toList();

  @override
  Future<OutboundDestinationDto> requestOutboundDestination({
    required String url,
    required DestinationPurpose purpose,
    String? note,
  }) async => _destination(
    await _api.postDto(ApiPaths.outboundDestinations, {
      'url': url,
      'purpose': purpose.wire,
      'note': note,
    }),
  );

  @override
  Future<OutboundDestinationDto> approveOutboundDestination(
    String id, {
    required bool allowPrivate,
  }) async => _destination(
    await _api.postDto(ApiPaths.outboundDestinationApprove(id), {
      'allowPrivate': allowPrivate,
    }),
  );

  @override
  Future<OutboundDestinationDto> revokeOutboundDestination(String id) async =>
      _destination(
        await _api.postDto(ApiPaths.outboundDestinationRevoke(id), {}),
      );

  OutboundDestinationDto _destination(PayloadDto payload) {
    final destination = OutboundDestinationDto.fromPayload(payload);
    if (destination == null) {
      throw StateError('The destination answer could not be read');
    }
    return destination;
  }

  @override
  Future<void> updateDocumentType(String id, PayloadDto definition) =>
      _api.put(ApiPaths.adminDocumentType(id), definition);

  @override
  Future<PayloadDto> uploadPdfTemplate(
    String id,
    String filename,
    List<int> bytes,
  ) => _api.uploadDto(ApiPaths.adminPdfTemplate(id), filename, bytes);

  @override
  Future<PayloadDto> accessUsers() => _api.getDto(ApiPaths.accessUsers);

  @override
  Future<PayloadDto> accessOptions() => _api.getDto(ApiPaths.accessOptions);

  @override
  Future<PendingOutcome?> saveAccess(String userId, PayloadDto access) async =>
      PendingChangeDto.outcome(
        await _api.putDto(ApiPaths.accessUser(userId), access),
      );

  @override
  Future<PayloadDto> capabilities(String userId) =>
      _api.getDto(ApiPaths.accessUserCapabilities(userId));

  @override
  Future<PendingOutcome?> saveCapabilities(
    String userId,
    List<PayloadDto> overrides,
  ) async => PendingChangeDto.outcome(
    await _api.putDto(ApiPaths.accessUserCapabilities(userId), {
      'overrides': overrides,
    }),
  );

  @override
  Future<PendingOutcome?> setReadOnly(String userId, bool readOnly) async =>
      PendingChangeDto.outcome(
        await _api.putDto(ApiPaths.accessUserReadOnly(userId), {
          'readOnly': readOnly,
        }),
      );

  @override
  Future<List<PayloadDto>> users({bool includeDisabled = false}) async =>
      (await _api.getDto(ApiPaths.userList(includeDisabled: includeDisabled)))
          .list('items');

  @override
  Future<void> createUser(PayloadDto user) async {
    await _api.postDto(ApiPaths.users, user);
  }

  @override
  Future<void> setUserRoles(String userId, List<String> roleCodes) =>
      _api.put(ApiPaths.userRoles(userId), {'roleCodes': roleCodes});

  @override
  Future<void> setUserSites(String userId, List<String> siteIds) =>
      _api.put(ApiPaths.userSites(userId), {'siteIds': siteIds});

  @override
  Future<void> setUserStatus(String userId, {required bool active}) =>
      _api.patch(ApiPaths.accessUserStatus(userId), {
        'status': active ? 'active' : 'disabled',
      });

  @override
  Future<String?> resetPassword(String userId) async =>
      (await _api.postDto(
            ApiPaths.accessUserPasswordReset(userId),
            {},
          ))['temporaryPassword']
          as String?;

  @override
  Future<void> endUserSessions(String userId) =>
      _api.delete(ApiPaths.accessUserSessions(userId));

  @override
  Future<List<PayloadDto>> sites() async =>
      (await _api.getDto(ApiPaths.sites)).list('items');

  @override
  Future<void> createSite(PayloadDto site) async {
    await _api.postDto(ApiPaths.sites, site);
  }

  @override
  Future<void> updateSite(String id, PayloadDto site) =>
      _api.patch(ApiPaths.site(id), site);
}
