import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class ProfileRepositoryImpl implements ProfileRepository {
  const ProfileRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<PayloadDto> me() => _api.getDto(ApiPaths.me);

  @override
  Future<void> completeOnboarding() =>
      _api.patch(ApiPaths.onboarding, {'completed': true});

  @override
  Future<PayloadDto> guideState() => _api.getDto(ApiPaths.myGuides);

  @override
  Future<void> ackGuides(List<String> roleCodes) =>
      _api.post(ApiPaths.myGuidesAck, {'roleCodes': roleCodes});

  @override
  Future<List<int>> avatar(String userId) => _api.download(
    ApiPaths.userAvatar(userId, DateTime.now().millisecondsSinceEpoch),
  );

  @override
  Future<void> uploadAvatar(String filename, List<int> bytes) async {
    await _api.uploadDto(ApiPaths.myAvatar, filename, bytes);
  }

  @override
  Future<void> removeAvatar() => _api.delete(ApiPaths.myAvatar);

  @override
  Future<void> updateProfile({
    required String fullName,
    String? jobTitle,
    String? phone,
  }) => _api.patch(ApiPaths.me, {
    'fullName': fullName,
    'jobTitle': jobTitle,
    'phone': phone,
  });

  @override
  Future<List<PayloadDto>> sessions() async =>
      ((await _api.getDto(ApiPaths.mySessions))['items'] as List<dynamic>)
          .map(PayloadDto.fromDynamic)
          .toList();

  @override
  Future<void> endSession(String? id) => id == null
      ? _api.post(ApiPaths.revokeOtherSessions, {})
      : _api.delete(ApiPaths.mySession(id));

  @override
  Future<void> changePassword({
    required String current,
    required String next,
  }) => _api.changePassword(current, next);

  @override
  Future<Set<String>> mutedEvents() async =>
      ((((await _api.getDto(ApiPaths.notificationPrefs))['muted'])
                  as List<dynamic>?) ??
              const [])
          .cast<String>()
          .toSet();

  @override
  Future<void> setEventMuted(String event, bool muted) =>
      _api.put(ApiPaths.notificationPrefs, {'event': event, 'muted': muted});

  /// A server without the signatures list answers 404 (or 405) for it; that
  /// is the single-signature server, and /me/signature is its whole API.
  static bool _singleSignature(Object e) =>
      e is ApiException && (e.status == 404 || e.status == 405);

  @override
  Future<List<PayloadDto>> mySignatures() async {
    try {
      final body = await _api.getDto(ApiPaths.mySignatures);
      return ((body.value('items') ?? body.value('signatures')) as List<dynamic>? ??
              const [])
          .map(PayloadDto.fromDynamic)
          .toList();
    } catch (e) {
      if (!_singleSignature(e)) rethrow;
      // One signature, active by definition, and no id to name it by.
      return await signatureImage(null) == null
          ? const <PayloadDto>[]
          : <PayloadDto>[
              PayloadDto({'active': true}),
            ];
    }
  }

  @override
  Future<List<int>?> signatureImage(String? id) async {
    try {
      return await _api.download(
        id == null ? ApiPaths.mySignature : ApiPaths.mySignatureImage(id),
      );
    } on ApiException catch (e) {
      if (e.status == 404) return null; // No signature on the account.
      rethrow;
    }
  }

  @override
  Future<void> addSignature(
    String mime,
    String data, {
    String? label,
    bool activate = false,
  }) async {
    try {
      final trimmed = label?.trim();
      await _api.post(ApiPaths.mySignatures, {
        'mime': mime,
        'data': data,
        'label': ?(trimmed == null || trimmed.isEmpty ? null : trimmed),
        'activate': activate,
      });
    } catch (e) {
      if (!_singleSignature(e)) rethrow;
      await _api.put(ApiPaths.mySignature, {'mime': mime, 'data': data});
    }
  }

  @override
  Future<void> updateSignature(String id, {String? label, String? data}) =>
      _api.patch(ApiPaths.mySignatureItem(id), {
        'label': ?label,
        'signature': ?(data == null
            ? null
            : {'mime': 'image/png', 'data': data}),
      });

  @override
  Future<void> activateSignature(String id) =>
      _api.post(ApiPaths.mySignatureActivate(id), {});

  @override
  Future<void> deleteSignature(String? id) => _api.delete(
    id == null ? ApiPaths.mySignature : ApiPaths.mySignatureItem(id),
  );
}
