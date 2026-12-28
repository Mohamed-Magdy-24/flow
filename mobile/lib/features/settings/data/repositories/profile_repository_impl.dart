import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/settings/domain/entities/guide_roles.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_dtos.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';

class ProfileRepositoryImpl implements ProfileRepository {
  const ProfileRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<MeAccount> me() async =>
      MeAccount.fromPayload(await _api.getDto(ApiPaths.me));

  @override
  Future<void> completeOnboarding() =>
      _api.patch(ApiPaths.onboarding, {'completed': true});

  @override
  Future<GuideRoles> guideState() async =>
      GuideRoles.fromPayload(await _api.getDto(ApiPaths.myGuides));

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
  Future<List<AccountSessionDto>> sessions() async => [
    for (final session in (await _api.getDto(
      ApiPaths.mySessions,
    )).list('items'))
      AccountSessionDto.fromPayload(SettingsPayload(session)),
  ];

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
      (await _api.getDto(ApiPaths.notificationPrefs)).strings('muted').toSet();

  @override
  Future<void> setEventMuted(String event, bool muted) =>
      _api.put(ApiPaths.notificationPrefs, {'event': event, 'muted': muted});

  @override
  Future<QuietHoursDto> quietHours() async => QuietHoursDto.fromPayload(
    SettingsPayload(await _api.getDto(ApiPaths.quietHours)),
  );

  @override
  Future<QuietHoursDto> setQuietHours({
    required bool enabled,
    required int startMinute,
    required int endMinute,
    required String timeZone,
  }) async => QuietHoursDto.fromPayload(
    SettingsPayload(
      await _api.putDto(ApiPaths.quietHours, {
        'enabled': enabled,
        'startMinute': startMinute,
        'endMinute': endMinute,
        'timeZone': timeZone,
      }),
    ),
  );

  @override
  Future<QuietHoursDto> setSnooze(DateTime? until) async =>
      QuietHoursDto.fromPayload(
        SettingsPayload(
          await _api.putDto(ApiPaths.snooze, {
            'until': until?.toUtc().toIso8601String(),
          }),
        ),
      );

  @override
  Future<bool> singleSession() async =>
      (await _api.getDto(ApiPaths.singleSession)).boolean('enabled');

  @override
  Future<void> setSingleSession(bool enabled) =>
      _api.put(ApiPaths.singleSession, {'enabled': enabled});

  /// A server without the signatures list answers 404 (or 405) for it; that
  /// is the single-signature server, and /me/signature is its whole API.
  static bool _singleSignature(Object e) =>
      e is ApiException && (e.status == 404 || e.status == 405);

  @override
  Future<List<SignatureItemDto>> mySignatures() async {
    try {
      final body = await _api.getDto(ApiPaths.mySignatures);
      final rows = body.hasValue('items')
          ? body.list('items')
          : body.list('signatures');
      return [
        for (final row in rows)
          SignatureItemDto.fromPayload(SettingsPayload(row)),
      ];
    } catch (e) {
      if (!_singleSignature(e)) rethrow;
      // One signature, active by definition, and no id to name it by.
      return await signatureImage(null) == null
          ? const <SignatureItemDto>[]
          : const [SignatureItemDto.single()];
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
