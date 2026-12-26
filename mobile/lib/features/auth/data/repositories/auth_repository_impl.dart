import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/auth/domain/entities/department.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/auth/data/dtos/department_dto.dart';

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

  @override
  Future<List<Department>> departments(String server) async => [
    for (final d in await _api.registrationDepartments(server))
      DepartmentDto.fromJson(PayloadDto.fromDynamic(d)).toEntity(),
  ];

  @override
  Future<void> signOut() => _api.logout();

  @override
  Future<void> changePassword({
    required String current,
    required String next,
  }) => _api.changePassword(current, next);
}
