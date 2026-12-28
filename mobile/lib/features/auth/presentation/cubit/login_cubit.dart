import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_state.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/oidc_browser.dart';

export 'package:flow_mobile/features/auth/presentation/cubit/login_state.dart';

/// The view model of the sign-in screen: validates, calls the repository
/// and maps every failure to its own sentence.
class LoginCubit extends Cubit<LoginState> {
  LoginCubit(
    this._auth, {
    required this.languageCode,
    Future<bool> Function(String authorizationUrl)? openBrowser,
  }) : _openBrowser = openBrowser ?? const OidcBrowser().open,
       super(const LoginState());
  final AuthRepository _auth;
  final String languageCode;
  final Future<bool> Function(String authorizationUrl) _openBrowser;
  String? _ssoCheckedServer;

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
      final departments = await _auth.departments(server);
      if (isClosed) return;
      emit(state.copyWith(departments: departments));
    } catch (e) {
      if (isClosed) return;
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
        if (isClosed) return;
        if (challenge != null) {
          // The password was right; the code step follows and nothing is signed in yet.
          emit(state.copyWith(challengeToken: () => challenge));
          return;
        }
      }
      if (isClosed) return;
      emit(state.copyWith(signedIn: true));
    } catch (e) {
      if (isClosed) return;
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
      if (isClosed) return;
      emit(state.copyWith(signedIn: true, challengeToken: () => null));
    } catch (e) {
      if (isClosed) return;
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

  /// Asks the server whether single sign-on is enabled there. Silent on
  /// failure: no answer simply means no SSO button, as when disabled.
  Future<void> loadSsoStatus(String server) async {
    final key = server.trim();
    if (_ssoCheckedServer == key) return;
    _ssoCheckedServer = key;
    try {
      final status = await _auth.oidcStatus(server);
      if (!isClosed) {
        emit(
          state.copyWith(
            ssoEnabled: status.enabled,
            ssoLabel: () => status.label,
          ),
        );
      }
    } catch (_) {
      if (!isClosed) emit(state.copyWith(ssoEnabled: false));
    }
  }

  /// Sign-in through the company identity provider (#58). The browser
  /// step and the claim wait happen in the repository; a two-step
  /// account lands on the same code step as a password sign-in.
  Future<void> signInWithSso(String server) async {
    emit(state.copyWith(busy: true, errorKey: () => null));
    try {
      final challenge = await _auth.signInWithSso(
        server: server,
        rememberMe: state.rememberMe,
        openBrowser: _openBrowser,
      );
      if (challenge != null) {
        emit(state.copyWith(challengeToken: () => challenge));
        return;
      }
      emit(state.copyWith(signedIn: true));
    } catch (e) {
      final failure = Failure.from(e);
      emit(
        state.copyWith(
          errorKey: () =>
              failure.isRefusal || (e is ApiException && e.status == 408)
              ? 'ssoFailed'
              : failure.messageKey,
        ),
      );
    } finally {
      if (!isClosed) emit(state.copyWith(busy: false));
    }
  }
}
