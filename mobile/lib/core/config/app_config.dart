/// Every constant the app needs about its server and its session, in one place.
abstract final class AppConfig {
  /// Where the API lives: compiled in with --dart-define=API_URL, otherwise typed once at sign-in.
  static const String compiledApiUrl = String.fromEnvironment('API_URL');

  /// True only in the emulator build, which may reach the emulator's own host over plain http.
  static const bool emulatorBuild = bool.fromEnvironment('FLOW_EMULATOR_BUILD');

  /// The only plain-http hosts the emulator build may talk to.
  static const Set<String> emulatorHosts = {'10.0.2.2', 'localhost', '127.0.0.1'};

  static const String apiPrefix = '/api/v1';
  static const String csrfHeader = 'x-requested-with';
  static const String csrfValue = 'flow';
  static const String refreshCookie = 'flow_rt';
  static const String activeSiteHeader = 'x-active-site';
  static const String serverKey = 'server';

  /// Requests that carry the factory switcher, like the web header.
  static const List<String> activeSitePaths = ['/documents?', '/inbox', '/dashboards/'];

  /// Requests that carry this device's refresh cookie so the server can tell sessions apart.
  static bool carriesSessionCookie(String path) => path.startsWith('/me/sessions') || path == '/me/password';

  static bool get serverIsCompiled => compiledApiUrl.isNotEmpty;

  /// Passwords and tokens only travel to an https address. Plain http is allowed in the emulator build alone, and only to the emulator's loopback hosts.
  static bool isAllowedServer(String server, {bool emulator = emulatorBuild}) {
    final uri = Uri.tryParse(server.trim());
    if (uri == null || uri.host.isEmpty) return false;
    if (uri.scheme == 'https') return true;
    return emulator && uri.scheme == 'http' && emulatorHosts.contains(uri.host);
  }

  /// The roles to offer when the server does not send its catalog. Same list the server seeds.
  static const List<String> fallbackRoles = ['standard_user', 'dept_manager', 'factory_manager', 'accounts_admin', 'accountant', 'accounts_supervisor', 'accounts_manager', 'treasury_officer', 'finance_manager', 'treasury_manager', 'purchasing_manager', 'purchasing_officer', 'system_admin'];
}
