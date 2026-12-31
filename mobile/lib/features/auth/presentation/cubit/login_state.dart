/// What the sign-in and sign-up form needs to draw itself. [errorKey] is a
/// key of the string table; the screen translates it.
class LoginState {
  const LoginState({
    this.registering = false,
    this.busy = false,
    this.rememberMe = true,
    this.errorKey,
    this.administratorAvailable = true,
    this.signedIn = false,
    this.challengeToken,
    this.ssoEnabled = false,
    this.ssoLabel,
  });

  final bool registering;
  final bool busy;
  final bool rememberMe;
  final String? errorKey;
  /// False once the administrator account exists: the sign-up door is then closed, and every
  /// other account is created by that administrator from inside.
  final bool administratorAvailable;
  final bool signedIn;

  /// Set when the password was right and a second-factor code is still owed.
  final String? challengeToken;

  /// Single sign-on (#58): shown only when the server says it is enabled.
  final bool ssoEnabled;
  final String? ssoLabel;
  bool get awaitingCode => challengeToken != null;

  LoginState copyWith({
    bool? registering,
    bool? busy,
    bool? rememberMe,
    String? Function()? errorKey,
    bool? administratorAvailable,
    bool? signedIn,
    String? Function()? challengeToken,
    bool? ssoEnabled,
    String? Function()? ssoLabel,
  }) => LoginState(
    registering: registering ?? this.registering,
    busy: busy ?? this.busy,
    rememberMe: rememberMe ?? this.rememberMe,
    errorKey: errorKey != null ? errorKey() : this.errorKey,
    administratorAvailable: administratorAvailable ?? this.administratorAvailable,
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
    this.activationCode = '',
  });
  final String server, email, password, confirm, name, activationCode;
}
