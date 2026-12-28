import 'package:flow_mobile/features/auth/domain/entities/department.dart';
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
    required String departmentId,
    required String jobTitle,
    required String locale,
  }) => _api.register(
    server,
    fullName: fullName,
    email: email,
    password: password,
    departmentId: departmentId,
    jobTitle: jobTitle,
    locale: locale,
  );

  /// Registration departments, parsed once here at the data boundary
  /// into the typed [Department]s the form reads.
  @override
  Future<List<Department>> departments(String server) async => [
    for (final d in await _api.registrationDepartments(server))
      Department(
        id: d.string('id')!,
        siteCode: d.string('siteCode')!,
        nameEn: d.string('nameEn')!,
        nameAr: d.string('nameAr')!,
      ),
  ];

  @override
  Future<void> signOut() => _api.logout();

  @override
  Future<void> changePassword({
    required String current,
    required String next,
  }) => _api.changePassword(current, next);
}
