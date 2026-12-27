/// Access-request, maker-checker and account-access routes.
abstract final class AccessPaths {
  static const String accessRequests = '/access-requests';
  static const String accessRequestOptions = '/access-requests/options';
  static const String accessRequestsMine = '/access-requests/mine';
  static String accessRequestAction(String id, String action) =>
      '/access-requests/$id/$action';
  static String privilegeChanges({bool mine = false}) =>
      '/privilege-changes${mine ? '?mine=true' : ''}';
  static String privilegeChangeAction(String id, String action) =>
      '/privilege-changes/$id/$action';
  static const String accessUsers = '/access/users';
  static const String accessOptions = '/access/options';
  static String accessUser(String id) => '/access/users/$id';
  static String accessUserStatus(String id) => '/access/users/$id/status';
  static String accessUserPasswordReset(String id) =>
      '/access/users/$id/password-reset';
  static String accessUserSessions(String id) => '/access/users/$id/sessions';
  static String accessUserCapabilities(String id) =>
      '/access/users/$id/capabilities';
  static String accessUserReadOnly(String id) => '/access/users/$id/read-only';
  static const String accessRequestsList = '/access-requests';
}
