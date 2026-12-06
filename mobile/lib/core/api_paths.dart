/// Every server route the app calls. Screens and cubits never type a path.
abstract final class ApiPaths {
  static const String register = '/auth/register';
  static const String login = '/auth/login';
  static const String logout = '/auth/logout';
  static const String refresh = '/auth/refresh';
  static const String registrationOptions = '/auth/registration-options';
  static const String password = '/me/password';

  // Archive
  static const String archiveItems = '/archive/items';
  static const String archivePolicy = '/archive/policy';
  static const String archiveImport = '/archive/import';
  static String archiveItem(String id) => '/archive/items/$id';
  static String archiveItemFiles(String id) => '/archive/items/$id/files';
  static String archiveItemLinks(String id) => '/archive/items/$id/links';
  static String archiveItemLink(String id, String documentId) => '/archive/items/$id/links/$documentId';
  static String archiveFileDownload(String fileId) => '/archive/files/$fileId/download';
  static String archiveSearch({String? query, String? siteId}) =>
      '/archive/items?page=1${query == null || query.isEmpty ? '' : '&q=${Uri.encodeQueryComponent(query)}'}${siteId == null ? '' : '&site_id=${Uri.encodeQueryComponent(siteId)}'}';
}
