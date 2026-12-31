import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';

class AuthRepositoryImpl implements AuthRepository {
  const AuthRepositoryImpl(this._api);
  final ApiClient _api;

  @override
  Future<bool> restore() => _api.restore();

  @override
  Future<String?> signIn({
    required String server,
    required String email,
    required String password,
    required bool rememberMe,
  }) => _api.login(server, email, password, rememberMe: rememberMe);

  @override
  Future<({bool enabled, String? label})> oidcStatus(String server) =>
      _api.oidcStatus(server);

  @override
  Future<String?> signInWithSso({
    required String server,
    required bool rememberMe,
    required Future<bool> Function(String authorizationUrl) openBrowser,
  }) =>
      _api.oidcSignIn(server, rememberMe: rememberMe, openBrowser: openBrowser);

  @override
  Future<void> verifyTwoFactor({
    required String challengeToken,
    required String code,
    required bool rememberMe,
  }) => _api.verifyTotp(challengeToken, code, rememberMe: rememberMe);

  @override
  Future<void> register({
    required String server,
    required String fullName,
    required String email,
    required String password,
    required String activationCode,
    required String locale,
  }) => _api.register(
    server,
    fullName: fullName,
    email: email,
    password: password,
    activationCode: activationCode,
    locale: locale,
  );


  @override
  Future<bool> administratorAvailable(String server) =>
      _api.administratorAvailable(server);

  @override
  Future<void> signOut() => _api.logout();

  @override
  Future<void> changePassword({
    required String current,
    required String next,
  }) => _api.changePassword(current, next);
}
