import 'package:flow_mobile/core/utils/json.dart';

/// The signed-in person: profile, photo, signed-in devices and notification preferences.
abstract interface class ProfileRepository {
  Future<JsonMap> me();
  Future<List<int>> avatar(String userId);
  Future<void> uploadAvatar(String filename, List<int> bytes);
  Future<void> removeAvatar();
  Future<void> updateProfile({required String fullName, String? jobTitle, String? phone});
  Future<List<JsonMap>> sessions();

  /// Ends one device, or every other device when [id] is null.
  Future<void> endSession(String? id);
  Future<void> changePassword({required String current, required String next});

  Future<Set<String>> mutedEvents();
  Future<void> setEventMuted(String event, bool muted);
}
