import 'package:flow_mobile/core/network/api_path_query.dart';

/// Archive and Navision-archive routes.
abstract final class ArchivePaths {
  static const String archiveItems = '/archive/items';
  static const String archivePolicy = '/archive/policy';
  static const String archiveImport = '/archive/import';
  static String archiveItem(String id) => '/archive/items/$id';
  static String archiveItemFiles(String id) => '/archive/items/$id/files';
  static String archiveItemLinks(String id) => '/archive/items/$id/links';
  static String archiveItemLink(String id, String documentId) =>
      '/archive/items/$id/links/$documentId';
  static String archiveFileDownload(String fileId) =>
      '/archive/files/$fileId/download';
  static String archiveSearch({
    String? query,
    String? siteId,
    String? type,
    String? dateFrom,
    String? dateTo,
    bool mine = false,
    bool? hasFiles,
    String? sort,
  }) => pagedPath('/archive/items', [
    queryParam('q', query),
    if (siteId != null) 'site_id=${Uri.encodeQueryComponent(siteId)}',
    queryParam('type', type),
    queryParam('date_from', dateFrom, encode: false),
    queryParam('date_to', dateTo, encode: false),
    if (mine) 'mine=1',
    if (hasFiles != null) 'has_files=${hasFiles ? 1 : 0}',
    queryParam('sort', sort, encode: false),
  ]);
  static const String navArchiveSources = '/archive/navision/sources';
  static const String navModules = '/navision/modules';
  static String navModuleRecords(
    String integrationId,
    String sourceId, {
    String? query,
  }) =>
      '/navision/modules/$integrationId/$sourceId/records?page=1&page_size=50${query == null || query.isEmpty ? '' : '&q=${Uri.encodeQueryComponent(query)}'}';
  static String navArchivePapers(
    String integrationId,
    String sourceId, {
    String? query,
    String? type,
    String? from,
    String? to,
  }) => pagedPath('/archive/navision/$integrationId/$sourceId/papers', [
    queryParam('q', query),
    queryParam('type', type),
    queryParam('from', from, encode: false),
    queryParam('to', to, encode: false),
  ]);
}
