/// Sign-in, registration and password routes.
abstract final class AuthPaths {
  static const String register = '/auth/register';
  static const String login = '/auth/login';
  static const String loginTotp = '/auth/login/totp';
  static const String logout = '/auth/logout';
  static const String refresh = '/auth/refresh';
  static const String registrationOptions = '/auth/registration-options';
  static const String password = '/me/password';
}
