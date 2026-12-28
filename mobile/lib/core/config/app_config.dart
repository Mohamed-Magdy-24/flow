import 'package:flow_mobile/core/domain/role_detail_dto.dart';

/// Every constant the app needs about its server and its session, in one place.
abstract final class AppConfig {
  /// Where the API lives: compiled in with --dart-define=API_URL, otherwise typed once at sign-in.
  static const String compiledApiUrl = String.fromEnvironment('API_URL');

  /// True only in the emulator build, which may reach the emulator's own host over plain http.
  static const bool emulatorBuild = bool.fromEnvironment('FLOW_EMULATOR_BUILD');

  /// The only plain-http hosts the emulator build may talk to.
  static const Set<String> emulatorHosts = {
    '10.0.2.2',
    'localhost',
    '127.0.0.1',
  };

  static const String apiPrefix = '/api/v1';
  static const String csrfHeader = 'x-requested-with';
  static const String authorizationHeader = 'authorization';
  static const String idempotencyKeyHeader = 'idempotency-key';
  static const String cookieHeader = 'cookie';
  static const String setCookieHeader = 'set-cookie';
  static const String contentTypeHeader = 'content-type';
  static const String csrfValue = 'flow';
  static const String refreshCookie = 'flow_rt';
  static const String activeSiteHeader = 'x-active-site';
  static const String serverKey = 'server';

  /// Requests that carry the factory switcher, like the web header.
  static const List<String> activeSitePaths = [
    '/documents?',
    '/inbox',
    '/dashboards/',
  ];

  /// Requests that carry this device's refresh cookie so the server can tell sessions apart.
  static bool carriesSessionCookie(String path) =>
      path.startsWith('/me/sessions') || path == '/me/password';

  static bool get serverIsCompiled => compiledApiUrl.isNotEmpty;

  /// Passwords and tokens only travel to an https address. Plain http is allowed in the emulator build alone, and only to the emulator's loopback hosts.
  static bool isAllowedServer(String server, {bool emulator = emulatorBuild}) {
    final uri = Uri.tryParse(server.trim());
    if (uri == null || uri.host.isEmpty) return false;
    if (uri.scheme == 'https') return true;
    return emulator && uri.scheme == 'http' && emulatorHosts.contains(uri.host);
  }

  /// The roles to offer when the server does not send its catalog. Same list the server seeds
  /// (migration 091), flags included: a missing catalog must neither hide a stage role nor
  /// offer an administrator-grant-only one. The server's roleDetails replace this wholesale
  /// whenever /me carries them, so a role created in settings needs no app release.
  static const List<RoleDetailDto> fallbackRoleDetails = [
    RoleDetailDto(code: 'standard_user'),
    RoleDetailDto(code: 'dept_manager'),
    RoleDetailDto(code: 'factory_manager'),
    RoleDetailDto(code: 'accounts_admin'),
    RoleDetailDto(code: 'accountant'),
    RoleDetailDto(code: 'accounts_supervisor'),
    RoleDetailDto(code: 'accounts_manager'),
    RoleDetailDto(code: 'finance_manager'),
    RoleDetailDto(code: 'treasury_manager'),
    RoleDetailDto(code: 'treasury_officer'),
    RoleDetailDto(code: 'cfo', adminGrantOnly: true, topApprover: true),
    RoleDetailDto(code: 'gm', adminGrantOnly: true, topApprover: true),
    RoleDetailDto(code: 'purchasing_manager'),
    RoleDetailDto(code: 'purchasing_officer'),
    RoleDetailDto(code: 'system_admin'),
    RoleDetailDto(code: 'administrator', adminGrantOnly: true),
  ];

  static List<String> get fallbackRoles => [
    for (final r in fallbackRoleDetails) r.code,
  ];
}
