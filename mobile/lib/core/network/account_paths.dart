import 'package:flow_mobile/core/network/api_path_query.dart';

/// Profile, sessions, push, budgets, automation, notifications and audit routes.
abstract final class AccountPaths {
  static const String me = '/me';
  static const String onboarding = '/me/onboarding';
  static const String myGuides = '/me/guides';
  static const String myGuidesAck = '/me/guides/ack';
  static const String myAvatar = '/me/avatar';
  static const String mySessions = '/me/sessions';
  static const String revokeOtherSessions = '/me/sessions/revoke-others';
  static String mySession(String id) => '/me/sessions/$id';
  static const String myTotp = '/me/totp';
  static const String myTotpEnroll = '/me/totp/enroll';
  static const String myTotpConfirm = '/me/totp/confirm';
  static const String myTotpDisable = '/me/totp/disable';
  static const String myTotpRecoveryCodes = '/me/totp/recovery-codes';
  static String userAvatar(String id, int version) =>
      '/users/$id/avatar?v=$version';
  static const String notificationPrefs = '/notification-prefs';
  static const String quietHours = '/notification-prefs/quiet-hours';
  static const String snooze = '/notification-prefs/snooze';
  static const String singleSession = '/me/single-session';
  static const String pushConfig = '/push/config';
  static const String pushSubscriptions = '/push/subscriptions';
  static const String pushTest = '/push/test';
  static String budgets(int year) => '/budgets?year=$year';
  static const String budgetSet = '/budgets';
  static String monitoring(int year) => '/monitoring/people?year=$year';
  static const String automationWorkflows = '/automation/workflows';
  static const String automationOverview = '/automation/overview';
  static String automationRuns({String? status, String? workflowId}) =>
      '/automation/runs?${[queryParam('status', status), queryParam('workflowId', workflowId), 'limit=100'].nonNulls.join('&')}';
  static String automationRun(String id) => '/automation/runs/$id';
  static String automationWorkflow(String id) => '/automation/workflows/$id';
  static String automationWorkflowDefinition(String id) =>
      '/automation/workflows/$id/definition';
  static String automationWorkflowPublish(String id) =>
      '/automation/workflows/$id/publish';
  static String automationWorkflowPause(String id) =>
      '/automation/workflows/$id/pause';
  static String automationWorkflowResume(String id) =>
      '/automation/workflows/$id/resume';
  static String automationRunCancel(String id) => '/automation/runs/$id/cancel';
  static String automationStepReplay(String id) =>
      '/automation/steps/$id/replay';
  static const String myAudit = '/me/audit';
  static const String mySignature = '/me/signature';
  static const String mySignatures = '/me/signatures';
  static String mySignatureItem(String id) => '/me/signatures/$id';
  static String mySignatureImage(String id) => '/me/signatures/$id/image';
  static String mySignatureActivate(String id) => '/me/signatures/$id/activate';
  static const String dashboardSummary = '/dashboards/summary?months=12';
  static const String dashboardDownload =
      '/dashboards/summary?months=1&download=1';
  static const String cycleHealth = '/dashboards/cycle-health?months=6';
  static const String notificationsUnread = '/notifications?page=1&page_size=1';
  static const String notificationList = '/notifications';
  static String notificationRead(String id) => '/notifications/$id/read';
  static String notificationAct(String id) => '/notifications/$id/act';
  static const String notificationsReadAll = '/notifications/read-all';
}
