/// Every server route the app calls. Screens and cubits never type a path.
abstract final class ApiPaths {
  static const String register = '/auth/register';
  static const String login = '/auth/login';
  static const String loginTotp = '/auth/login/totp';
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
  static String archiveSearch({String? query, String? siteId, String? type, String? dateFrom, String? dateTo, bool mine = false, bool? hasFiles, String? sort}) {
    final params = <String>[
      'page=1',
      if (query != null && query.isNotEmpty) 'q=${Uri.encodeQueryComponent(query)}',
      if (siteId != null) 'site_id=${Uri.encodeQueryComponent(siteId)}',
      if (type != null && type.isNotEmpty) 'type=${Uri.encodeQueryComponent(type)}',
      if (dateFrom != null && dateFrom.isNotEmpty) 'date_from=$dateFrom',
      if (dateTo != null && dateTo.isNotEmpty) 'date_to=$dateTo',
      if (mine) 'mine=1',
      if (hasFiles != null) 'has_files=${hasFiles ? 1 : 0}',
      if (sort != null && sort.isNotEmpty) 'sort=$sort',
    ];
    return '/archive/items?${params.join('&')}';
  }

  // The Navision archive: read live through the reader's own connection.
  static const String navArchiveSources = '/archive/navision/sources';
  static const String navModules = '/navision/modules';
  static String navModuleRecords(String integrationId, String sourceId, {String? query}) =>
      '/navision/modules/$integrationId/$sourceId/records?page=1&page_size=50${query == null || query.isEmpty ? '' : '&q=${Uri.encodeQueryComponent(query)}'}';
  static String navArchivePapers(String integrationId, String sourceId, {String? query, String? type, String? from, String? to}) {
    final params = <String>[
      'page=1',
      if (query != null && query.isNotEmpty) 'q=${Uri.encodeQueryComponent(query)}',
      if (type != null && type.isNotEmpty) 'type=${Uri.encodeQueryComponent(type)}',
      if (from != null && from.isNotEmpty) 'from=$from',
      if (to != null && to.isNotEmpty) 'to=$to',
    ];
    return '/archive/navision/$integrationId/$sourceId/papers?${params.join('&')}';
  }

  // The Portal: the person's own Tax Portal sign-in and their company papers.
  static const String portalConnections = '/portal/connections';
  static String portalConnection(String id) => '/portal/connections/$id';
  static String portalPapers(String id, {String? query, String? type, String? from, String? to}) {
    final params = <String>[
      'page=1',
      if (query != null && query.isNotEmpty) 'q=${Uri.encodeQueryComponent(query)}',
      if (type != null && type.isNotEmpty) 'type=${Uri.encodeQueryComponent(type)}',
      if (from != null && from.isNotEmpty) 'from=$from',
      if (to != null && to.isNotEmpty) 'to=$to',
    ];
    return '/portal/connections/$id/papers?${params.join('&')}';
  }
  static String portalPaperPdf(String id, String uuid) => '/portal/connections/$id/papers/${Uri.encodeComponent(uuid)}/pdf?download=1';
  static String portalPaperAction(String id, String uuid) => '/portal/connections/$id/papers/${Uri.encodeComponent(uuid)}/action';

  // Access requests
  static const String accessRequests = '/access-requests';
  static const String accessRequestOptions = '/access-requests/options';
  static const String accessRequestsMine = '/access-requests/mine';
  static String accessRequestAction(String id, String action) => '/access-requests/$id/$action';

  // Profile, sessions, notification preferences
  static const String me = '/me';
  // First-time onboarding: PATCH stamps me.onboardingCompletedAt.
  static const String onboarding = '/me/onboarding';
  // Role guides the account still owes a look at, and acknowledging them.
  static const String myGuides = '/me/guides';
  static const String myGuidesAck = '/me/guides/ack';
  static const String myAvatar = '/me/avatar';
  static const String mySessions = '/me/sessions';
  static const String revokeOtherSessions = '/me/sessions/revoke-others';
  static String mySession(String id) => '/me/sessions/$id';
  static String userAvatar(String id, int version) => '/users/$id/avatar?v=$version';
  static const String notificationPrefs = '/notification-prefs';

  // Outside-app push (Android FCM): whether the server can send, this
  // device's subscription, and a test send to the signed-in account.
  static const String pushConfig = '/push/config';
  static const String pushSubscriptions = '/push/subscriptions';
  static const String pushTest = '/push/test';

  // Budgets and the dashboard summary: the figures, never the settings.
  static String budgets(int year) => '/budgets?year=$year';

  // Automation, read-only on the phone. The runs list takes the same three filters the web sends
  // and nothing else: this route validates its query, so an extra key is a refusal, not a hint.
  static const String automationWorkflows = '/automation/workflows';
  static const String automationOverview = '/automation/overview';
  static String automationRuns({String? status, String? workflowId}) {
    final query = <String>[
      if (status != null && status.isNotEmpty) 'status=${Uri.encodeQueryComponent(status)}',
      if (workflowId != null && workflowId.isNotEmpty) 'workflowId=${Uri.encodeQueryComponent(workflowId)}',
      'limit=100',
    ].join('&');
    return '/automation/runs?$query';
  }
  static String automationRun(String id) => '/automation/runs/$id';

  // Audit log, delegations, contacts
  // The audit list takes only its filters: the route rejects an unknown key
  // outright (422 unrecognized_keys), so paging is not a query parameter here.
  static String auditLog({required int page, String? document}) =>
      '/audit-log${document == null || document.isEmpty ? '' : '?document=${Uri.encodeQueryComponent(document)}'}';
  static const String delegations = '/delegations';
  static String delegation(String id) => '/delegations/$id';
  static const String delegationRequest = '/delegations/request';
  static const String contacts = '/dm/contacts';
  static const String users = '/users';
  static const String directory = '/directory';
  static const String announce = '/announce';
  static const String myAudit = '/me/audit';
  static String attachmentsZip(String documentId) => '/documents/$documentId/attachments.zip';

  // Documents and custody tracking
  static String document(String id) => '/documents/$id';
  static String documentAction(String id, String action) => '/documents/$id/$action';
  static String documentDelete(String id, Object? version) => '/documents/$id?version=$version';
  static String trackingPaper(String id) => '/tracking/documents/$id/paper';
  static String trackingTrail(String id) => '/tracking/documents/$id/trail';
  static String trackingAction(String id, String action) => '/tracking/documents/$id/$action';

  static const String dmContacts = '/dm/contacts';
  static const String dmConversations = '/dm/conversations';
  static String dmMessages(String conversationId) => '/dm/conversations/$conversationId/messages';
  static String dmRead(String conversationId) => '/dm/conversations/$conversationId/read';
  static String trackingStuck(int hours, String? siteId) => '/tracking/stuck?hours=$hours${siteId == null ? '' : '&siteId=${Uri.encodeQueryComponent(siteId)}'}';
  static String trackingWorkload(String? siteId) => '/tracking/workload${siteId == null ? '' : '?siteId=${Uri.encodeQueryComponent(siteId)}'}';
  static const String documents = '/documents';
  static const String savedFilters = '/saved-filters';
  static String savedFilter(String id) => '/saved-filters/$id';
  static String savedFilterShares(String id) => '/saved-filters/$id/shares';
  static String savedFilterShare(String id, String shareId) => '/saved-filters/$id/shares/$shareId';
  static String documentSubmit(String id) => '/documents/$id/submit';
  static String documentAttachments(String id) => '/documents/$id/attachments';
  static String attachmentDownload(String fileId) => '/attachments/$fileId/download';
  static String documentLinks(String id) => '/documents/$id/links';
  static String documentSignature(String id, int stepNo, int revision) => '/documents/$id/signatures/$stepNo?revision=$revision';
  static String documentPdfForm(String id, String mode) => '/documents/$id/pdf-form?mode=$mode';
  static const String mySignature = '/me/signature';
  // The account's signatures: list, add, read one, make one the active
  // signature approvals carry, delete one. /me/signature above stays the
  // active one on its own, for servers that hold a single signature.
  static const String mySignatures = '/me/signatures';
  static String mySignatureItem(String id) => '/me/signatures/$id';
  static String mySignatureImage(String id) => '/me/signatures/$id/image';
  static String mySignatureActivate(String id) => '/me/signatures/$id/activate';
  static const String inboxCount = '/inbox?page=1&page_size=1';
  static const String dashboardSummary = '/dashboards/summary?months=12';
  static const String recentMine = '/documents?scope=mine&page=1&page_size=5';
  static String mineCount(String status) => '/documents?status=$status&scope=mine&page=1&page_size=1';
  static const String adminDocumentTypes = '/admin/document-types';
  static String adminDocumentType(String id) => '/admin/document-types/$id';
  static String adminPdfTemplate(String id) => '/admin/document-types/$id/pdf-template';
  static String adminTypeCanvas(String id) => '/admin/document-types/$id/canvas';
  static const String adminCycles = '/admin/cycles';
  static String adminCycleDraft(String id) => '/admin/cycles/$id/draft';
  static String adminCycleVersions(String id) => '/admin/cycles/$id/versions';
  static String adminCyclePublish(String id) => '/admin/cycles/$id/publish';
  static String adminCycleRollback(String id, int v) => '/admin/cycles/$id/rollback/$v';
  static const String integrations = '/integrations';
  static String integrationCalls({String direction = '', String state = ''}) =>
      '/integrations/calls?${[
        if (direction.isNotEmpty) 'direction=$direction',
        if (state.isNotEmpty) 'state=$state',
      ].join('&')}';
  static String integrationCallReplay(String id) => '/integrations/calls/$id/replay';
  static const String accessUsers = '/access/users';
  static const String accessOptions = '/access/options';
  static String accessUser(String id) => '/access/users/$id';
  static String accessUserStatus(String id) => '/access/users/$id/status';
  static String accessUserPasswordReset(String id) => '/access/users/$id/password-reset';
  static String accessUserSessions(String id) => '/access/users/$id/sessions';
  static String accessUserCapabilities(String id) => '/access/users/$id/capabilities';
  static String accessUserReadOnly(String id) => '/access/users/$id/read-only';
  static String userList({bool includeDisabled = false}) => includeDisabled ? '/users?includeDisabled=1' : '/users';
  static String userRoles(String id) => '/users/$id/roles';
  static String userSites(String id) => '/users/$id/sites';
  static const String sites = '/sites';
  static String site(String id) => '/sites/$id';
  static const String documentTypes = '/document-types';
  static const String notificationsUnread = '/notifications?page=1&page_size=1';
  static const String notificationList = '/notifications';
  static const String inbox = '/inbox';
  static const String mineAnyCount = '/documents?scope=mine&page=1&page_size=1';
  static const String conversations = '/dm/conversations';
  static const String accessRequestsList = '/access-requests';
  static String mineList(String q) => '/documents?scope=mine$q';
  static String visibleList(String q) => '/documents?scope=visible$q';
  static String notificationRead(String id) => '/notifications/$id/read';
  static const String notificationsReadAll = '/notifications/read-all';
}
