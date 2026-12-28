/// Document, custody-tracking, filter and inbox routes.
abstract final class DocumentPaths {
  static String attachmentsZip(String documentId) =>
      '/documents/$documentId/attachments.zip';
  static String document(String id) => '/documents/$id';
  static String documentAction(String id, String action) =>
      '/documents/$id/$action';
  static String documentDelete(String id, Object? version) =>
      '/documents/$id?version=$version';
  static String trackingPaper(String id) => '/tracking/documents/$id/paper';
  static String trackingTrail(String id) => '/tracking/documents/$id/trail';
  static String trackingAction(String id, String action) =>
      '/tracking/documents/$id/$action';
  static String trackingStuck(int hours, String? siteId) =>
      '/tracking/stuck?hours=$hours${siteId == null ? '' : '&siteId=${Uri.encodeQueryComponent(siteId)}'}';
  static String trackingWorkload(String? siteId) =>
      '/tracking/workload${siteId == null ? '' : '?siteId=${Uri.encodeQueryComponent(siteId)}'}';
  static const String documents = '/documents';
  static String globalSearch(String q) =>
      '/search?q=${Uri.encodeQueryComponent(q)}&limit=10';
  static const String savedFilters = '/saved-filters';
  static String savedFilter(String id) => '/saved-filters/$id';
  static String savedFilterShares(String id) => '/saved-filters/$id/shares';
  static String savedFilterShare(String id, String shareId) =>
      '/saved-filters/$id/shares/$shareId';
  static String documentSubmit(String id) => '/documents/$id/submit';
  static String documentAttachments(String id) => '/documents/$id/attachments';
  static String attachmentDownload(String fileId) =>
      '/attachments/$fileId/download';
  static String documentLinks(String id) => '/documents/$id/links';
  static String documentMessages(String id) => '/documents/$id/messages';
  static String documentSignature(String id, int stepNo, int revision) =>
      '/documents/$id/signatures/$stepNo?revision=$revision';
  static String documentPdfForm(String id, String mode) =>
      '/documents/$id/pdf-form?mode=$mode';
  static const String inboxCount = '/inbox?page=1&page_size=1';
  static const String recentMine = '/documents?scope=mine&page=1&page_size=5';
  static String mineCount(String status) =>
      '/documents?status=$status&scope=mine&page=1&page_size=1';
  static const String inbox = '/inbox';
  static const String mineAnyCount = '/documents?scope=mine&page=1&page_size=1';
  static String mineList(String q) => '/documents?scope=mine$q';
  static String visibleList(String q) => '/documents?scope=visible$q';
}
