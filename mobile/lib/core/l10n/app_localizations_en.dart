// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appName => 'Flow';

  @override
  String get showPassword => 'Show password';

  @override
  String get hidePassword => 'Hide password';

  @override
  String get title => 'Sign in to Flow';

  @override
  String get tagline => 'Every document, from request to approval';

  @override
  String get newHere => 'New here? Create an account';

  @override
  String get haveAccount => 'Already have an account? Sign in';

  @override
  String get regTitle => 'Create your Flow account';

  @override
  String get regNote =>
      'A new account has no permissions. The finance manager gives you access afterwards.';

  @override
  String get regSubmit => 'Create account';

  @override
  String get fullName => 'Full name';

  @override
  String get factory => 'Factory';

  @override
  String get factoryPick => 'Pick your factory';

  @override
  String get department => 'Department';

  @override
  String get departmentPick => 'Pick your department';

  @override
  String get position => 'Position';

  @override
  String get confirmPassword => 'Confirm password';

  @override
  String get weak => 'Use at least 8 characters.';

  @override
  String get mismatch => 'Passwords do not match.';

  @override
  String get exists => 'An account with this email already exists.';

  @override
  String get fieldsRequired => 'Fill in every field.';

  @override
  String get signIn => 'Sign in';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get server => 'Server address';

  @override
  String get serverHint => 'https://flow.example.com';

  @override
  String get signOut => 'Sign out';

  @override
  String get invalidLogin => 'Wrong email or password.';

  @override
  String get rememberMe => 'Remember me on this device';

  @override
  String get network => 'Could not reach the server.';

  @override
  String get rateLimited =>
      'Too many attempts. Wait a few minutes, then try again.';

  @override
  String get sessionEnded => 'Your session ended. Sign in again.';

  @override
  String get serverProblem => 'The server has a problem. Try again later.';

  @override
  String get failed => 'Something went wrong. Try again.';

  @override
  String get documents => 'Documents';

  @override
  String get empty => 'No documents yet.';

  @override
  String get retry => 'Try again';

  @override
  String get language => 'العربية';

  @override
  String get amount => 'Amount';

  @override
  String get status => 'Status';

  @override
  String get creator => 'Created by';

  @override
  String get stage => 'Stage';

  @override
  String get whereNow => 'Where it is now';

  @override
  String get heldBy => 'Held by';

  @override
  String get noHolder => 'Nobody holds it';

  @override
  String get onBehalf => 'on behalf of';

  @override
  String get paperTitle => 'Paper original';

  @override
  String get paperHolder => 'Held by';

  @override
  String get paperLocation => 'Kept at';

  @override
  String get paperNone => 'Not recorded yet.';

  @override
  String get trail => 'Custody trail';

  @override
  String get approve => 'Approve';

  @override
  String get approveTitle => 'Approve this document?';

  @override
  String get approveBody =>
      'It moves to the next stage and cannot be undone by you.';

  @override
  String get cancel => 'Cancel';

  @override
  String get confirm => 'Confirm';

  @override
  String get approved => 'Approved';

  @override
  String get changed => 'This document changed. Reloaded the latest version.';

  @override
  String get statusDraft => 'Draft';

  @override
  String get statusInReview => 'In review';

  @override
  String get statusAtPurchasing => 'At purchasing';

  @override
  String get statusReturnedToAdmin => 'Returned to accounts admin';

  @override
  String get statusReturned => 'Returned';

  @override
  String get statusApproved => 'Approved';

  @override
  String get statusPaid => 'Paid';

  @override
  String get statusCancelled => 'Cancelled';

  @override
  String get kindArrived => 'Reached the stage';

  @override
  String get kindReceived => 'Paper received';

  @override
  String get kindApproved => 'Approved';

  @override
  String get kindReturned => 'Returned';

  @override
  String get kindSubmit => 'Submitted';

  @override
  String get kindRelay => 'Relayed';

  @override
  String get kindWithdraw => 'Withdrawn';

  @override
  String get stageN => 'Stage';

  @override
  String get navDesk => 'Desk';

  @override
  String get navSupport => 'Support';

  @override
  String get navMine => 'My Documents';

  @override
  String get navApprovals => 'Approvals';

  @override
  String get navAll => 'All Documents';

  @override
  String get navNotifications => 'Notifications';

  @override
  String get menu => 'Menu';

  @override
  String get notifEmpty => 'You are all caught up.';

  @override
  String get notifMarkAll => 'Mark all as read';

  @override
  String evAwaitingAction(String type) {
    return '$type is waiting for your action';
  }

  @override
  String evReturned(String type) {
    return 'Your $type was returned';
  }

  @override
  String evApproved(String type) {
    return 'Your $type was approved';
  }

  @override
  String evAtPurchasing(String type) {
    return 'Your $type reached Purchasing';
  }

  @override
  String evReturnToRelay(String type) {
    return 'A returned $type needs your relay';
  }

  @override
  String evDmMessage(String sender, String excerpt) {
    return '$sender: $excerpt';
  }

  @override
  String evPurchased(String type) {
    return 'Your $type was purchased';
  }

  @override
  String evPaid(String type) {
    return 'Your $type was paid';
  }

  @override
  String evDelegationStarted(String endsAt) {
    return 'You were delegated approval authority until $endsAt';
  }

  @override
  String evCancelled(String type) {
    return 'Your $type was cancelled';
  }

  @override
  String evAccessGranted(String types) {
    return 'Your account access was updated. You can create: $types';
  }

  @override
  String evStepReminder(String type, String hours) {
    return '$type has been waiting for you for $hours hours';
  }

  @override
  String evStepEscalated(String type, String step, String hours) {
    return '$type has been stuck at stage $step for $hours hours';
  }

  @override
  String evChatMessage(String type) {
    return 'New message on $type';
  }

  @override
  String get roleStandardUser => 'Standard User';

  @override
  String get roleDeptManager => 'Department Manager';

  @override
  String get roleFactoryManager => 'Factory Manager';

  @override
  String get roleAccountsAdmin => 'Accounts Admin';

  @override
  String get roleAccountant => 'Accountant';

  @override
  String get roleAccountsSupervisor => 'Accounts Supervisor';

  @override
  String get roleAccountsManager => 'Accounts Manager';

  @override
  String get roleTreasuryOfficer => 'Treasury Officer';

  @override
  String get roleFinanceManager => 'Finance Manager';

  @override
  String get roleTreasuryManager => 'Treasury Manager';

  @override
  String get roleCfo => 'CFO';

  @override
  String get roleGm => 'General Manager';

  @override
  String get roleAuditor => 'Auditor';

  @override
  String get rolePurchasingManager => 'Purchasing Manager';

  @override
  String get rolePurchasingOfficer => 'Purchasing Officer';

  @override
  String get roleSystemAdmin => 'System Admin';

  @override
  String get typePr => 'Purchase Requisition';

  @override
  String get typeCdv => 'Cash Disbursement Voucher';

  @override
  String get typePcv => 'Petty Cash Voucher';

  @override
  String get search => 'Search by number or summary';

  @override
  String get back => 'Back';

  @override
  String get inboxTitle => 'Inbox';

  @override
  String get inboxEmpty => 'No conversations yet';

  @override
  String get inboxHint =>
      'A conversation starts when a manager or admin messages you, or when you message your manager about a returned paper.';

  @override
  String get noMessages => 'No messages yet';

  @override
  String get composer => 'Write a message';

  @override
  String get send => 'Send';

  @override
  String get newConv => 'New conversation';

  @override
  String get searchPeople => 'Search people';

  @override
  String unreadN(String count) {
    return '$count unread';
  }

  @override
  String get noMatches => 'No results.';

  @override
  String get newTitle => 'New Document';

  @override
  String get chooseType => 'Document type';

  @override
  String get chooseFactory => 'Factory';

  @override
  String get saveDraft => 'Save draft';

  @override
  String get saveAndSubmit => 'Save and submit';

  @override
  String get optional => 'Optional';

  @override
  String get currencyLabel => 'Currency';

  @override
  String get newBtn => 'New';

  @override
  String needsAttach(String count) {
    return 'This type needs $count attachment(s). Save the draft, attach the files on the document page, then submit.';
  }

  @override
  String get noTypes => 'Your roles cannot create documents.';

  @override
  String get summaryLabel => 'Summary';

  @override
  String get optCash => 'Cash';

  @override
  String get optCheque => 'Cheque';

  @override
  String get optTransfer => 'Bank transfer';

  @override
  String get saved => 'Saved';

  @override
  String homeSubtitle(String awaiting, String mine) {
    return '$awaiting waiting for your action. $mine documents of yours are open.';
  }

  @override
  String get homeAwaiting => 'Waiting for you';

  @override
  String get homeInReview => 'Your documents in review';

  @override
  String get homeReturned => 'Returned to you';

  @override
  String get homeRecent => 'Your recent documents';

  @override
  String get homeRecentEmpty => 'You have not created any documents yet.';

  @override
  String get homeMorning => 'Good morning';

  @override
  String get homeAfternoon => 'Good afternoon';

  @override
  String get homeEvening => 'Good evening';

  @override
  String get homeQueue => 'Approval queue';

  @override
  String get homeThroughput => 'Submitted this month';

  @override
  String get homeThisMonth => 'this month';

  @override
  String get homeVsLastMonth => 'vs last month';

  @override
  String get homePendingNow => 'Pending now';

  @override
  String get homeReturnedRate => 'Returned';

  @override
  String get homeApprovedMonth => 'Approved this month';

  @override
  String get homeStageMix => 'Stage mix';

  @override
  String homeStageMixSub(String total) {
    return '$total documents in the pipeline';
  }

  @override
  String homeStage(String n) {
    return 'Stage $n';
  }

  @override
  String get homeNoPending => 'Nothing is waiting in the pipeline.';

  @override
  String homeCleanRate(String pct) {
    return '$pct% of submitted documents were never returned.';
  }

  @override
  String get homeViewAll => 'View all';

  @override
  String get homeChartApproved => 'Approved';

  @override
  String get navHome => 'Home';

  @override
  String get trackingTitle => 'Paper tracking';

  @override
  String get trackingSubtitle =>
      'Where each document is now, who holds it, and what has stopped moving.';

  @override
  String get trackingStuckTitle => 'Stuck documents';

  @override
  String get trackingLoadTitle => 'Who holds how many';

  @override
  String get trackingWaitingAtLeast => 'Waiting at least';

  @override
  String get trackingOldest => 'Oldest';

  @override
  String get trackingNoneStuck => 'Nothing is stuck for this long';

  @override
  String get trackingNoneHeld => 'No document is waiting on anyone';

  @override
  String trackingDaysOnly(String days) {
    return '${days}d';
  }

  @override
  String trackingDaysHours(String days, String hours) {
    return '${days}d ${hours}h';
  }

  @override
  String trackingHoursOnly(String hours) {
    return '${hours}h';
  }

  @override
  String trackingStepN(String step) {
    return 'Stage $step';
  }

  @override
  String get navTracking => 'Paper tracking';

  @override
  String get accountFullName => 'Full name';

  @override
  String get accountJobTitle => 'Job title';

  @override
  String get accountPhone => 'Phone';

  @override
  String get accountEmail => 'Email';

  @override
  String get accountSaveProfile => 'Save profile';

  @override
  String get accountMyAccess => 'What you can do';

  @override
  String get accountNoRoles => 'No approval roles';

  @override
  String get accountNoTypes => 'No document types';

  @override
  String get accountNoSites => 'No factories';

  @override
  String get accountAccessNote =>
      'The finance manager, CFO or GM gives you access. You can see and create only what your account has been granted.';

  @override
  String get accountRoles => 'Approval roles';

  @override
  String get accountTypes => 'Can create';

  @override
  String get accountSites => 'Factories';

  @override
  String get accountSecurity => 'Security';

  @override
  String get accountSecurityHint =>
      'Change your password or sign out of other devices.';

  @override
  String get accountCurrentPassword => 'Current password';

  @override
  String get accountNewPassword => 'New password';

  @override
  String get accountConfirmPassword => 'Confirm new password';

  @override
  String get accountPasswordHint => 'At least 8 characters.';

  @override
  String get accountPasswordMismatch => 'The new passwords do not match.';

  @override
  String get accountChangePassword => 'Change password';

  @override
  String get accountPasswordChanged =>
      'Password changed. Other devices were signed out.';

  @override
  String get accountSessions => 'Signed-in devices';

  @override
  String get accountSessionsHint =>
      'Each row is a place where this account is signed in.';

  @override
  String get accountThisDevice => 'This device';

  @override
  String get accountStartedAt => 'Signed in';

  @override
  String get accountLastActive => 'Last active';

  @override
  String get accountEndSession => 'Sign out';

  @override
  String get accountEndOthers => 'Sign out other devices';

  @override
  String get accountNoOtherSessions => 'No other devices are signed in.';

  @override
  String get accountFlowId => 'Flow ID';

  @override
  String get accountFlowIdHint =>
      'Your unique ID. Other users see it with your name.';

  @override
  String get accountProfile => 'Profile';

  @override
  String get accountTitle => 'Account settings';

  @override
  String get accountSubtitle =>
      'Your profile, photo and preferences. The same account signs in to the mobile app.';

  @override
  String get notifprefsTitle => 'Notification preferences';

  @override
  String get notifprefsSubtitle =>
      'Choose which events land in your notifications. Changes apply to new notifications only.';

  @override
  String get notifprefsOn => 'On';

  @override
  String get notifprefsOff => 'Muted';

  @override
  String get notifprefsEventAwaitingAction => 'Waiting for my action';

  @override
  String get notifprefsEventApproved => 'Approved';

  @override
  String get notifprefsEventAtPurchasing => 'Sent to purchasing';

  @override
  String get notifprefsEventReturned => 'Returned to me';

  @override
  String get notifprefsEventReturnToRelay => 'Return to relay';

  @override
  String get notifprefsEventPaid => 'Paid';

  @override
  String get notifprefsEventPurchased => 'Purchased';

  @override
  String get notifprefsEventCancelled => 'Cancelled';

  @override
  String get notifprefsEventChatMessage => 'Document chat messages';

  @override
  String get notifprefsEventDmMessage => 'Direct messages';

  @override
  String get notifprefsEventDelegationStarted => 'Delegation assigned to me';

  @override
  String get notifprefsEventAccessGranted => 'Access granted to my account';

  @override
  String get notifprefsEventStepReminder => 'Reminder: waiting too long';

  @override
  String get notifprefsEventStepEscalated => 'Escalation: stuck document';

  @override
  String get navAccount => 'Account settings';

  @override
  String get navNotifPrefs => 'Notification preferences';

  @override
  String get navSettings => 'Settings';

  @override
  String get archiveTitle => 'Archive';

  @override
  String get archiveSubtitle =>
      'Legacy files kept for reference, searchable by type and date.';

  @override
  String get archiveSearchPlaceholder =>
      'Title, reference, notes, file name or file contents';

  @override
  String get archiveSearchPlaceholderCross =>
      'Title, reference, file contents, or the number or supplier of a linked document';

  @override
  String get archiveFiles => 'Files';

  @override
  String get archiveDate => 'Date';

  @override
  String get archiveReference => 'Reference no';

  @override
  String get archiveNotes => 'Notes';

  @override
  String get archiveLinkedDocs => 'Linked documents';

  @override
  String get archiveNoLinks => 'No documents linked yet.';

  @override
  String get archiveEmpty => 'Nothing in the archive yet';

  @override
  String get archiveNoResults => 'No records match the filters.';

  @override
  String get navArchive => 'Archive';

  @override
  String get type => 'Type';

  @override
  String get searchPlain => 'Search';

  @override
  String get auditTitle => 'Audit log';

  @override
  String get auditSubtitle =>
      'Every action in the system, hash-chained and tamper-evident.';

  @override
  String get auditDocFilter => 'Filter by document number';

  @override
  String get auditEmpty => 'No audit entries match these filters.';

  @override
  String get auditSystem => 'System';

  @override
  String get auditActionApprove => 'Approved';

  @override
  String get auditActionCancel => 'Cancelled';

  @override
  String get auditActionChangePassword => 'Changed password';

  @override
  String get auditActionCreate => 'Created';

  @override
  String get auditActionCreateDraft => 'Created draft';

  @override
  String get auditActionDelete => 'Deleted';

  @override
  String get auditActionEdit => 'Edited';

  @override
  String get auditActionEndOtherSessions => 'Signed out other sessions';

  @override
  String get auditActionEndSession => 'Ended session';

  @override
  String get auditActionHide => 'Hid';

  @override
  String get auditActionPay => 'Marked paid';

  @override
  String get auditActionPost => 'Posted';

  @override
  String get auditActionPurchase => 'Marked purchased';

  @override
  String get auditActionRegister => 'Registered';

  @override
  String get auditActionRelay => 'Relayed';

  @override
  String get auditActionReplace => 'Replaced';

  @override
  String get auditActionReturn => 'Returned';

  @override
  String get auditActionSubmit => 'Submitted';

  @override
  String get auditActionUpdate => 'Updated';

  @override
  String get auditActionUpdateContent => 'Edited content';

  @override
  String get auditActionUpdateProfile => 'Updated profile';

  @override
  String get auditActionUpload => 'Uploaded file';

  @override
  String get auditActionWithdraw => 'Withdrew';

  @override
  String get auditActionReceive => 'Marked received';

  @override
  String get auditActionRemind => 'Sent reminder';

  @override
  String get auditActionEscalate => 'Escalated';

  @override
  String get auditActionLink => 'Linked document';

  @override
  String get auditActionUnlink => 'Removed link';

  @override
  String get auditActionAutoArchive => 'Filed automatically';

  @override
  String get auditActionPaper => 'Recorded the paper original';

  @override
  String get auditEntityArchiveItem => 'Archive record';

  @override
  String get auditEntityAttachment => 'Attachment';

  @override
  String get auditEntityChatMessage => 'Chat message';

  @override
  String get auditEntityDelegation => 'Delegation';

  @override
  String get auditEntityDocument => 'Document';

  @override
  String get auditEntityDocumentType => 'Document type';

  @override
  String get auditEntitySavedFilter => 'Saved filter';

  @override
  String get auditEntitySession => 'Session';

  @override
  String get auditEntitySite => 'Factory';

  @override
  String get auditEntityUser => 'Account';

  @override
  String get auditEntityUserAccess => 'Account access';

  @override
  String get auditEntityUserCapabilities => 'Capabilities';

  @override
  String get auditEntityUserRoles => 'Roles';

  @override
  String get auditEntityUserSites => 'Factories';

  @override
  String get navAudit => 'Audit log';

  @override
  String get auditMore => 'Load more';

  @override
  String get delegationTitle => 'Delegations';

  @override
  String get delegationSubtitle =>
      'Cover for absent managers: a delegate approves on behalf of the manager for a period.';

  @override
  String get delegationNew => 'New delegation';

  @override
  String get delegationCreate => 'Create delegation';

  @override
  String get delegationDelegate => 'Delegate';

  @override
  String get delegationChooseDelegate => 'Choose a person';

  @override
  String get delegationStartsAt => 'Starts at';

  @override
  String get delegationEndsAt => 'Ends at';

  @override
  String get delegationInactive => 'Ended';

  @override
  String get navDelegations => 'Delegations';

  @override
  String get active => 'Active';

  @override
  String get delete => 'Delete';

  @override
  String get paperRecord => 'Record';

  @override
  String get paperEdit => 'Edit';

  @override
  String get paperSaved => 'Paper original saved';

  @override
  String get allFactories => 'All factories';

  @override
  String get delegationDelegator => 'Delegator';

  @override
  String delegationMyself(String name) {
    return 'Myself ($name)';
  }

  @override
  String get archiveAdd => 'Add record';

  @override
  String get archiveAddTitle => 'Add an archive record';

  @override
  String get archiveFieldTitle => 'Title';

  @override
  String get archiveDocDate => 'Document date';

  @override
  String get archiveUploadMore => 'Add files';

  @override
  String get archiveFileAdded => 'File added';

  @override
  String get archiveLinkPlaceholder => 'Document number to link';

  @override
  String get archiveLink => 'Link';

  @override
  String get archiveUnlink => 'Remove link';

  @override
  String get archiveLinked => 'Document linked';

  @override
  String get archiveLinkNotFound =>
      'No document with that number, or you cannot see it.';

  @override
  String get archiveLinkExists => 'Already linked.';

  @override
  String get archiveRuleButton => 'Archive rule';

  @override
  String get archiveRuleTitle => 'Automatic archiving';

  @override
  String get archiveRuleLabel => 'Days after a document closes';

  @override
  String get archiveRuleHint =>
      'Approved and paid documents are filed into the archive automatically after this many days. 0 means at the next automatic check.';

  @override
  String get archiveRuleSaved => 'Archive rule saved';

  @override
  String get archiveDeleteConfirm =>
      'Delete this archive record? Its files will no longer be available.';

  @override
  String get archiveDeleted => 'Record deleted';

  @override
  String get accountPhoto => 'Profile photo';

  @override
  String get accountUpload => 'Upload photo';

  @override
  String get accountRemovePhoto => 'Remove photo';

  @override
  String get accountPhotoHint =>
      'PNG, JPEG or WebP, up to 2 MB. Other people see it next to your name.';

  @override
  String get accountPhotoSaved => 'Photo updated';

  @override
  String get accountPhotoRemoved => 'Photo removed';

  @override
  String get accountPhotoTooBig =>
      'The photo must be a PNG, JPEG or WebP image up to 2 MB.';

  @override
  String get download => 'Download';

  @override
  String get accessTitle => 'Account access';

  @override
  String get accessSubtitle =>
      'Give new accounts the document types and factories they need. Finance manager, CFO and GM.';

  @override
  String get accessCanCreate => 'Can create';

  @override
  String accessEditFor(String name) {
    return 'Access for $name';
  }

  @override
  String get accessTypes => 'Document types this account can create';

  @override
  String get accessSites => 'Factories';

  @override
  String get accessSaved => 'Access saved';

  @override
  String get accessNoUsers => 'No accounts yet.';

  @override
  String get accessDepartmentHint =>
      'Needed so the first approval (the department manager) can find the document.';

  @override
  String get accessPending => 'No permissions';

  @override
  String get accessActive => 'Active';

  @override
  String get accessNone => 'None';

  @override
  String get settingsFactoriesTitle => 'Factories';

  @override
  String get settingsFactoriesSubtitle =>
      'Create factories and assign people to them. CFO only.';

  @override
  String get settingsNewFactory => 'New factory';

  @override
  String get settingsNameEn => 'Name (English)';

  @override
  String get settingsNameAr => 'Name (Arabic)';

  @override
  String get settingsCodeHint =>
      'Letters and digits, up to 8. Used in document numbers.';

  @override
  String get settingsUsersPageTitle => 'Users';

  @override
  String get settingsUsersPageSubtitle =>
      'Create people, assign roles and factories.';

  @override
  String get settingsNewUser => 'New user';

  @override
  String get settingsCreateUser => 'Create user';

  @override
  String get settingsEditRoles => 'Edit roles';

  @override
  String settingsEditRolesFor(String name) {
    return 'Roles for $name';
  }

  @override
  String get settingsPassword => 'Password';

  @override
  String get settingsPasswordHint => 'At least 8 characters';

  @override
  String get settingsRoles => 'Roles';

  @override
  String get settingsSites => 'Factories';

  @override
  String get settingsDepartment => 'Department';

  @override
  String get settingsSaved => 'Saved';

  @override
  String get docadminTitle => 'Document types and approval cycles';

  @override
  String get docadminSubtitle =>
      'Define each document, who may create it, its fields, attachments and the approval cycle. CFO and GM only.';

  @override
  String get docadminEnabled => 'Enabled';

  @override
  String get docadminDisabled => 'Disabled';

  @override
  String get docadminSteps => 'Steps';

  @override
  String get docadminFields => 'Fields';

  @override
  String get docadminInFlight => 'In flight';

  @override
  String get navAccess => 'Account access';

  @override
  String get navUsers => 'Users';

  @override
  String get navFactories => 'Factories';

  @override
  String get navDocTypes => 'Document types';

  @override
  String get inactive => 'Inactive';

  @override
  String get address => 'Address';

  @override
  String get docadminNew => 'New document type';

  @override
  String get docadminCode => 'Code';

  @override
  String get docadminCodeHint =>
      '2 to 6 capital letters. Used in document numbers. Cannot change later.';

  @override
  String get docadminNameEn => 'Name (English)';

  @override
  String get docadminNameAr => 'Name (Arabic)';

  @override
  String get docadminCreators => 'Roles that can create it';

  @override
  String get docadminCreatorsHint =>
      'Accounts can also be granted this type one by one on the access screen.';

  @override
  String get docadminAmountRequired => 'Amount is required';

  @override
  String get docadminMinAttachments => 'Required attachments';

  @override
  String get docadminMinAttachmentsHint =>
      'Documents cannot be submitted without at least this many files.';

  @override
  String get docadminTerminal => 'When the cycle ends';

  @override
  String get docadminTerminalApproved => 'Document is approved';

  @override
  String get docadminTerminalPurchasing => 'Goes to purchasing';

  @override
  String docadminStage(String n) {
    return 'Stage $n';
  }

  @override
  String get docadminRole => 'Role at this stage';

  @override
  String get docadminAction => 'Action';

  @override
  String get docadminApprove => 'Approve';

  @override
  String get docadminReceiveApprove => 'Receive, then approve';

  @override
  String get docadminAddStage => 'Add stage';

  @override
  String get docadminAddField => 'Add field';

  @override
  String get docadminFieldKey => 'Key';

  @override
  String get docadminLabelEn => 'Label (English)';

  @override
  String get docadminLabelAr => 'Label (Arabic)';

  @override
  String get docadminFieldType => 'Type';

  @override
  String get docadminRequired => 'Required';

  @override
  String get docadminOptions => 'Options, comma separated';

  @override
  String get docadminTypeText => 'Short text';

  @override
  String get docadminTypeLongtext => 'Long text';

  @override
  String get docadminTypeNumber => 'Number';

  @override
  String get docadminTypeDate => 'Date';

  @override
  String get docadminTypeSelect => 'Choice';

  @override
  String get docadminUp => 'Move up';

  @override
  String get docadminDown => 'Move down';

  @override
  String get docadminRemove => 'Remove';

  @override
  String get docadminSave => 'Save changes';

  @override
  String get docadminCreate => 'Create document type';

  @override
  String get docadminBack => 'Back to document types';

  @override
  String get docadminSaved => 'Document type saved';

  @override
  String get docadminCreated => 'Document type created';

  @override
  String docadminNewCycleNote(String count) {
    return 'Changing the approval cycle applies to new documents. $count documents already in review keep the cycle they started with.';
  }

  @override
  String get docadminNoFields =>
      'No extra fields. Every document still has a summary and amount.';

  @override
  String docadminAt(String count) {
    return 'at least $count';
  }

  @override
  String docadminAttachmentsNeeded(String count) {
    return 'Attach at least $count file(s) before you submit.';
  }

  @override
  String docadminNeedsAttachments(String count) {
    return 'This type needs $count attachment(s). Save the draft, attach the files on the document page, then submit.';
  }

  @override
  String get docadminEdit => 'Edit';

  @override
  String docadminStepsCountZero(String count) {
    return '$count stages';
  }

  @override
  String docadminStepsCountOne(String count) {
    return '$count stage';
  }

  @override
  String docadminStepsCountTwo(String count) {
    return '$count stages';
  }

  @override
  String docadminStepsCountFew(String count) {
    return '$count stages';
  }

  @override
  String docadminStepsCountMany(String count) {
    return '$count stages';
  }

  @override
  String docadminStepsCountOther(String count) {
    return '$count stages';
  }

  @override
  String get capabilitiesButton => 'Capabilities';

  @override
  String capabilitiesTitle(String name) {
    return 'Capabilities for $name';
  }

  @override
  String get capabilitiesNote =>
      'Override what this person\'s position roles allow. Default follows the roles. Only capabilities the server enforces are listed.';

  @override
  String get capabilitiesScope => 'Apply to';

  @override
  String capabilitiesDefault(String state) {
    return 'Default ($state)';
  }

  @override
  String get capabilitiesHas => 'allowed';

  @override
  String get capabilitiesHasNot => 'not allowed';

  @override
  String get capabilitiesAllow => 'Always allow';

  @override
  String get capabilitiesDeny => 'Always deny';

  @override
  String get capabilitiesAreaDocuments => 'Document work';

  @override
  String get capabilitiesAreaFiles => 'Files';

  @override
  String get capabilitiesAreaVisibility => 'Visibility';

  @override
  String get capabilitiesAreaReports => 'Reports';

  @override
  String get capabilitiesAreaCommunication => 'Communication';

  @override
  String get capabilitiesAreaAdmin => 'Administration';

  @override
  String get capabilitiesAreaArchive => 'Archive';

  @override
  String get capabilitiesAreaTracking => 'Paper tracking';

  @override
  String get capabilitiesAreaApprovals => 'Approvals';

  @override
  String get capabilitiesAreaUsers => 'Accounts';

  @override
  String get capabilitiesAreaSecurity => 'Security';

  @override
  String get capabilitiesAreaDelegations => 'Delegations';

  @override
  String get capabilitiesNameDocumentsPay => 'Record payment';

  @override
  String get capabilitiesNameDocumentsPurchase => 'Close purchase requisitions';

  @override
  String get capabilitiesNameDocumentsCancel => 'Cancel documents in review';

  @override
  String get capabilitiesNameDocumentsExportPdf => 'Download document PDF';

  @override
  String get capabilitiesNameFilesUpload => 'Attach files';

  @override
  String get capabilitiesNameFilesDownload => 'Open and download files';

  @override
  String get capabilitiesNameReportsDashboards => 'Open dashboards';

  @override
  String get capabilitiesNameReportsExport => 'Export data (CSV)';

  @override
  String get capabilitiesNameVisibilityOtherFactories => 'See other factories';

  @override
  String get capabilitiesNameCommunicationModerate => 'Hide chat messages';

  @override
  String get capabilitiesNameCommunicationChat => 'Write in document chats';

  @override
  String get capabilitiesNameCommunicationDm => 'Send direct messages';

  @override
  String get capabilitiesNameCommunicationDmAnyone =>
      'Message anyone in scope, not only managers';

  @override
  String get capabilitiesNameCommunicationDmCrossSite =>
      'Message people in other factories';

  @override
  String get capabilitiesNameAdminAccess =>
      'Grant document types and factories';

  @override
  String get capabilitiesNameAdminUserRoles => 'Manage accounts and roles';

  @override
  String get capabilitiesNameAdminFactories => 'Manage factories';

  @override
  String get capabilitiesNameAdminDocumentTypes => 'Manage document types';

  @override
  String get capabilitiesNameAdminDelegations =>
      'Set up delegations for others';

  @override
  String get capabilitiesNameAdminAudit => 'Read the audit log';

  @override
  String get capabilitiesNameArchiveView => 'Open the archive';

  @override
  String get capabilitiesNameArchiveUpload => 'Upload to the archive';

  @override
  String get capabilitiesNameArchiveDelete => 'Delete archive records';

  @override
  String get capabilitiesNameArchiveManage =>
      'Set the archive rule and archive documents now';

  @override
  String get capabilitiesNameTrackingView =>
      'See where documents are and who holds them';

  @override
  String get capabilitiesNameArchiveCrossSearch =>
      'Find archive records by linked document number or supplier';

  @override
  String get capabilitiesNameTrackingPaper =>
      'Record who holds the paper original and where it is';

  @override
  String get archiveBulk => 'Create one record per file';

  @override
  String get archiveBulkHint =>
      'Each file becomes its own record, titled with the file name.';

  @override
  String archiveImportDone(String count) {
    return '$count records imported';
  }

  @override
  String archiveImportSummary(
    String created,
    String duplicates,
    String failed,
  ) {
    return 'Imported $created, duplicates skipped $duplicates, failed $failed';
  }

  @override
  String get archiveImportDuplicate => 'Already archived';

  @override
  String get save => 'Save';

  @override
  String get reqTitle => 'Access requests';

  @override
  String get reqSubtitle =>
      'People asking for roles, factories, document types or capabilities.';

  @override
  String get reqRequest => 'Request access';

  @override
  String get reqRequestTitle => 'Ask for access';

  @override
  String get reqReason => 'Why do you need it?';

  @override
  String get reqReasonHint => 'A short note for whoever answers.';

  @override
  String get reqRoles => 'Approval roles';

  @override
  String get reqTypes => 'Document types';

  @override
  String get reqSites => 'Factories';

  @override
  String get reqCaps => 'Capabilities';

  @override
  String get reqSend => 'Send request';

  @override
  String get reqSent => 'Request sent';

  @override
  String get reqPending => 'Waiting for an answer';

  @override
  String get reqCancel => 'Withdraw request';

  @override
  String get reqCancelled => 'Request withdrawn';

  @override
  String get reqApprove => 'Approve as asked';

  @override
  String get reqEdit => 'Edit and approve';

  @override
  String get reqReject => 'Reject';

  @override
  String get reqRejectTitle => 'Reject the request';

  @override
  String get reqNote => 'Note to the requester (optional)';

  @override
  String get reqApproved => 'Approved';

  @override
  String get reqRejected => 'Rejected';

  @override
  String get reqWithdrawn => 'Withdrawn';

  @override
  String get reqEmpty => 'No requests yet.';

  @override
  String get reqHistory => 'Earlier requests';

  @override
  String get reqAskedFor => 'Asked for';

  @override
  String get reqCurrent => 'Has today';

  @override
  String get reqNeedsTop =>
      'This request includes roles or capabilities. Only the CFO or GM can grant those.';

  @override
  String reqDecidedBy(String name) {
    return 'Answered by $name';
  }

  @override
  String get reqNothingChosen =>
      'Choose at least one role, factory, document type or capability';

  @override
  String get reqYourPending => 'Your request is waiting for an answer';

  @override
  String get navAccessRequests => 'Access requests';

  @override
  String evAccessRequestSubmitted(String sender) {
    return '$sender asked for access';
  }

  @override
  String evAccessRequestApproved(String note) {
    return 'Your access request was approved. $note';
  }

  @override
  String evAccessRequestRejected(String note) {
    return 'Your access request was rejected. $note';
  }

  @override
  String get capabilitiesNameDocumentsCreate => 'Create documents';

  @override
  String get capabilitiesNameDocumentsApprove => 'Act on approval steps';

  @override
  String get capabilitiesNameVisibilityPipeline => 'See the approval pipeline';

  @override
  String get capabilitiesNameDepartmentsViewOwn =>
      'See my own department\'s documents';

  @override
  String get capabilitiesNameDepartmentsViewSpecific =>
      'See chosen other departments';

  @override
  String get capabilitiesNameDepartmentsViewAll =>
      'See all departments in my factories';

  @override
  String get capabilitiesNameReportsViewSummary => 'Open the summary report';

  @override
  String get capabilitiesNameReportsDownloadSummary =>
      'Download the summary report';

  @override
  String get capabilitiesNameDocumentsViewCreator =>
      'See who created a document';

  @override
  String get capabilitiesNameDocumentsViewHandlers =>
      'See who handled each step';

  @override
  String get capabilitiesNameDocumentsEditAfterSubmit =>
      'Edit a document while in review';

  @override
  String get capabilitiesNameDocumentsDeleteDraft =>
      'Delete my draft documents';

  @override
  String get capabilitiesNameDocumentsCreateOnBehalf =>
      'Create a document on someone\'s behalf';

  @override
  String get capabilitiesNameDocumentsForward =>
      'Share a document with a colleague';

  @override
  String get capabilitiesNameFilesDownloadBulk =>
      'Download all files of a document at once';

  @override
  String get capabilitiesNameApprovalsReassign => 'Hand a step to a colleague';

  @override
  String get capabilitiesNameApprovalsBulkApprove =>
      'Approve several documents at once';

  @override
  String get capabilitiesNameArchiveDownload => 'Download archive files';

  @override
  String get capabilitiesNameTrackingTransfer => 'Hand over the paper original';

  @override
  String get capabilitiesNameTrackingCrossSite =>
      'Track paper in other factories';

  @override
  String get capabilitiesNameTrackingReminders =>
      'Send reminders to document holders';

  @override
  String get capabilitiesNameUsersViewDirectory => 'See the staff directory';

  @override
  String get capabilitiesNameSitesViewDirectory => 'See the factory list';

  @override
  String get capabilitiesNameUsersSuspend => 'Suspend or reactivate accounts';

  @override
  String get capabilitiesNameUsersResetPassword => 'Reset someone\'s password';

  @override
  String get capabilitiesNameSecuritySessions => 'End someone\'s sessions';

  @override
  String get capabilitiesNameSecurityOwnAudit => 'Read my own audit trail';

  @override
  String get capabilitiesNameSecurityBreakGlass =>
      'Emergency access to one document (reason required, logged)';

  @override
  String get capabilitiesNameCommunicationAnnounce => 'Send announcements';

  @override
  String get capabilitiesNameDelegationsSelfRequest => 'Ask for a delegation';

  @override
  String get gChoose => 'Choose a person';

  @override
  String get gPerson => 'Person';

  @override
  String get gSend => 'Send';

  @override
  String get gNote => 'Message';

  @override
  String get gDone => 'Done';

  @override
  String get gForward => 'Share';

  @override
  String get gForwardTitle => 'Share this document';

  @override
  String get gForwardBody =>
      'The person can open and read this document. They get a notice. Nothing else changes.';

  @override
  String get gForwarded => 'Shared';

  @override
  String get gReassign => 'Hand to colleague';

  @override
  String get gReassignTitle => 'Hand this step to a colleague';

  @override
  String get gReassignBody =>
      'Choose someone who can act on this step. They get a notice and the move is recorded.';

  @override
  String get gReassigned => 'Handed over';

  @override
  String get gDeleteDraft => 'Delete draft';

  @override
  String get gDeleteTitle => 'Delete this draft?';

  @override
  String get gDeleteBody => 'The draft is removed for good.';

  @override
  String get gDeleted => 'Draft deleted';

  @override
  String get gOnBehalf => 'Create on behalf of (optional)';

  @override
  String get gGlassTitle => 'Emergency access';

  @override
  String get gGlassBody =>
      'Open this document outside your normal scope. The reason is required, it is logged, and the CFO and GM are told at once.';

  @override
  String get gReason => 'Reason';

  @override
  String get gReasonHint => 'At least 10 characters';

  @override
  String get gGlassOpen => 'Open with emergency access';

  @override
  String get gGlassOpened => 'Emergency access logged';

  @override
  String get gTransfer => 'Hand over paper';

  @override
  String get gTransferTitle => 'Hand over the paper original';

  @override
  String get gTransferBody =>
      'The person becomes the recorded holder and gets a notice.';

  @override
  String get gTransferred => 'Paper handed over';

  @override
  String get gRemind => 'Remind holders';

  @override
  String gReminded(String count) {
    return 'Reminder sent to $count people';
  }

  @override
  String get gAnnounce => 'Announce';

  @override
  String get gAnnounceTitle => 'Send an announcement';

  @override
  String get gAudience => 'Audience';

  @override
  String get gAllCompany => 'Whole company';

  @override
  String get gAnnounceSubject => 'Subject';

  @override
  String gAnnounced(String count) {
    return 'Sent to $count people';
  }

  @override
  String get gRequestDelegation => 'Ask for a delegation';

  @override
  String get gRequestDelegationBody =>
      'The people who can set up delegations are told. Nothing is created until one of them does it.';

  @override
  String get gRequested => 'Request sent';

  @override
  String get gSuspend => 'Suspend';

  @override
  String get gReactivate => 'Reactivate';

  @override
  String get gResetPassword => 'Reset password';

  @override
  String get gEndSessions => 'End sessions';

  @override
  String get gSuspended => 'Suspended';

  @override
  String get gActive => 'Active';

  @override
  String gConfirmSuspend(String name) {
    return 'Suspend $name?';
  }

  @override
  String gConfirmReactivate(String name) {
    return 'Reactivate $name?';
  }

  @override
  String gConfirmReset(String name) {
    return 'Reset password for $name?';
  }

  @override
  String gConfirmSessions(String name) {
    return 'End all sessions for $name?';
  }

  @override
  String get gConfirmBodySuspend =>
      'They cannot sign in until you reactivate the account. Their sessions end now.';

  @override
  String get gConfirmBodyReactivate => 'They can sign in again.';

  @override
  String get gConfirmBodyReset =>
      'A temporary password is shown once. Their sessions end now.';

  @override
  String get gConfirmBodySessions =>
      'They are signed out everywhere and must sign in again.';

  @override
  String get gDownloadAll => 'Download all (zip)';

  @override
  String get gActivityTitle => 'My activity';

  @override
  String get gActivitySubtitle =>
      'What you did in the system. Only your own actions.';

  @override
  String get gTempPasswordTitle => 'Temporary password';

  @override
  String get gTempPasswordNote =>
      'Give this to the person now. It is shown only once.';

  @override
  String get gNavActivity => 'My activity';

  @override
  String get gBulkApprove => 'Approve selected';

  @override
  String get gCapDept => 'Department';

  @override
  String get gCapDuration => 'Duration';

  @override
  String get gDurNone => 'No end date';

  @override
  String get gDurDay => '1 day';

  @override
  String get gDurWeek => '1 week';

  @override
  String get gDurMonth => '30 days';

  @override
  String get gAllDepts => 'All departments';

  @override
  String get gNavUsersAdmin => 'Accounts';

  @override
  String get gDeptPick => 'Department (optional)';

  @override
  String evDraftCreatedForYou(String type) {
    return 'A $type draft was created for you';
  }

  @override
  String evDocumentForwarded(String type) {
    return 'A $type was shared with you';
  }

  @override
  String evDocumentReassigned(String type) {
    return 'A $type step was handed to you';
  }

  @override
  String evBreakGlass(String reason) {
    return 'Emergency access to a document: $reason';
  }

  @override
  String evAnnouncement(String title) {
    return '$title';
  }

  @override
  String evDelegationRequested(String from, String note) {
    return '$from asked for a delegation: $note';
  }

  @override
  String get evPaperTransferred => 'You now hold a paper original';

  @override
  String get capabilitiesExpiry => 'Grant lasts';

  @override
  String get capabilitiesDepartments => 'Departments this person can see';

  @override
  String get capabilitiesReadOnly => 'Read-only mode';

  @override
  String get capabilitiesReadOnlyHint =>
      'Turns every write action off for this account. Reading stays as it is.';

  @override
  String get capabilitiesReadOnlyOn => 'Make read-only';

  @override
  String get capabilitiesReadOnlyOff => 'Allow writing again';
}
