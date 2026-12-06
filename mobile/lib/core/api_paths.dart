/// Every server route the app calls. Screens and cubits never type a path.
abstract final class ApiPaths {
  static const String register = '/auth/register';
  static const String login = '/auth/login';
  static const String logout = '/auth/logout';
  static const String refresh = '/auth/refresh';
  static const String registrationOptions = '/auth/registration-options';
  static const String password = '/me/password';
}
