import 'package:flow_mobile/core/network/api_path_query.dart';

/// Tax Portal routes: the person's own sign-in and their company papers.
abstract final class PortalPaths {
  static const String portalConnections = '/portal/connections';
  static String portalConnection(String id) => '/portal/connections/$id';
  static String portalPapers(
    String id, {
    String? query,
    String? type,
    String? from,
    String? to,
  }) => pagedPath('/portal/connections/$id/papers', [
    queryParam('q', query),
    queryParam('type', type),
    queryParam('from', from, encode: false),
    queryParam('to', to, encode: false),
  ]);
  static String portalPaperPdf(String id, String uuid) =>
      '/portal/connections/$id/papers/${Uri.encodeComponent(uuid)}/pdf?download=1';
  static String portalPaperAction(String id, String uuid) =>
      '/portal/connections/$id/papers/${Uri.encodeComponent(uuid)}/action';
}
