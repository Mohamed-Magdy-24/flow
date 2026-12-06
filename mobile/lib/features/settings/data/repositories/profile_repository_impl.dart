import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class ProfileRepositoryImpl implements ProfileRepository {
  const ProfileRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<JsonMap> me() => _api.getMap(ApiPaths.me);

  @override
  Future<List<int>> avatar(String userId) => _api.download(ApiPaths.userAvatar(userId, DateTime.now().millisecondsSinceEpoch));

  @override
  Future<void> uploadAvatar(String filename, List<int> bytes) async {
    await _api.uploadMap(ApiPaths.myAvatar, filename, bytes);
  }

  @override
  Future<void> removeAvatar() => _api.delete(ApiPaths.myAvatar);

  @override
  Future<void> updateProfile({required String fullName, String? jobTitle, String? phone}) => _api.patch(ApiPaths.me, {'fullName': fullName, 'jobTitle': jobTitle, 'phone': phone});

  @override
  Future<List<JsonMap>> sessions() async => ((await _api.getMap(ApiPaths.mySessions))['items'] as List<dynamic>).cast<JsonMap>();

  @override
  Future<void> endSession(String? id) => id == null ? _api.post(ApiPaths.revokeOtherSessions, {}) : _api.delete(ApiPaths.mySession(id));

  @override
  Future<void> changePassword({required String current, required String next}) => _api.changePassword(current, next);

  @override
  Future<Set<String>> mutedEvents() async => ((((await _api.getMap(ApiPaths.notificationPrefs))['muted']) as List<dynamic>?) ?? const []).cast<String>().toSet();

  @override
  Future<void> setEventMuted(String event, bool muted) => _api.put(ApiPaths.notificationPrefs, {'event': event, 'muted': muted});
}
