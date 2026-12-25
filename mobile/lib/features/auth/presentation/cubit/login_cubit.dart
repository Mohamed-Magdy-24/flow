import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/auth/domain/entities/department.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';

/// What the sign-in and sign-up form needs to draw itself. [errorKey] is a key of the string table; the screen translates it.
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
  );
}

/// What the person typed. Kept out of the state so the cubit never holds a password.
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

/// The view model of the sign-in screen: validates, calls the repository and maps every failure to its own sentence.
class LoginCubit extends Cubit<LoginState> {
  LoginCubit(this._auth, {required this.languageCode})
    : super(const LoginState());
  final AuthRepository _auth;
  final String languageCode;

  void toggleMode(String server) {
    emit(state.copyWith(registering: !state.registering, errorKey: () => null));
    if (state.registering &&
        state.departments.isEmpty &&
        (AppConfig.serverIsCompiled || server.trim().isNotEmpty)) {
      loadDepartments(server);
    }
  }

  void setRememberMe(bool value) => emit(state.copyWith(rememberMe: value));
  void pickFactory(String? factory) =>
      emit(state.copyWith(factory: () => factory, departmentId: () => null));
  void pickDepartment(String? id) =>
      emit(state.copyWith(departmentId: () => id));

  Future<void> loadDepartments(String server) async {
    try {
      emit(state.copyWith(departments: await _auth.departments(server)));
    } catch (e) {
      emit(state.copyWith(errorKey: () => Failure.from(e).messageKey));
    }
  }

  /// A refused sign-in (wrong password, locked account) reads as wrong email or password. A rate limit or server problem never does.
  static String signInErrorKey(Object e) {
    final failure = Failure.from(e);
    return failure.isRefusal ? 'invalidLogin' : failure.messageKey;
  }

  static String registerErrorKey(Object e) =>
      e is ApiException && e.status == 409
      ? 'exists'
      : Failure.from(e).messageKey;

  String? _validate(LoginForm f) {
    if (!state.registering) return null;
    if (f.name.trim().length < 2 ||
        f.email.trim().isEmpty ||
        state.departmentId == null ||
        f.position.trim().isEmpty) {
      return 'fieldsRequired';
    }
    if (f.password.length < 8) return 'weak';
    if (f.password != f.confirm) return 'mismatch';
    return null;
  }

  Future<void> submit(LoginForm f) async {
    final invalid = _validate(f);
    if (invalid != null) return emit(state.copyWith(errorKey: () => invalid));
    emit(state.copyWith(busy: true, errorKey: () => null));
    try {
      if (state.registering) {
        await _auth.register(
          server: f.server,
          fullName: f.name.trim(),
          email: f.email.trim(),
          password: f.password,
          departmentId: state.departmentId!,
          jobTitle: f.position,
          locale: languageCode,
        );
      } else {
        final challenge = await _auth.signIn(
          server: f.server,
          email: f.email.trim(),
          password: f.password,
          rememberMe: state.rememberMe,
        );
        if (challenge != null) {
          // The password was right; the code step follows and nothing is signed in yet.
          emit(state.copyWith(challengeToken: () => challenge));
          return;
        }
      }
      emit(state.copyWith(signedIn: true));
    } catch (e) {
      emit(
        state.copyWith(
          errorKey: () =>
              state.registering ? registerErrorKey(e) : signInErrorKey(e),
        ),
      );
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  /// Presents the code against the challenge. A refusal reads as a wrong code, never as a wrong password.
  Future<void> submitCode(String code) async {
    final challenge = state.challengeToken;
    if (challenge == null || code.trim().isEmpty) return;
    emit(state.copyWith(busy: true, errorKey: () => null));
    try {
      await _auth.verifyTwoFactor(
        challengeToken: challenge,
        code: code.trim(),
        rememberMe: state.rememberMe,
      );
      emit(state.copyWith(signedIn: true, challengeToken: () => null));
    } catch (e) {
      final failure = Failure.from(e);
      emit(
        state.copyWith(
          errorKey: () =>
              failure.isRefusal ? 'twoFactorInvalid' : failure.messageKey,
        ),
      );
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }

  void cancelCode() =>
      emit(state.copyWith(challengeToken: () => null, errorKey: () => null));
}
