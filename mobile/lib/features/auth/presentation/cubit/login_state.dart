import 'package:flow_mobile/features/auth/domain/entities/department.dart';

/// What the sign-in and sign-up form needs to draw itself. [errorKey] is a
/// key of the string table; the screen translates it.
class LoginState {
  const LoginState({
    this.registering = false,
    this.busy = false,
    this.rememberMe = true,
    this.errorKey,
    this.departments = const [],
    this.factory,
    this.departmentId,
    this.signedIn = false,
    this.challengeToken,
    this.ssoEnabled = false,
    this.ssoLabel,
  });

  final bool registering;
  final bool busy;
  final bool rememberMe;
  final String? errorKey;
  final List<Department> departments;
  final String? factory;
  final String? departmentId;
  final bool signedIn;

  /// Set when the password was right and a second-factor code is still owed.
  final String? challengeToken;

  /// Single sign-on (#58): shown only when the server says it is enabled.
  final bool ssoEnabled;
  final String? ssoLabel;
  bool get awaitingCode => challengeToken != null;

  List<String> get factories =>
      ({for (final d in departments) d.siteCode}.toList()..sort());
  List<Department> get factoryDepartments => [
    for (final d in departments)
      if (d.siteCode == factory) d,
  ];

  LoginState copyWith({
    bool? registering,
    bool? busy,
    bool? rememberMe,
    String? Function()? errorKey,
    List<Department>? departments,
    String? Function()? factory,
    String? Function()? departmentId,
    bool? signedIn,
    String? Function()? challengeToken,
    bool? ssoEnabled,
    String? Function()? ssoLabel,
  }) => LoginState(
    registering: registering ?? this.registering,
    busy: busy ?? this.busy,
    rememberMe: rememberMe ?? this.rememberMe,
    errorKey: errorKey != null ? errorKey() : this.errorKey,
    departments: departments ?? this.departments,
    factory: factory != null ? factory() : this.factory,
    departmentId: departmentId != null ? departmentId() : this.departmentId,
    signedIn: signedIn ?? this.signedIn,
    challengeToken: challengeToken != null
        ? challengeToken()
        : this.challengeToken,
    ssoEnabled: ssoEnabled ?? this.ssoEnabled,
    ssoLabel: ssoLabel != null ? ssoLabel() : this.ssoLabel,
  );
}

/// What the person typed. Kept out of the state so the cubit never holds a
/// password.
class LoginForm {
  const LoginForm({
    required this.server,
    required this.email,
    required this.password,
    this.confirm = '',
    this.name = '',
    this.position = '',
  });
  final String server, email, password, confirm, name, position;
}
