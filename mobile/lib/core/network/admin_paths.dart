import 'package:flow_mobile/core/network/api_path_query.dart';

/// Administration routes: types, cycles, integrations, users and locations.
abstract final class AdminPaths {
  static String auditLog({required int page, String? document}) =>
      '/audit-log${document == null || document.isEmpty ? '' : '?document=${Uri.encodeQueryComponent(document)}'}';
  static const String delegations = '/delegations';
  static String delegation(String id) => '/delegations/$id';
  static const String delegationRequest = '/delegations/request';
  static const String contacts = '/dm/contacts';
  static const String users = '/users';
  static const String directory = '/directory';
  static const String announce = '/announce';
  static const String adminDocumentTypes = '/admin/document-types';
  static String adminDocumentType(String id) => '/admin/document-types/$id';
  static String adminPdfTemplate(String id) =>
      '/admin/document-types/$id/pdf-template';
  static String adminTypeCanvas(String id) =>
      '/admin/document-types/$id/canvas';
  static const String adminCycles = '/admin/cycles';
  static String adminCycle(String id) => '/admin/cycles/$id';
  static const String adminCyclesAutobuild = '/admin/cycles/autobuild';
  static String adminCycleCopy(String id) => '/admin/cycles/$id/copy';
  static String adminCycleDraft(String id) => '/admin/cycles/$id/draft';
  static String adminCycleVersions(String id) => '/admin/cycles/$id/versions';
  static String adminCyclePublish(String id) => '/admin/cycles/$id/publish';
  static String adminCycleRollback(String id, int v) =>
      '/admin/cycles/$id/rollback/$v';
  static const String integrations = '/integrations';
  static String integrationCalls({String direction = '', String state = ''}) =>
      '/integrations/calls?${[queryParam('direction', direction, encode: false), queryParam('state', state, encode: false)].nonNulls.join('&')}';
  static String integrationCallReplay(String id) =>
      '/integrations/calls/$id/replay';
  static const String outboundDestinations = '/outbound-destinations';
  static String outboundDestinationApprove(String id) =>
      '/outbound-destinations/$id/approve';
  static String outboundDestinationRevoke(String id) =>
      '/outbound-destinations/$id/revoke';
  static String userList({bool includeDisabled = false}) =>
      includeDisabled ? '/users?includeDisabled=1' : '/users';
  static String userRoles(String id) => '/users/$id/roles';
  static String userSites(String id) => '/users/$id/sites';
  static const String sites = '/sites';
  static String site(String id) => '/sites/$id';
  static const String documentTypes = '/document-types';
  static const String csvImport = '/csv-import';
  static const String configurationExport = '/configuration/export';
  static const String configurationImport = '/configuration/import';
  static const String configurationTransfers = '/configuration/transfers';
  static const String paperPermissions = '/access/paper-permissions';
  static String paperPermissionsOf(String id) =>
      '/access/users/$id/paper-permissions';
  static const String roles = '/roles';
  static String role(String code) => '/roles/${Uri.encodeComponent(code)}';
  static String etaProfile(String siteId) =>
      '/eta/profile?siteId=${Uri.encodeQueryComponent(siteId)}';
  static String etaTaxCodes(String siteId) =>
      '/eta/tax-codes?siteId=${Uri.encodeQueryComponent(siteId)}';
  static String etaTaxCode(String siteId, String code, String subtype) =>
      '/eta/tax-codes/${Uri.encodeComponent(code)}'
      '${subtype.isEmpty ? '' : '/${Uri.encodeComponent(subtype)}'}'
      '?siteId=${Uri.encodeQueryComponent(siteId)}';
}
