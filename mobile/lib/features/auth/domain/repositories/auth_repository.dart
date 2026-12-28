import 'package:flow_mobile/features/auth/domain/entities/department.dart';

/// Signing in and out. Implementations throw [ApiException] or a transport error; cubits turn those into a Failure.
abstract interface class AuthRepository {
  /// Signs back in from the saved session. False means the user must sign in again.
  Future<bool> restore();

  /// A challenge token when a second-factor code is still owed, else null (signed in).
  Future<String?> signIn({
    required String server,
    required String email,
    required String password,
    required bool rememberMe,
  });

  /// Whether single sign-on is enabled on this server, and its label.
  Future<({bool enabled, String? label})> oidcStatus(String server);

  /// Single sign-on through the system browser. A challenge token when
  /// a second-factor code is still owed, else null (signed in).
  Future<String?> signInWithSso({
    required String server,
    required bool rememberMe,
    required Future<bool> Function(String authorizationUrl) openBrowser,
  });

  Future<void> verifyTwoFactor({
    required String challengeToken,
    required String code,
    required bool rememberMe,
  });

  Future<void> register({
    required String server,
    required String fullName,
    required String email,
    required String password,
    required String departmentId,
    required String jobTitle,
    required String locale,
  });

  Future<List<Department>> departments(String server);

  Future<void> signOut();

  Future<void> changePassword({required String current, required String next});
}
