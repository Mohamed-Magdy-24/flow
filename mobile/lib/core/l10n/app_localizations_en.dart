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
  String get haveAccount => 'Already have an account? Sign in';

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
  String get twoFactorTitle => 'Two-step verification';

  @override
  String get twoFactorHint =>
      'Enter the 6-digit code from your authenticator app. Lost your phone? Enter a recovery code instead.';

  @override
  String get twoFactorCode => 'Verification code';

  @override
  String get twoFactorSubmit => 'Verify and sign in';

  @override
  String get twoFactorInvalid =>
      'That code is not right, or it has expired. Try the current code from your app.';

  @override
  String get twoFactorBack => 'Back to sign in';

  @override
  String get ssoSubmit => 'Sign in with single sign-on';

  @override
  String get ssoFailed =>
      'Single sign-on did not finish. Try again, or sign in with your email and password.';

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
  String get failed =>
      'The server refused this request without saying why. Nothing was saved; try again.';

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
  String quorumApprovers(String approved, String required) {
    return '$approved of $required approvers';
  }

  @override
  String quorumNeeded(String required) {
    return '$required approvers needed';
  }

  @override
  String get noHolder => 'Nobody holds it';

  @override
  String get onBehalf => 'on behalf of';

  @override
  String get paperHolder => 'Held by';

  @override
  String get paperLocation => 'Kept at';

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
  String get kindTransfer => 'Paper handed over';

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
      'The finance manager, the CFO, the GM or the Administrator gives you access. You can see and create only what your account has been granted.';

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
      'Give new accounts the document types and factories they need. Finance manager, CFO, GM and Administrator.';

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
      'Create factories and assign people to them. CFO and Administrator.';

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
      'Define each document, who may create it, its fields, attachments and the approval cycle. CFO, GM and Administrator.';

  @override
  String get docadminEnabled => 'Enabled';

  @override
  String get docadminDisabled => 'Disabled';

  @override
  String get docadminSteps => 'Approval cycle';

  @override
  String get docadminFields => 'Form fields';

  @override
  String get docadminInFlight => 'In review';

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
  String get docadminStandardCreatorHint =>
      'The standard role alone never grants creation: grant this type to each account on the access screen, or name a position role above.';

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
      'This request includes roles or capabilities. Only the CFO, the GM or the Administrator can grant those.';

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
  String get capabilitiesNameSecurityResetTwoFactor =>
      'Reset someone\'s two-step verification';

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

  @override
  String get accessEdit => 'Set access';

  @override
  String get accessId => 'ID';

  @override
  String get accessJoined => 'Registered';

  @override
  String get accessRoles => 'Approval roles (CFO, GM and Administrator)';

  @override
  String get accessRolesLocked =>
      'This account holds approval roles. Only the Administrator can change it.';

  @override
  String get accessStatus => 'Status';

  @override
  String get accessUser => 'User';

  @override
  String get accountLanguage => 'Language';

  @override
  String get accountMobile => 'Mobile app';

  @override
  String get accountMobileText =>
      'Sign in to the Flow mobile app with this email and password. Your ID, name, photo and permissions are the same there.';

  @override
  String get accountNotifications => 'Notification settings';

  @override
  String get accountNotificationsHint => 'Choose which events notify you.';

  @override
  String get accountOpenSettings => 'Open account settings';

  @override
  String get accountOtherDevice => 'Other device';

  @override
  String accountPendingText(Object id) {
    return 'Your Flow ID is $id. Send it to the finance manager so they can give you access to the document types and factory you need.';
  }

  @override
  String get accountPendingTitle => 'Your account has no permissions yet';

  @override
  String get accountPreferences => 'Preferences';

  @override
  String get accountSignatureBody =>
      'Draw or upload it once. Every approval you give carries it, stamped with your name and Flow ID, and it belongs to this account alone.';

  @override
  String get accountSignatureNone => 'No signature on your account yet.';

  @override
  String get accountSignatureOnFile =>
      'This is the signature your approvals carry.';

  @override
  String get accountSignatureRemove => 'Remove my signature';

  @override
  String get accountSignatureRemoved => 'Signature removed';

  @override
  String get accountSignatureSave => 'Save my signature';

  @override
  String get accountSignatureSaved => 'Signature saved';

  @override
  String get accountSignatureTitle => 'My signature';

  @override
  String get accountSignatureActivate => 'Use for approvals';

  @override
  String get accountSignatureActivateOnAdd => 'Make this my active signature';

  @override
  String get accountSignatureLabel => 'Name (optional)';

  @override
  String get accountSignatureLabelPlaceholder => 'e.g. Formal, Quick';

  @override
  String get accountSignatureNotActive => 'Not active';

  @override
  String get accountSignatureRename => 'Rename';

  @override
  String get accountSignatureReplace => 'Replace picture';

  @override
  String accountSignatureReplaceTitle(Object label) {
    return 'Replace $label';
  }

  @override
  String get actionsApprove => 'Approve';

  @override
  String get actionsApproveBody =>
      'It moves to the next stage and cannot be undone by you.';

  @override
  String get actionsApproveNeedsSignature =>
      'This stage needs your signature before it can be approved.';

  @override
  String get actionsApproveTitle => 'Approve this document?';

  @override
  String get actionsNotifyActionStale =>
      'This paper is no longer waiting for your decision, so nothing was approved or returned.';

  @override
  String get actionsCancel => 'Cancel document';

  @override
  String get actionsCancelBody =>
      'It stops moving through the pipeline and closes as cancelled. The creator is notified with your reason.';

  @override
  String get actionsCancelReason => 'Reason shown to the creator';

  @override
  String get actionsCancelTitle => 'Cancel this document?';

  @override
  String get actionsDone => 'Done';

  @override
  String get actionsDuplicate => 'Duplicate';

  @override
  String get actionsEdit => 'Edit';

  @override
  String get actionsExportPdf => 'Export PDF';

  @override
  String get actionsPay => 'Mark paid';

  @override
  String get actionsPayBody =>
      'Record the treasury disbursement reference. This cannot be undone.';

  @override
  String get actionsPayNote => 'Note';

  @override
  String get actionsPayReference => 'Payment reference';

  @override
  String get actionsPayTitle => 'Mark as paid';

  @override
  String get actionsPurchase => 'Mark purchased';

  @override
  String get actionsPurchaseBody =>
      'The requisition is bought and closed. You can add a note (supplier, reference).';

  @override
  String get actionsPurchaseNote => 'Purchasing note';

  @override
  String get actionsPurchaseTitle => 'Mark as purchased';

  @override
  String get actionsReceive => 'Mark as received';

  @override
  String get actionsRelay => 'Relay to creator';

  @override
  String get actionsRelayNote => 'Extra note for the creator';

  @override
  String get actionsRelayTitle => 'Relay this return';

  @override
  String get actionsReturn => 'Return';

  @override
  String get actionsReturnBody =>
      'Where should the paper go? Either way the reason is recorded and the person who receives it sees it.';

  @override
  String get actionsReturnComment => 'Comment for the creator';

  @override
  String get actionsReturnHint => 'Required. 10 to 2000 characters.';

  @override
  String get actionsReturnTitle => 'Return this document';

  @override
  String get actionsReturnToWriter => 'Return to the writer';

  @override
  String get actionsSendToAdmin => 'Send to admin';

  @override
  String get actionsSignature => 'Your signature';

  @override
  String get actionsSignatureClear => 'Clear';

  @override
  String get actionsSignatureDraw => 'Draw';

  @override
  String get actionsSignatureHint =>
      'Draw with the mouse or a finger, or upload a PNG or JPEG picture.';

  @override
  String actionsSignatureOnFile(Object id, Object name) {
    return 'Your signature on file, $name ($id), is applied to this approval.';
  }

  @override
  String get actionsSignatureSaveFirst =>
      'Draw it once here: it is saved to your account and signs every approval after this one.';

  @override
  String get actionsSignatureTooLarge =>
      'That picture is too large. Use one under 500 KB.';

  @override
  String get actionsSignatureType =>
      'A signature has to be a PNG or JPEG picture.';

  @override
  String get actionsSignatureUpload => 'Upload a picture';

  @override
  String get actionsSubmit => 'Submit';

  @override
  String get actionsWithdraw => 'Withdraw';

  @override
  String get actionsWithdrawBody =>
      'It will be cancelled and its number, if any, is not reused.';

  @override
  String get actionsWithdrawTitle => 'Withdraw this document?';

  @override
  String get appCopyright => '© Flow 2026';

  @override
  String appDeskTagline(Object site) {
    return 'Approval desk · $site';
  }

  @override
  String get appDeskTaglineAll => 'Approval desk · All factories';

  @override
  String get appNote => 'The approval desk for every factory and department.';

  @override
  String get appTagline => 'Every document, from request to approval';

  @override
  String get approvalsApproveSelected => 'Approve selected';

  @override
  String get approvalsBulkBody =>
      'Each document is validated on its own. Anything already actioned by someone else is skipped and reported.';

  @override
  String approvalsBulkDoneFew(Object count) {
    return 'Approved $count documents';
  }

  @override
  String approvalsBulkDoneMany(Object count) {
    return 'Approved $count documents';
  }

  @override
  String approvalsBulkDoneOne(Object count) {
    return 'Approved $count document';
  }

  @override
  String approvalsBulkDoneOther(Object count) {
    return 'Approved $count documents';
  }

  @override
  String approvalsBulkDoneTwo(Object count) {
    return 'Approved $count documents';
  }

  @override
  String approvalsBulkDoneZero(Object count) {
    return 'Approved $count documents';
  }

  @override
  String approvalsBulkFailedFew(Object count) {
    return '$count documents could not be approved (already actioned or changed)';
  }

  @override
  String approvalsBulkFailedMany(Object count) {
    return '$count documents could not be approved (already actioned or changed)';
  }

  @override
  String approvalsBulkFailedOne(Object count) {
    return '$count document could not be approved (already actioned or changed)';
  }

  @override
  String approvalsBulkFailedOther(Object count) {
    return '$count documents could not be approved (already actioned or changed)';
  }

  @override
  String approvalsBulkFailedTwo(Object count) {
    return '$count documents could not be approved (already actioned or changed)';
  }

  @override
  String approvalsBulkFailedZero(Object count) {
    return '$count documents could not be approved (already actioned or changed)';
  }

  @override
  String get approvalsBulkSignature =>
      'Each paper listed here takes your account signature when you approve it.';

  @override
  String approvalsBulkTitleFew(Object count) {
    return 'Approve $count documents?';
  }

  @override
  String approvalsBulkTitleMany(Object count) {
    return 'Approve $count documents?';
  }

  @override
  String approvalsBulkTitleOne(Object count) {
    return 'Approve $count document?';
  }

  @override
  String approvalsBulkTitleOther(Object count) {
    return 'Approve $count documents?';
  }

  @override
  String approvalsBulkTitleTwo(Object count) {
    return 'Approve $count documents?';
  }

  @override
  String approvalsBulkTitleZero(Object count) {
    return 'Approve $count documents?';
  }

  @override
  String get approvalsClearSelection => 'Clear';

  @override
  String approvalsDueIn(Object age) {
    return 'Due in $age';
  }

  @override
  String get approvalsEmpty => 'Nothing is waiting for you.';

  @override
  String get approvalsFinalNote =>
      'Documents that cleared every stage land here and move on to payment.';

  @override
  String get approvalsList => 'List';

  @override
  String get approvalsNoDocs => 'No documents';

  @override
  String get approvalsNoNumberYet => 'No number yet';

  @override
  String get approvalsOnBehalf => 'On behalf of';

  @override
  String get approvalsOpen => 'Open';

  @override
  String approvalsOverdue(Object age) {
    return 'Overdue · $age';
  }

  @override
  String approvalsPastDue(Object age) {
    return 'Past due by $age';
  }

  @override
  String get approvalsPipeline => 'Pipeline';

  @override
  String get approvalsReadyToPay => 'Ready for payment';

  @override
  String get approvalsRelayTag => 'Needs relay';

  @override
  String get approvalsReturnedToRelay => 'Returned to you to relay';

  @override
  String get approvalsReturnedToRelayNote =>
      'An approver sent these back. They are waiting on you to send them on to the department that raised them.';

  @override
  String get approvalsSelectAll => 'Select all on this page';

  @override
  String get approvalsSelectRow => 'Select document';

  @override
  String approvalsSelectedFew(Object count) {
    return '$count selected';
  }

  @override
  String approvalsSelectedMany(Object count) {
    return '$count selected';
  }

  @override
  String approvalsSelectedOne(Object count) {
    return '$count selected';
  }

  @override
  String approvalsSelectedOther(Object count) {
    return '$count selected';
  }

  @override
  String approvalsSelectedTwo(Object count) {
    return '$count selected';
  }

  @override
  String approvalsSelectedZero(Object count) {
    return '$count selected';
  }

  @override
  String approvalsStepOf(Object n, Object total) {
    return 'Step $n of $total';
  }

  @override
  String get approvalsSubtitle =>
      'Documents waiting for your decision, oldest first.';

  @override
  String get approvalsTitle => 'Approvals';

  @override
  String get approvalsViewApproved => 'View approved';

  @override
  String approvalsWaiting(Object age) {
    return 'Waiting $age';
  }

  @override
  String get archiveAlreadyFiled => 'This document is already in the archive';

  @override
  String get archiveCreated => 'Record added';

  @override
  String get archiveDay => 'Day';

  @override
  String get archiveDuplicate => 'This exact file is already archived.';

  @override
  String get archiveEmptyHint =>
      'Upload the old files and they become searchable here.';

  @override
  String archiveFileCountFew(Object count) {
    return '$count files';
  }

  @override
  String archiveFileCountMany(Object count) {
    return '$count files';
  }

  @override
  String archiveFileCountOne(Object count) {
    return '$count file';
  }

  @override
  String archiveFileCountOther(Object count) {
    return '$count files';
  }

  @override
  String archiveFileCountTwo(Object count) {
    return '$count files';
  }

  @override
  String archiveFileCountZero(Object count) {
    return '$count files';
  }

  @override
  String get archiveFileNow => 'Archive now';

  @override
  String get archiveFiledNow => 'Document archived';

  @override
  String get archiveMonth => 'Month';

  @override
  String get archiveOpenFiles => 'files';

  @override
  String get archiveRelatedRecords => 'Related archive records';

  @override
  String get archiveTypePlaceholder => 'Type, for example CDV';

  @override
  String get archiveYear => 'Year';

  @override
  String get archiveZipHint =>
      'A zip file is imported as one record per file. Add a manifest.csv (file, title, reference, date, notes) to set details per file; otherwise the file name is the title and the date above applies.';

  @override
  String get attachmentsDownload => 'Download';

  @override
  String get attachmentsEmpty =>
      'No attachments yet. Upload receipts, quotations or specifications.';

  @override
  String get attachmentsUpload => 'Upload';

  @override
  String get attachmentsUploaded => 'File uploaded';

  @override
  String get auditColAction => 'Action';

  @override
  String get auditColDetails => 'Details';

  @override
  String get auditColDocument => 'Document';

  @override
  String get auditColEntity => 'Entity';

  @override
  String get auditColUser => 'User';

  @override
  String get auditColWhen => 'When';

  @override
  String get auditFieldActive => 'Active';

  @override
  String get auditFieldAmount => 'Amount';

  @override
  String get auditFieldByteSize => 'Size (bytes)';

  @override
  String get auditFieldCode => 'Code';

  @override
  String get auditFieldComment => 'Comment';

  @override
  String get auditFieldCurrency => 'Currency';

  @override
  String get auditFieldDelegateName => 'Delegate';

  @override
  String get auditFieldDelegatorName => 'Delegator';

  @override
  String get auditFieldDocDate => 'Date';

  @override
  String get auditFieldDocType => 'Type';

  @override
  String get auditFieldDocumentNumber => 'Document';

  @override
  String get auditFieldEmail => 'Email';

  @override
  String get auditFieldEndsAt => 'Until';

  @override
  String get auditFieldFields => 'Changed fields';

  @override
  String get auditFieldFileName => 'File';

  @override
  String get auditFieldFilename => 'File';

  @override
  String get auditFieldHolder => 'Held by';

  @override
  String get auditFieldLocale => 'Language';

  @override
  String get auditFieldLocation => 'Kept at';

  @override
  String get auditFieldName => 'Name';

  @override
  String get auditFieldReason => 'Reason';

  @override
  String get auditFieldRefNo => 'Reference';

  @override
  String get auditFieldReference => 'Reference';

  @override
  String get auditFieldRevision => 'Revision';

  @override
  String get auditFieldRole => 'Role';

  @override
  String get auditFieldRoles => 'Roles';

  @override
  String get auditFieldSites => 'Factories';

  @override
  String get auditFieldStartsAt => 'From';

  @override
  String get auditFieldStatus => 'Status';

  @override
  String get auditFieldStep => 'Stage';

  @override
  String get auditFieldSummary => 'Summary';

  @override
  String get auditFieldTitle => 'Title';

  @override
  String get auditFieldTypeCode => 'Type';

  @override
  String get auditFieldVersion => 'Version';

  @override
  String get auditUserFilter => 'Filter by user (name or email)';

  @override
  String get authAccessPending =>
      'Access pending. Ask the finance manager or the Administrator to assign you to a factory.';

  @override
  String get authEmail => 'Email';

  @override
  String get authInvalid => 'Email or password is incorrect.';

  @override
  String get authLocked => 'Too many attempts. Try again later.';

  @override
  String get authPassword => 'Password';

  @override
  String get authRememberMe => 'Remember me on this device';

  @override
  String get authSubmit => 'Sign in';

  @override
  String get authTitle => 'Sign in to Flow';

  @override
  String automationCountOne(Object cycles, Object links, Object types) {
    return '$types document types, $cycles cycles, $links paper raised by a stage';
  }

  @override
  String automationCountOther(Object cycles, Object links, Object types) {
    return '$types document types, $cycles cycles, $links papers raised by a stage';
  }

  @override
  String get automationCycle => 'Cycle';

  @override
  String get automationEmpty =>
      'Nothing is configured yet. Create a document type and a cycle, and they appear here.';

  @override
  String get automationSubtitle =>
      'Everything you built: every document type, every cycle, and every link between them. Open any card to work on it.';

  @override
  String get automationTitle => 'Automation';

  @override
  String get automationType => 'Document type';

  @override
  String get budgetsAllocated => 'Allocated';

  @override
  String get budgetsClearLimit => 'Clear limit';

  @override
  String get budgetsEdit => 'Set allocation';

  @override
  String get budgetsEditableHint =>
      'Set what each department may spend per document type. Clearing an amount removes its limit.';

  @override
  String get budgetsInvalidAmount =>
      'Enter an amount of zero or more, or leave it empty for no limit.';

  @override
  String get budgetsConsumed => 'Committed';

  @override
  String get budgetsEmpty => 'No budget lines for this year yet';

  @override
  String get budgetsEmptyHint =>
      'Set an amount on a department and type to start tracking it.';

  @override
  String get budgetsNextYear => 'Next year';

  @override
  String get budgetsNotSet => 'Not set';

  @override
  String get budgetsPreviousYear => 'Previous year';

  @override
  String get budgetsRemaining => 'Remaining';

  @override
  String get budgetsSaved => 'Budget saved';

  @override
  String budgetsSetAllocated(Object type) {
    return 'Allocated amount for $type';
  }

  @override
  String get budgetsSpent => 'Paid out';

  @override
  String get budgetsSubtitle =>
      'What each department may spend per document type, and what it has used.';

  @override
  String get budgetsTitle => 'Department budgets';

  @override
  String get canvasAction => 'Action';

  @override
  String get canvasAdd => 'Add';

  @override
  String get canvasAddSpawn => 'Add a paper';

  @override
  String get canvasAttachmentHint =>
      'Each file the requester adds opens another slot.';

  @override
  String get canvasAttachmentsLabel => 'Attachments';

  @override
  String get canvasBranchFalse => 'Otherwise';

  @override
  String get canvasBranchTrue => 'Condition met';

  @override
  String get canvasBranchFull =>
      'This stage already has both sides of its decision drawn. Remove one edge before adding another.';

  @override
  String get canvasBranchNone => 'Nowhere';

  @override
  String get canvasCancelConnect => 'Cancel';

  @override
  String get canvasCondition => 'Branch on the paper';

  @override
  String get canvasConditionAdd => 'Add a branch';

  @override
  String get canvasConditionField => 'Field';

  @override
  String get canvasConditionFieldHint =>
      'amount, or the key of one of the type’s fields';

  @override
  String get canvasConditionOp => 'Is';

  @override
  String get canvasConditionRemove => 'Remove the branch';

  @override
  String get canvasConditionValue => 'Value';

  @override
  String get canvasConnect => 'Connect';

  @override
  String get canvasConnectHint => 'Now pick the card this one leads to.';

  @override
  String get canvasCycle => 'Approval cycle';

  @override
  String get canvasCycleLabel => 'Approval cycle';

  @override
  String get canvasCycles => 'Approval cycles';

  @override
  String get canvasCyclesSubtitle =>
      'Each cycle is the paper\'s route through people. Drag the cards, connect them, and the approvals run in that order.';

  @override
  String get canvasCyclesTitle => 'Approval cycles';

  @override
  String get canvasDelete => 'Delete';

  @override
  String get canvasDeleteEdge => 'Delete this link';

  @override
  String get canvasDiscard => 'You have unsaved changes. Discard them?';

  @override
  String get canvasEmpty => 'Add a card to start.';

  @override
  String canvasFieldCount(Object count) {
    return '$count fields';
  }

  @override
  String get canvasFieldsLabel => 'Form fields';

  @override
  String get canvasFit => 'Fit';

  @override
  String get canvasKindAction => 'Action';

  @override
  String get canvasKindApproval => 'Approval';

  @override
  String get canvasKindAttachment => 'Attachments';

  @override
  String get canvasKindCycleLink => 'Cycle';

  @override
  String get canvasKindFieldGroup => 'Fields';

  @override
  String get canvasKindTrigger => 'Trigger';

  @override
  String get canvasLabel => 'Name';

  @override
  String canvasMinCount(Object count) {
    return 'at least $count';
  }

  @override
  String get canvasNoCycle => 'No cycle';

  @override
  String get canvasNoOwner => 'Nobody yet';

  @override
  String get canvasOpContains => 'contains';

  @override
  String get canvasOpEq => 'equal to';

  @override
  String get canvasOpGt => 'greater than';

  @override
  String get canvasOpGte => 'at least';

  @override
  String get canvasOpLt => 'less than';

  @override
  String get canvasOpLte => 'at most';

  @override
  String get canvasOpNeq => 'not equal to';

  @override
  String get canvasOpen => 'Canvas view';

  @override
  String get canvasOwnerRole => 'Who handles it';

  @override
  String get canvasRejoin => 'Both sides meet here';

  @override
  String get canvasRequired => 'Required';

  @override
  String get canvasReturnTo => 'A rejection goes to';

  @override
  String get canvasSave => 'Save canvas';

  @override
  String get canvasSaved => 'Canvas saved';

  @override
  String get canvasSavedShort => 'Saved';

  @override
  String get canvasSpawnNone => 'None';

  @override
  String get canvasSpawnRequired => 'Required before this paper can close';

  @override
  String get canvasSpawnType => 'Document type';

  @override
  String get canvasSpawns => 'Papers this node raises';

  @override
  String canvasStageCount(Object count) {
    return '$count stages';
  }

  @override
  String canvasStageNo(Object n) {
    return 'Stage $n';
  }

  @override
  String get canvasSuperseded => 'Older version';

  @override
  String get canvasTidy => 'Tidy';

  @override
  String get canvasTriggerLabel => 'Paper raised';

  @override
  String get canvasTypeHint =>
      'Saving this canvas updates the form and the cycle the requester sees.';

  @override
  String get canvasTypeSubtitle =>
      'What the document carries: its fields, its attachments and the cycle it walks.';

  @override
  String get canvasTypeTitle => 'Paper canvas';

  @override
  String get canvasWhoPrints => 'Who may print this paper';

  @override
  String get canvasWhoPrintsHint =>
      'Printing is granted per person on Paper permissions.';

  @override
  String get canvasZoomIn => 'Zoom in';

  @override
  String get canvasZoomOut => 'Zoom out';

  @override
  String capabilitiesExpiresOn(Object date) {
    return 'until $date';
  }

  @override
  String get capabilitiesExpiryDay => '1 day';

  @override
  String get capabilitiesExpiryMonth => '30 days';

  @override
  String get capabilitiesExpiryNone => 'Until removed';

  @override
  String get capabilitiesExpiryWeek => '7 days';

  @override
  String get chatEdited => 'edited';

  @override
  String get chatEmpty =>
      'No messages yet. Start the conversation about this document.';

  @override
  String get chatPlaceholder => 'Write a message';

  @override
  String get chatSend => 'Send';

  @override
  String get commonActive => 'Active';

  @override
  String get commonAdd => 'Add';

  @override
  String get commonAll => 'All';

  @override
  String get commonAmount => 'Amount';

  @override
  String get commonBackHome => 'Back to home';

  @override
  String get commonCancel => 'Cancel';

  @override
  String get commonChoose => 'Choose…';

  @override
  String get commonClose => 'Close';

  @override
  String get commonCode => 'Code';

  @override
  String get commonConfirm => 'Confirm';

  @override
  String get commonCreate => 'Create';

  @override
  String get commonCreator => 'Created by';

  @override
  String get commonCurrency => 'Currency';

  @override
  String get commonDelete => 'Delete';

  @override
  String get commonDraftNumber => 'Draft';

  @override
  String get commonError => 'Something went wrong. Try again.';

  @override
  String get commonFactory => 'Factory';

  @override
  String get commonHidePassword => 'Hide password';

  @override
  String get commonHolder => 'Waiting for';

  @override
  String get commonInactive => 'Inactive';

  @override
  String get commonLoading => 'Loading';

  @override
  String get commonName => 'Name';

  @override
  String get commonNext => 'Next';

  @override
  String get commonNo => 'No';

  @override
  String get commonNoAccessPage => 'You do not have access to this page.';

  @override
  String get commonNone => 'None';

  @override
  String get commonNumber => 'Number';

  @override
  String get commonRequired => 'Required';

  @override
  String get commonOptional => 'Optional';

  @override
  String commonPageSummary(Object from, Object to, Object total) {
    return '$from to $to of $total';
  }

  @override
  String get commonPrevious => 'Previous';

  @override
  String get commonRetry => 'Try again';

  @override
  String get commonSave => 'Save';

  @override
  String get commonSearch => 'Search';

  @override
  String get commonShowPassword => 'Show password';

  @override
  String get commonStatus => 'Status';

  @override
  String commonStep(Object step) {
    return 'Stage $step';
  }

  @override
  String get commonSummary => 'Summary';

  @override
  String get commonType => 'Type';

  @override
  String get commonUpdated => 'Updated';

  @override
  String get commonVersion => 'Version';

  @override
  String get commonYes => 'Yes';

  @override
  String get configTransferAccountsBody =>
      'A configuration file carries no passwords, so these accounts were created disabled. Set a password for each of them, then enable the account.';

  @override
  String get configTransferAccountsTitle =>
      'Accounts created without a password';

  @override
  String get configTransferActor => 'By';

  @override
  String get configTransferApplied => 'Configuration imported';

  @override
  String get configTransferAppliedBody =>
      'The import has been applied and recorded in the audit log.';

  @override
  String get configTransferAppliedTitle => 'What this import changed';

  @override
  String get configTransferApplyAction => 'Apply this import';

  @override
  String get configTransferApplying => 'Applying…';

  @override
  String get configTransferChecking => 'Checking the file…';

  @override
  String get configTransferChecksum => 'File checksum';

  @override
  String get configTransferChooseFile => 'Configuration file';

  @override
  String configTransferChosen(Object name) {
    return 'Chosen file: $name';
  }

  @override
  String get configTransferCreated => 'Created';

  @override
  String get configTransferEntitiesAccess => 'Grants and permissions';

  @override
  String get configTransferEntitiesArchivePolicy => 'Archive policy';

  @override
  String get configTransferEntitiesAutomation => 'Automations';

  @override
  String get configTransferEntitiesEtaTaxCode => 'ETA tax codes';

  @override
  String get configTransferEntitiesAccount => 'Accounts';

  @override
  String get configTransferEntitiesBudget => 'Budgets';

  @override
  String get configTransferEntitiesCycle => 'Cycles';

  @override
  String get configTransferEntitiesDepartment => 'Departments';

  @override
  String get configTransferEntitiesDocumentType => 'Document types';

  @override
  String get configTransferEntitiesFactory => 'Factories';

  @override
  String get configTransferEntitiesRole => 'Role definitions';

  @override
  String get configTransferEntitiesPaperPermission => 'Paper permissions';

  @override
  String get configTransferEntitiesDelegation => 'Delegations';

  @override
  String get configTransferEntitiesAccessRule => 'Access rules';

  @override
  String get configTransferEntitiesRecurringPaper => 'Recurring papers';

  @override
  String get configTransferEntitiesSavedFilter => 'Saved filters';

  @override
  String get configTransferEntity => 'Setting';

  @override
  String get configTransferExportAction => 'Export configuration';

  @override
  String get configTransferExportBody =>
      'Downloads one JSON file with every setting: factories, departments and their managers, cycles and their stages, document types with their fields and status lists, active accounts with their roles, factories, document types and permissions, the department budgets, the ETA tax codes, the role definitions with their capability bundles, the paper permissions each person holds, the live delegations, the manual access rules, the recurring papers, the saved filters, the outbound destinations (they land pending approval), the separation-of-duties rules and the notification quiet hours and mutes. It carries no passwords and no documents.';

  @override
  String get configTransferExportTitle => 'Export';

  @override
  String get canvasKindSign => 'Signature';

  @override
  String get canvasKindReview => 'Review';

  @override
  String get canvasOutcomeTrue => 'If approved, goes to';

  @override
  String get canvasOutcomeFalse => 'If returned, goes to';

  @override
  String get canvasPaper => 'The paper this card raises';

  @override
  String get canvasChoosePaper => 'Choose a paper';

  @override
  String get canvasNoPapers =>
      'You have not made a paper type yet, so there is nothing to raise.';

  @override
  String get canvasKindPaper => 'Paper';

  @override
  String get canvasPaperUnusedSide =>
      'This card came from a call-paper card: only the approved side is used, and the other line is left as it was drawn.';

  @override
  String get configTransferExported => 'Configuration exported';

  @override
  String get configTransferExporting => 'Exporting…';

  @override
  String get configTransferHistoryEmpty =>
      'No configuration file has been moved yet.';

  @override
  String get configTransferHistoryTitle => 'Recent transfers';

  @override
  String get configTransferImportBody =>
      'Choose a configuration file. It is checked first: nothing is written until you confirm the change set it shows.';

  @override
  String get configTransferImportTitle => 'Import';

  @override
  String get configTransferKind => 'Direction';

  @override
  String get configTransferKindsExport => 'Export';

  @override
  String get configTransferKindsImport => 'Import';

  @override
  String get configTransferNotJson => 'That file is not JSON.';

  @override
  String get configTransferPreviewBody =>
      'Nothing has been written yet. This is the change set the import would apply.';

  @override
  String get configTransferPreviewTitle => 'What this import would change';

  @override
  String configTransferShowAll(Object count) {
    return 'Show all ($count)';
  }

  @override
  String get configTransferShowLess => 'Show fewer';

  @override
  String get configTransferSkipped => 'Skipped';

  @override
  String get configTransferStatusesApplied => 'Applied';

  @override
  String get configTransferStatusesFailed => 'Failed';

  @override
  String get configTransferStatusesPreview => 'Preview';

  @override
  String get configTransferSubtitle =>
      'Move the whole configuration, from document types and cycles to accounts, factories and budgets, as one file.';

  @override
  String get configTransferTitle => 'Configuration import and export';

  @override
  String get configTransferUnchanged => 'Unchanged';

  @override
  String get configTransferUpdated => 'Updated';

  @override
  String get configTransferWarningsTitle => 'What was skipped, and why';

  @override
  String get configTransferWhen => 'When';

  @override
  String get dashboardAvgByStage => 'Avg approval time by stage';

  @override
  String get dashboardByDepartment => 'By department';

  @override
  String get dashboardByMonth => 'Submitted per month';

  @override
  String get dashboardByType => 'By document type';

  @override
  String get dashboardEmpty => 'Nothing to show yet.';

  @override
  String get dashboardExport => 'Export';

  @override
  String dashboardHoursValue(Object hours) {
    return '${hours}h';
  }

  @override
  String get dashboardKpiAvgDecision => 'Avg decision time';

  @override
  String get dashboardKpiAvgDecisionNote => 'per step, decided steps';

  @override
  String get dashboardKpiPending => 'Waiting for a decision';

  @override
  String get dashboardKpiPendingNote => 'across all stages';

  @override
  String get dashboardKpiReturned => 'Returned rate';

  @override
  String get dashboardKpiReturnedNote => 'of submitted documents';

  @override
  String get dashboardKpiSubmitted => 'Submitted';

  @override
  String get dashboardKpiSubmittedNote => 'last 6 months';

  @override
  String get dashboardKpiTotal => 'Total documents';

  @override
  String get dashboardKpiTotalNote => 'across your scope';

  @override
  String get dashboardLessThanHour => '<1h';

  @override
  String get dashboardMeasureAmount => 'Amount';

  @override
  String get dashboardMeasureCount => 'Count';

  @override
  String get dashboardPendingByStage => 'Pending by stage';

  @override
  String dashboardReturnedNote(Object returned, Object submitted) {
    return '$returned of $submitted submitted documents were returned at least once.';
  }

  @override
  String get dashboardReturnedRate => 'Returned rate';

  @override
  String get dashboardStage => 'Stage';

  @override
  String get dashboardSubtitle =>
      'Documents across your scope, aggregated every five minutes.';

  @override
  String get delegationEmpty =>
      'No delegations yet. Create one when a manager will be away.';

  @override
  String get delegationWindow => 'Period';

  @override
  String detailActingOnBehalf(Object name) {
    return 'Acting on behalf of $name';
  }

  @override
  String get detailColumnsAction => 'Action';

  @override
  String get detailColumnsBy => 'By';

  @override
  String get detailColumnsComment => 'Comment';

  @override
  String get detailColumnsDecision => 'Decision';

  @override
  String get detailColumnsReason => 'Reason';

  @override
  String get detailColumnsSignature => 'Signature';

  @override
  String get detailColumnsStage => 'Stage';

  @override
  String get detailColumnsWhen => 'When';

  @override
  String get detailCreatedAt => 'Created';

  @override
  String detailCreatedBy(Object name) {
    return 'Created by $name';
  }

  @override
  String get detailDecisionApproved => 'Approved';

  @override
  String get detailDecisionReturned => 'Returned';

  @override
  String get detailHandoverEmpty => 'No movements yet.';

  @override
  String detailInStage(Object role, Object step) {
    return 'At stage $step: $role';
  }

  @override
  String get detailKindApprove => 'Approved';

  @override
  String get detailKindCancel => 'Cancelled';

  @override
  String get detailKindPay => 'Paid';

  @override
  String get detailKindPurchase => 'Purchased';

  @override
  String get detailKindReceive => 'Received';

  @override
  String get detailKindRelay => 'Relayed to creator';

  @override
  String get detailKindReturn => 'Returned';

  @override
  String get detailKindSubmit => 'Submitted';

  @override
  String get detailKindWithdraw => 'Withdrawn';

  @override
  String get detailNameSep => ', ';

  @override
  String get detailNoHolder => 'No one currently holds this role';

  @override
  String get detailNotSigned => 'No signature';

  @override
  String detailOnBehalfOf(Object name) {
    return 'on behalf of $name';
  }

  @override
  String get detailOverview => 'Overview';

  @override
  String get detailPaidAt => 'Paid at';

  @override
  String get detailPaidBy => 'Paid by';

  @override
  String get detailPendingDecision => 'Pending';

  @override
  String detailReturnDueAt(Object date) {
    return 'Fix it and send it back by $date.';
  }

  @override
  String detailReturnOverdue(Object hours) {
    return 'This paper was due back $hours hours ago and is still with you.';
  }

  @override
  String get detailReturnedBanner => 'Returned with this comment';

  @override
  String detailRevision(Object revision) {
    return 'Version $revision';
  }

  @override
  String get detailSignature => 'Signature';

  @override
  String get detailStage => 'Stage';

  @override
  String detailStageDueAt(Object date) {
    return 'Due $date';
  }

  @override
  String detailStageOverdue(Object hours) {
    return 'Past its date by $hours hours';
  }

  @override
  String get detailStatusList => 'Where this paper stands';

  @override
  String get detailStatusNow => 'Status now';

  @override
  String get detailTabsAttachments => 'Attachments';

  @override
  String get detailTabsChat => 'Chat';

  @override
  String get detailTabsDetails => 'Details';

  @override
  String get detailTabsFlow => 'Flow';

  @override
  String get detailTabsHandover => 'Handover';

  @override
  String get detailTabsTimeline => 'Timeline';

  @override
  String get detailTimelineEmpty => 'No decisions yet.';

  @override
  String get detailWaiting => 'Waiting';

  @override
  String detailWaitingFor(Object names) {
    return 'Waiting for $names';
  }

  @override
  String get detailWaitingRelay =>
      'Waiting for Accounts Admin to relay this return to the creator.';

  @override
  String detailWithPeople(Object names) {
    return 'With: $names';
  }

  @override
  String get docTypesCDV => 'Cash Disbursement Voucher';

  @override
  String get docTypesPCV => 'Petty Cash Voucher';

  @override
  String get docTypesPR => 'Purchase Requisition';

  @override
  String get docadminAllowSelfPayment => 'May the approver also pay?';

  @override
  String get docadminAllowSelfPaymentHint =>
      'When off, someone who approved a stage cannot record the payment of the same document. The CFO, the GM or the Administrator sets this per document type.';

  @override
  String docadminAttachmentsNeededOne(Object count) {
    return 'Attach at least $count file before you submit.';
  }

  @override
  String docadminAttachmentsNeededOther(Object count) {
    return 'Attach at least $count files before you submit.';
  }

  @override
  String get docadminDemo => 'Demo, not a real form';

  @override
  String docadminNeedsAttachmentsOne(Object count) {
    return 'This type needs $count attachment. Save the draft, attach the file on the document page, then submit.';
  }

  @override
  String docadminNeedsAttachmentsOther(Object count) {
    return 'This type needs $count attachments. Save the draft, attach the files on the document page, then submit.';
  }

  @override
  String get docadminRequiresSignature => 'Every approval needs a signature';

  @override
  String get docadminRequiresSignatureHint =>
      'When on, every stage of the cycle asks its approver for a signature.';

  @override
  String get docadminReturnAccountsAdmin => 'Accounts Admin, then the writer';

  @override
  String get docadminReturnCreator => 'The person who wrote it';

  @override
  String get docadminReturnTo => 'A return goes to';

  @override
  String get docadminStageSignature => 'Signature needed';

  @override
  String get docadminStatusOrder => 'Order';

  @override
  String get docadminStatuses => 'Status list everyone sees';

  @override
  String get docadminStatusesHint =>
      'Rename the statuses and put them in the order people read them. Every status stays in the list.';

  @override
  String get documentsAllTitle => 'All Documents';

  @override
  String get documentsChooseFactory => 'Factory';

  @override
  String get documentsChooseType => 'Document type';

  @override
  String get documentsEmpty => 'No documents match these filters.';

  @override
  String get documentsEmptyHint => 'Create a document or change the filters.';

  @override
  String get documentsFilterDeleted => 'Filter deleted';

  @override
  String get documentsFilterName => 'Filter name';

  @override
  String get documentsFilterSaved => 'Filter saved';

  @override
  String documentsFormCode(Object code) {
    return 'Form $code';
  }

  @override
  String get documentsMineTitle => 'My Documents';

  @override
  String get documentsNewTitle => 'New Document';

  @override
  String get documentsNoTypes => 'Your roles cannot create documents.';

  @override
  String get documentsSaveAndSubmit => 'Save and submit';

  @override
  String get documentsSaveDraft => 'Save draft';

  @override
  String get documentsSaveFilter => 'Save filter';

  @override
  String get documentsSaveFilterTitle => 'Save current filters';

  @override
  String get documentsSavedFilters => 'Saved filters';

  @override
  String get documentsSavedFiltersPlaceholder => 'Apply a saved filter';

  @override
  String get documentsSearchPlaceholder => 'Number or summary';

  @override
  String get documentsSortLabel => 'Sort';

  @override
  String get documentsSortUpdated => 'Recently updated';

  @override
  String get documentsSortWaiting => 'Waiting longest';

  @override
  String get errorsConflict =>
      'This document changed while you were looking at it. Reloaded the latest version.';

  @override
  String get errorsDetailBulkNothing =>
      'None of the selected papers could be approved.';

  @override
  String get errorsDetailHasParent =>
      'This paper was raised by another paper and already carries its number. Withdraw it instead of deleting it.';

  @override
  String get errorsDetailNoApproval =>
      'A cycle needs at least one approval stage.';

  @override
  String errorsDetailManagerUnset(String stage) {
    return 'Stage $stage would reach nobody: the creator’s department has no manager. Ask a GM or CFO to assign one.';
  }

  @override
  String errorsDetailHolderRuleAmount(
    String stage,
    String amount,
    String rule,
  ) {
    return 'Stage $stage would reach nobody: the only holder cannot approve $amount under the rule \"$rule\". Ask a GM or CFO to review the rule or name another eligible holder.';
  }

  @override
  String errorsDetailHoldersRuleAmount(
    String stage,
    String amount,
    String rule,
  ) {
    return 'Stage $stage would reach nobody: none of the possible holders can approve $amount. Blocking rules: $rule. Ask a GM or CFO to review the rules or name another eligible holder.';
  }

  @override
  String errorsDetailHolderRule(String stage, String rule) {
    return 'Stage $stage would reach nobody: the only holder is blocked by the rule \"$rule\". Ask a GM or CFO to review the rule or name another eligible holder.';
  }

  @override
  String errorsDetailHoldersRule(String stage, String rule) {
    return 'Stage $stage would reach nobody: none of the possible holders can approve this paper. Blocking rules: $rule. Ask a GM or CFO to review the rules or name another eligible holder.';
  }

  @override
  String errorsDetailHoldersIneligible(String stage) {
    return 'Stage $stage would reach nobody: none of the configured holders can approve this paper. Ask a GM or CFO to review who holds the stage.';
  }

  @override
  String get errorsDetailNoHolder =>
      'Nobody would receive this stage. Set the department manager, or who holds the position at the factory, then send it again.';

  @override
  String get errorsDetailNoType =>
      'A stage is set to raise a paper but names no document type. A GM, the CFO or the Administrator can fix the cycle, then the stage moves.';

  @override
  String get errorsDetailNotOpen =>
      'This stage is no longer open on the paper, so nothing was recorded. Reload the paper and try again.';

  @override
  String get errorsDetailNotYours =>
      'This stage is not yours to decide: it belongs to another position on the cycle.';

  @override
  String get errorsDetailUnknownType =>
      'A stage is set to raise a paper of a type that does not exist. A GM, the CFO or the Administrator can fix the cycle, then the stage moves.';

  @override
  String get errorsFieldInvalid => 'This value is not valid.';

  @override
  String get errorsFieldLength => 'The length is out of range.';

  @override
  String get errorsFieldRequired => 'This field is required.';

  @override
  String get errorsForbidden => 'You are not allowed to do that.';

  @override
  String get errorsInternal => 'Something went wrong on our side.';

  @override
  String get errorsLocked => 'Too many attempts. Try again later.';

  @override
  String get errorsNetwork => 'Cannot reach the server.';

  @override
  String get errorsNotFound => 'This item was not found.';

  @override
  String get errorsRateLimited => 'Too many requests. Wait a moment.';

  @override
  String get errorsUnauthorized => 'Your session ended. Sign in again.';

  @override
  String get errorsUnknown =>
      'Something went wrong and the server did not say why. Nothing was saved; try again.';

  @override
  String get errorsValidationFailed =>
      'Some values were refused. Fix them and try again.';

  @override
  String get flowAmount => 'Amount';

  @override
  String flowApprovedBy(Object name) {
    return 'Approved by $name';
  }

  @override
  String get flowApprovers => 'Who has approved';

  @override
  String get flowDate => 'Date';

  @override
  String get flowDaysAtStage => 'Days at this stage';

  @override
  String get flowDaysInCycle => 'Days in the cycle';

  @override
  String get flowDone => 'Done';

  @override
  String get flowDotsLabel => 'The path the paper has covered, stage by stage';

  @override
  String get flowEyebrow => 'Where this paper is';

  @override
  String get flowGraphLabel => 'The stages as a network';

  @override
  String get flowMonth => 'Month';

  @override
  String get flowNeedsSignature => 'Signature';

  @override
  String get flowNoSection => 'No section';

  @override
  String get flowNotReached => 'Not reached yet';

  @override
  String get flowNumber => 'Number';

  @override
  String flowOfTotal(Object done, Object total) {
    return '$done of $total stages';
  }

  @override
  String get flowPaper => 'Paper';

  @override
  String get flowProjected => 'Still to come';

  @override
  String get flowReturned => 'Returned';

  @override
  String get flowSection => 'Section';

  @override
  String flowStage(Object n) {
    return 'Stage $n';
  }

  @override
  String get flowStagesApproved => 'Stages approved';

  @override
  String get flowTimelineLabel => 'The paper walking its stages';

  @override
  String get flowTitle => 'The flow';

  @override
  String get flowType => 'Type';

  @override
  String get flowViaAccounts => 'Returns via Accounts';

  @override
  String get flowWaiting => 'Waiting here now';

  @override
  String get flowCycleTitle => 'The cycle this paper walks';

  @override
  String get flowGraphCurrent => 'Here now';

  @override
  String get flowGraphCompleted => 'Completed';

  @override
  String get flowGraphUpcoming => 'Still ahead';

  @override
  String get flowGraphNotTaken => 'Branch not taken';

  @override
  String get flowGraphHint => 'Drag to move the graph, pinch to zoom';

  @override
  String get canvasFullscreen => 'Full screen';

  @override
  String get canvasExitFullscreen => 'Leave full screen';

  @override
  String get flowYear => 'Year';

  @override
  String get formsCdvPayee => 'Payee';

  @override
  String get formsCdvPaymentMethod => 'Payment method';

  @override
  String get formsCdvPurpose => 'Purpose';

  @override
  String get formsOptionsCash => 'Cash';

  @override
  String get formsOptionsCheque => 'Cheque';

  @override
  String get formsOptionsTransfer => 'Bank transfer';

  @override
  String get formsPcvPayee => 'Payee';

  @override
  String get formsPcvPurpose => 'Purpose';

  @override
  String get formsPrDescription => 'What is needed';

  @override
  String get formsPrJustification => 'Justification';

  @override
  String get formsPrRequiredBy => 'Required by';

  @override
  String get granularActive => 'Active';

  @override
  String get granularActivitySubtitle =>
      'What you did in the system. Only your own actions.';

  @override
  String get granularActivityTitle => 'My activity';

  @override
  String get granularAllCompany => 'Whole company';

  @override
  String get granularAnnounce => 'Announce';

  @override
  String get granularAnnounceSubject => 'Subject';

  @override
  String get granularAnnounceTitle => 'Send an announcement';

  @override
  String granularAnnounced(Object count) {
    return 'Sent to $count people';
  }

  @override
  String get granularAudience => 'Audience';

  @override
  String get granularChoose => 'Choose a person';

  @override
  String granularConfirmDelete(Object name) {
    return 'Delete $name?';
  }

  @override
  String granularConfirmReactivate(Object name) {
    return 'Reactivate $name?';
  }

  @override
  String granularConfirmReset(Object name) {
    return 'Reset password for $name?';
  }

  @override
  String granularConfirmSessions(Object name) {
    return 'End all sessions for $name?';
  }

  @override
  String granularConfirmSuspend(Object name) {
    return 'Suspend $name?';
  }

  @override
  String get granularConfirmBodyDelete =>
      'The account is removed for good, its sessions end now, and any claimed role is freed. This cannot be undone.';

  @override
  String get granularConfirmBodyReactivate => 'They can sign in again.';

  @override
  String get granularConfirmBodyReset =>
      'A temporary password is shown once. Their sessions end now.';

  @override
  String get granularConfirmBodySessions =>
      'They are signed out everywhere and must sign in again.';

  @override
  String get granularConfirmBodySuspend =>
      'They cannot sign in until you reactivate the account. Their sessions end now.';

  @override
  String get granularDeleteAccount => 'Delete account';

  @override
  String get granularDeleteBody => 'The draft is removed for good.';

  @override
  String get granularDeleteDraft => 'Delete draft';

  @override
  String get granularDeleteTitle => 'Delete this draft?';

  @override
  String get granularDeleted => 'Draft deleted';

  @override
  String get granularDone => 'Done';

  @override
  String get granularDownloadAll => 'Download all (zip)';

  @override
  String get granularEndSessions => 'End sessions';

  @override
  String get granularForward => 'Share';

  @override
  String get granularForwardBody =>
      'The person can open and read this document. They get a notice. Nothing else changes.';

  @override
  String get granularForwardTitle => 'Share this document';

  @override
  String get granularForwarded => 'Shared';

  @override
  String get granularGlassBody =>
      'Open this document outside your normal scope. The reason is required, it is logged, and the CFO and GM are told at once.';

  @override
  String get granularGlassOpen => 'Open with emergency access';

  @override
  String get granularGlassOpened => 'Emergency access logged';

  @override
  String get granularGlassTitle => 'Emergency access';

  @override
  String get granularNote => 'Message';

  @override
  String get granularOnBehalf => 'Create on behalf of (optional)';

  @override
  String get granularPerson => 'Person';

  @override
  String get granularReactivate => 'Reactivate';

  @override
  String get granularReason => 'Reason';

  @override
  String get granularReasonHint => 'At least 10 characters';

  @override
  String get granularReassign => 'Hand to colleague';

  @override
  String get granularReassignBody =>
      'Choose someone who can act on this step. They get a notice and the move is recorded.';

  @override
  String get granularReassignTitle => 'Hand this step to a colleague';

  @override
  String get granularReassigned => 'Handed over';

  @override
  String get granularRemind => 'Remind holders';

  @override
  String granularReminded(Object count) {
    return 'Reminder sent to $count people';
  }

  @override
  String get granularRequestDelegation => 'Ask for a delegation';

  @override
  String get granularRequestDelegationBody =>
      'The people who can set up delegations are told. Nothing is created until one of them does it.';

  @override
  String get granularRequested => 'Request sent';

  @override
  String get granularResetPassword => 'Reset password';

  @override
  String get granularSend => 'Send';

  @override
  String get granularSuspend => 'Suspend';

  @override
  String get granularSuspended => 'Suspended';

  @override
  String get granularTempPasswordNote =>
      'Give this to the person now. It is shown only once.';

  @override
  String get granularTempPasswordTitle => 'Temporary password';

  @override
  String get granularTransfer => 'Hand over paper';

  @override
  String get granularTransferBody =>
      'The person becomes the recorded holder and gets a notice.';

  @override
  String get granularTransferTitle => 'Hand over the paper original';

  @override
  String get granularTransferred => 'Paper handed over';

  @override
  String homeGreeting(Object name) {
    return 'Hello, $name';
  }

  @override
  String get homeNoSubmittedYet =>
      'Nothing submitted yet, so there is no return rate to show.';

  @override
  String get homeOpen => 'Open';

  @override
  String get inboxComposer => 'Write a message';

  @override
  String get inboxEmptyHint =>
      'A conversation starts when a manager or admin messages you, or when you message your manager about a returned paper.';

  @override
  String get inboxNew => 'New conversation';

  @override
  String get inboxNoMessages => 'No messages yet';

  @override
  String get inboxPick => 'Pick a conversation to read it.';

  @override
  String get inboxSearch => 'Search people or messages';

  @override
  String get inboxSearchPeople => 'Search people';

  @override
  String get inboxSend => 'Send';

  @override
  String get inboxSubtitle =>
      'Direct messages with managers and admins about your documents.';

  @override
  String inboxUnread(Object count) {
    return '$count unread';
  }

  @override
  String get integrationsAttempt => 'Attempt';

  @override
  String get integrationsBody => 'Body template';

  @override
  String integrationsCounts(Object endpoints, Object mappings, Object tokens) {
    return '$endpoints · $tokens · $mappings';
  }

  @override
  String get integrationsDirection => 'Direction';

  @override
  String get integrationsDirectionKindInbound => 'Inbound';

  @override
  String get integrationsDirectionKindOutbound => 'Outbound';

  @override
  String get integrationsEndpoint => 'Endpoint';

  @override
  String integrationsEndpointsOne(Object count) {
    return '$count endpoint';
  }

  @override
  String integrationsEndpointsOther(Object count) {
    return '$count endpoints';
  }

  @override
  String get integrationsError => 'Error';

  @override
  String get integrationsEvent => 'Event';

  @override
  String get integrationsEventKindChangeStatus => 'Changes a status';

  @override
  String get integrationsEventKindCreateDocument => 'Creates a paper';

  @override
  String get integrationsEventKindStageApproved => 'A stage was approved';

  @override
  String get integrationsHasSecret => 'Secret set';

  @override
  String get integrationsInbound => 'Inbound webhook';

  @override
  String get integrationsIssueToken => 'Issue a token';

  @override
  String get integrationsLatency => 'Latency';

  @override
  String get integrationsList => 'Integrations';

  @override
  String get integrationsLog => 'Integration log';

  @override
  String get integrationsLogSubtitle =>
      'Every call in both directions, with the real error. A dead call can be replayed.';

  @override
  String integrationsMappingsOne(Object count) {
    return '$count mapping';
  }

  @override
  String integrationsMappingsOther(Object count) {
    return '$count mappings';
  }

  @override
  String get integrationsMethod => 'Method';

  @override
  String get integrationsNew => 'New integration';

  @override
  String get integrationsNoCalls => 'No calls yet.';

  @override
  String get integrationsNode => 'Stage that fires it';

  @override
  String get integrationsNodeAny => 'Every stage';

  @override
  String get integrationsNodeHint =>
      'Leave empty to be told about every stage.';

  @override
  String get integrationsNone => 'No integrations yet.';

  @override
  String get integrationsOneNode => 'One stage';

  @override
  String get integrationsOutbound => 'Outbound calls';

  @override
  String get integrationsReplay => 'Replay';

  @override
  String get integrationsReplayed => 'Queued again';

  @override
  String get integrationsRevoked => 'Revoked';

  @override
  String get integrationsSecret => 'Secret';

  @override
  String get integrationsSecretHint => 'Stored sealed, never shown again.';

  @override
  String integrationsStage(Object n) {
    return 'Stage $n';
  }

  @override
  String get integrationsStateKindDead => 'Gave up';

  @override
  String get integrationsStateKindDelivered => 'Delivered';

  @override
  String get integrationsStateKindFailed => 'Failed, will retry';

  @override
  String get integrationsStateKindPending => 'Pending';

  @override
  String get integrationsSubtitle =>
      'Connect Flow to the systems around it. Each one is configuration: an endpoint, a token, and what its payload becomes.';

  @override
  String get integrationsTimeout => 'Timeout (ms)';

  @override
  String get integrationsTitle => 'Integrations';

  @override
  String get integrationsTokenHint =>
      'The token is the credential in the webhook URL. It is shown once.';

  @override
  String get integrationsTokenOnce => 'Copy it now: it cannot be shown again.';

  @override
  String integrationsTokensOne(Object count) {
    return '$count token';
  }

  @override
  String integrationsTokensOther(Object count) {
    return '$count tokens';
  }

  @override
  String get integrationsUrl => 'URL';

  @override
  String get integrationsWhen => 'When';

  @override
  String get linksFrom => 'This paper came from';

  @override
  String get linksInformational => 'Informational';

  @override
  String get linksNoNumber => 'No number yet';

  @override
  String get linksProduced => 'Papers raised from this one';

  @override
  String get linksRequired => 'Required';

  @override
  String get linksTitle => 'Linked papers';

  @override
  String get monitoringCurrencyNote =>
      'Amounts are shown per currency and are never added together across currencies. A paper raised with no amount is counted in the paper count and left out of the money.';

  @override
  String get monitoringDecision => 'Average decision';

  @override
  String get monitoringDecisionHint =>
      'The average hours between a paper reaching this person and their decision on it.';

  @override
  String monitoringDecisionHours(Object value) {
    return '$value h';
  }

  @override
  String monitoringDecisionMinutesFew(Object count) {
    return '$count minutes';
  }

  @override
  String monitoringDecisionMinutesMany(Object count) {
    return '$count minutes';
  }

  @override
  String monitoringDecisionMinutesOne(Object count) {
    return '$count minute';
  }

  @override
  String monitoringDecisionMinutesOther(Object count) {
    return '$count minutes';
  }

  @override
  String monitoringDecisionMinutesTwo(Object count) {
    return '$count minutes';
  }

  @override
  String get monitoringDecisionMinutesZero => 'less than a minute';

  @override
  String get monitoringDefinitionsTitle => 'What each column measures';

  @override
  String get monitoringEmpty => 'No papers for this year yet';

  @override
  String get monitoringEmptyHint =>
      'Once papers are raised, each person\'s figures appear here.';

  @override
  String get monitoringLessThanMinute => 'less than a minute';

  @override
  String get monitoringNextYear => 'Next year';

  @override
  String get monitoringNoAmount => 'no amount';

  @override
  String get monitoringNoDecision => 'no decision yet';

  @override
  String get monitoringOnlyActive =>
      'Only people who raised a paper this year, or who are waiting on one, are listed.';

  @override
  String get monitoringPaid => 'Spending';

  @override
  String get monitoringPaidHint =>
      'The papers this person raised that the treasury recorded as paid, so the money has left.';

  @override
  String monitoringPaperCountFew(Object count) {
    return '$count papers';
  }

  @override
  String monitoringPaperCountMany(Object count) {
    return '$count papers';
  }

  @override
  String monitoringPaperCountOne(Object count) {
    return '$count paper';
  }

  @override
  String monitoringPaperCountOther(Object count) {
    return '$count papers';
  }

  @override
  String monitoringPaperCountTwo(Object count) {
    return '$count papers';
  }

  @override
  String get monitoringPaperCountZero => 'no papers';

  @override
  String get monitoringPerson => 'Person';

  @override
  String get monitoringPreviousYear => 'Previous year';

  @override
  String get monitoringPurchasing => 'Purchasing';

  @override
  String get monitoringPurchasingHint =>
      'The papers this person raised whose cycle ends at purchasing and that reached that point or past it.';

  @override
  String get monitoringRaised => 'Papers raised';

  @override
  String get monitoringRaisedHint =>
      'The papers this person created that were submitted for approval. A draft is not counted yet.';

  @override
  String get monitoringSubtitle =>
      'What each person raised, withdrew, spent and bought, read from the documents themselves.';

  @override
  String get monitoringTitle => 'Per-person monitoring';

  @override
  String get monitoringWaiting => 'Waiting on them';

  @override
  String get monitoringWaitingHint =>
      'Papers waiting for this person\'s decision right now.';

  @override
  String get monitoringWithdrawn => 'Withdrawal';

  @override
  String get monitoringWithdrawnHint =>
      'The papers this person withdrew (cancelled) before they were approved.';

  @override
  String get navAllDocuments => 'All Documents';

  @override
  String get navAutomation => 'Automation';

  @override
  String get navBudgets => 'Budgets';

  @override
  String get navCollapse => 'Toggle navigation';

  @override
  String get navConfigTransfer => 'Configuration file';

  @override
  String get navCycles => 'Approval cycles';

  @override
  String get navDashboards => 'Dashboards';

  @override
  String get navInbox => 'Inbox';

  @override
  String get navIntegrations => 'Integrations';

  @override
  String get navMonitoring => 'Per-person monitoring';

  @override
  String get navMyActivity => 'My activity';

  @override
  String get navMyDocuments => 'My Documents';

  @override
  String get navNew => 'New';

  @override
  String get navNewDocument => 'New Document';

  @override
  String get navNotificationPrefs => 'Notification preferences';

  @override
  String get navPaperPermissions => 'Paper permissions';

  @override
  String get navSearch => 'Search by number or summary';

  @override
  String get notificationsEmpty => 'You are all caught up.';

  @override
  String notificationsEventsAccessGranted(Object types) {
    return 'Your account access was updated. You can create: $types';
  }

  @override
  String notificationsEventsAccessRequestApproved(Object note) {
    return 'Your access request was approved. $note';
  }

  @override
  String notificationsEventsAccessRequestRejected(Object note) {
    return 'Your access request was rejected. $note';
  }

  @override
  String notificationsEventsAccessRequestSubmitted(Object sender) {
    return '$sender asked for access';
  }

  @override
  String notificationsEventsAnnouncement(Object title) {
    return '$title';
  }

  @override
  String notificationsEventsApproved(Object type) {
    return 'Your $type was approved';
  }

  @override
  String notificationsEventsAtPurchasing(Object type) {
    return 'Your $type reached Purchasing';
  }

  @override
  String notificationsEventsAwaitingAction(Object type) {
    return '$type is waiting for your action';
  }

  @override
  String notificationsEventsBreakGlass(Object reason) {
    return 'Emergency access to a document: $reason';
  }

  @override
  String notificationsEventsCancelled(Object type) {
    return 'Your $type was cancelled';
  }

  @override
  String notificationsEventsCycleCreated(Object name) {
    return 'The approval cycle $name was added';
  }

  @override
  String notificationsEventsDelegationRequested(Object from, Object note) {
    return '$from asked for a delegation: $note';
  }

  @override
  String notificationsEventsDelegationStarted(Object endsAt) {
    return 'You were delegated approval authority until $endsAt';
  }

  @override
  String notificationsEventsDmMessage(Object excerpt, Object sender) {
    return '$sender: $excerpt';
  }

  @override
  String notificationsEventsDocumentCreated(Object number, Object type) {
    return 'New $type $number started its route';
  }

  @override
  String notificationsEventsDocumentForwarded(Object type) {
    return 'A $type was shared with you';
  }

  @override
  String notificationsEventsDocumentReassigned(Object type) {
    return 'A $type step was handed to you';
  }

  @override
  String notificationsEventsDraftCreatedForYou(Object type) {
    return 'A $type draft was created for you';
  }

  @override
  String notificationsEventsPaid(Object type) {
    return 'Your $type was paid';
  }

  @override
  String get notificationsEventsPaperTransferred =>
      'You now hold a paper original';

  @override
  String notificationsEventsPurchased(Object type) {
    return 'Your $type was purchased';
  }

  @override
  String notificationsEventsResubmitDueSoon(Object due, Object type) {
    return 'Your returned $type is due back on $due';
  }

  @override
  String notificationsEventsResubmitOverdue(Object due, Object type) {
    return 'Your returned $type was due back on $due and is still with you';
  }

  @override
  String notificationsEventsReturnToRelay(Object type) {
    return 'A returned $type needs your relay';
  }

  @override
  String notificationsEventsReturned(Object type) {
    return 'Your $type was returned';
  }

  @override
  String notificationsEventsStepEscalated(
    Object hours,
    Object step,
    Object type,
  ) {
    return '$type has been stuck at stage $step for $hours hours';
  }

  @override
  String notificationsEventsStepReminder(Object hours, Object type) {
    return '$type has been waiting for you for $hours hours';
  }

  @override
  String get notificationsMarkAll => 'Mark all as read';

  @override
  String get notificationsTitle => 'Notifications';

  @override
  String get notifprefsEventAccessRequestApproved =>
      'My access request approved';

  @override
  String get notifprefsEventAccessRequestRejected =>
      'My access request rejected';

  @override
  String get notifprefsEventAccessRequestSubmitted =>
      'Access requests to answer';

  @override
  String get notifprefsEventCycleCreated => 'New approval cycles';

  @override
  String get notifprefsEventDocumentCreated => 'New papers on my route';

  @override
  String get notifprefsEventResubmitDueSoon =>
      'Reminder: my returned paper is due back';

  @override
  String get notifprefsEventResubmitOverdue =>
      'My returned paper is past its date';

  @override
  String paperEditFor(Object name) {
    return 'Paper rights for $name';
  }

  @override
  String get paperFactories => 'Factories';

  @override
  String get paperHint =>
      'A right belongs to the person, not to the role: one account can print in one factory and not in the other.';

  @override
  String get paperKindPapersCreate => 'Create';

  @override
  String get paperKindPapersPrint => 'Print';

  @override
  String get paperKindPapersReceive => 'Receive';

  @override
  String get paperKindPapersSend => 'Send';

  @override
  String get paperNoFactory =>
      'Give the account a factory on the access screen first, then set its paper rights here.';

  @override
  String get paperNoUsers => 'No accounts yet.';

  @override
  String get paperPerson => 'Person';

  @override
  String get paperRights => 'Rights';

  @override
  String paperSendFrom(Object code) {
    return 'Send from $code to';
  }

  @override
  String get paperSubtitle =>
      'Who may create, send, receive and print a paper, factory by factory. Finance manager, CFO, GM and Administrator.';

  @override
  String get printAmount => 'Amount';

  @override
  String get printApprovals => 'Approvals';

  @override
  String get printAt => 'At';

  @override
  String get printBack => 'Back to the paper';

  @override
  String get printButton => 'Print';

  @override
  String get printCreatedAt => 'Created';

  @override
  String get printCreatedBy => 'Created by';

  @override
  String get printDecidedBy => 'Decided by';

  @override
  String get printDecision => 'Decision';

  @override
  String get printDecisionKindApproved => 'Approved';

  @override
  String get printDecisionKindReceived => 'Received';

  @override
  String get printDecisionKindReturned => 'Returned';

  @override
  String get printGenerated => 'Generated by Flow';

  @override
  String get printHard => 'Print this page';

  @override
  String get printHardDone => 'Sent to the printer and recorded';

  @override
  String get printNotAllowed =>
      'Printing is not allowed for your account in this factory.';

  @override
  String get printPending => 'Pending';

  @override
  String get printRecorded => 'Every copy taken is recorded with your name.';

  @override
  String get printRole => 'Role';

  @override
  String get printSignature => 'Signature';

  @override
  String get printSoft => 'Soft copy';

  @override
  String get printStage => 'Stage';

  @override
  String get printSummary => 'Summary';

  @override
  String get printWhereSet => 'Open Paper permissions';

  @override
  String get printWhoMayPrint =>
      'Printing is granted to a person, per factory, on Paper permissions. The finance manager, the CFO, the GM and the Administrator set it there.';

  @override
  String get receiptsBody =>
      'Who opened this paper and when. The GM, the CFO and the finance team see each other’s receipts.';

  @override
  String get receiptsEmpty =>
      'No one in the leadership group has opened this paper yet.';

  @override
  String receiptsFirst(Object at) {
    return 'First opened $at';
  }

  @override
  String receiptsLast(Object at) {
    return 'Last opened $at';
  }

  @override
  String get receiptsOpensOne => 'Opened once';

  @override
  String receiptsOpensOther(Object count) {
    return 'Opened $count times';
  }

  @override
  String get receiptsTitle => 'Opened by';

  @override
  String get registerActivationCode => 'Setup code';

  @override
  String get registerActivationCodeHint =>
      'Shown once in the api logs on first run.';

  @override
  String get registerCodeWrong => 'The setup code is missing or wrong.';

  @override
  String get registerConfirm => 'Confirm password';

  @override
  String get registerDepartment => 'Department';

  @override
  String get registerDepartmentPlaceholder => 'Pick your department';

  @override
  String get registerDepartmentRequired => 'Pick your department';

  @override
  String get registerExists => 'An account with this email already exists.';

  @override
  String get registerFactory => 'Factory';

  @override
  String get registerFactoryPlaceholder => 'Pick the factory';

  @override
  String get registerFirstAdminNote =>
      'This installation has no Administrator yet, so the role is set to Administrator. Enter the setup code the server printed on its first start.';

  @override
  String get registerHave => 'Already have an account? Sign in';

  @override
  String get registerMismatch => 'Passwords do not match.';

  @override
  String get registerNew => 'New here? Create an account';

  @override
  String get registerNote =>
      'A new account has no permissions. The finance manager gives you access afterwards.';

  @override
  String get registerPosition => 'Position';

  @override
  String get registerPositionRequired => 'Enter your position';

  @override
  String get registerRole => 'Role';

  @override
  String get registerRoleTaken =>
      'This role was just claimed. Pick another one.';

  @override
  String get registerSubmit => 'Create account';

  @override
  String get registerTitle => 'Create your Flow account';

  @override
  String get registerWeak => 'Use at least 8 characters.';

  @override
  String get rolesAccountant => 'Accountant';

  @override
  String get rolesAccountsAdmin => 'Accounts Admin';

  @override
  String get rolesAccountsManager => 'Accounts Manager';

  @override
  String get rolesAccountsSupervisor => 'Accounts Supervisor';

  @override
  String get rolesAdministrator => 'Administrator';

  @override
  String get rolesCfo => 'CFO';

  @override
  String get rolesDeptManager => 'Department Manager';

  @override
  String get rolesFactoryManager => 'Factory Manager';

  @override
  String get rolesFinanceManager => 'Finance Manager';

  @override
  String get rolesGm => 'General Manager';

  @override
  String get rolesPurchasingManager => 'Purchasing Manager';

  @override
  String get rolesPurchasingOfficer => 'Purchasing Officer';

  @override
  String get rolesStandardUser => 'Standard User';

  @override
  String get rolesSystemAdmin => 'System Admin';

  @override
  String get rolesTreasuryManager => 'Treasury Manager';

  @override
  String get rolesTreasuryOfficer => 'Treasury Officer';

  @override
  String get scopeShowingAll => 'Showing every factory';

  @override
  String scopeShowingFactory(Object factory) {
    return 'Showing $factory';
  }

  @override
  String get settingsChooseFactory => 'Choose a factory';

  @override
  String get settingsCreateUserNeeds =>
      'Needs a name, a valid email, a password of at least 8 characters, and at least one role.';

  @override
  String get settingsDepartmentManager => 'Department manager';

  @override
  String get settingsDepartmentsSubtitle =>
      'Each department has a manager, and that is who a stage of its papers reaches.';

  @override
  String get settingsDepartmentsTitle => 'Departments';

  @override
  String get settingsEmail => 'Email';

  @override
  String get settingsFactory => 'Factory';

  @override
  String get settingsNewDepartment => 'New department';

  @override
  String get settingsNoAccess =>
      'Only the CFO or the Administrator can manage factories.';

  @override
  String get settingsNoAccessUsers =>
      'Only the CFO, the GM or the Administrator can manage users and their roles.';

  @override
  String get settingsNoDepartments => 'No departments yet';

  @override
  String get settingsNoManagerYet => 'No manager yet';

  @override
  String get settingsUsersSubtitle =>
      'Choose which factories each person can work in.';

  @override
  String get settingsUsersTitle => 'Factory access';

  @override
  String get statusAPPROVED => 'Approved';

  @override
  String get statusATPURCHASING => 'At purchasing';

  @override
  String get statusCANCELLED => 'Cancelled';

  @override
  String get statusDRAFT => 'Draft';

  @override
  String get statusINREVIEW => 'In review';

  @override
  String get statusPAID => 'Paid';

  @override
  String get statusRETURNED => 'Returned';

  @override
  String get statusRETURNEDTOADMIN => 'Returned to Accounts Admin';

  @override
  String get themeHint =>
      'The look you see on every screen. It follows your account.';

  @override
  String get themeNameLight => 'Studio';

  @override
  String get themeNameReference => 'Paper';

  @override
  String get themeNoteLight => 'The clean grey look the app started with.';

  @override
  String get themeNoteReference => 'Cream, ink and teal, with serif headings.';

  @override
  String get themeSaved => 'Theme saved';

  @override
  String get themeTitle => 'Theme';

  @override
  String get topbarAllFactories => 'All factories';

  @override
  String get topbarFactory => 'Factory';

  @override
  String get topbarLanguage => 'Switch language';

  @override
  String get topbarNotifications => 'Notifications';

  @override
  String get topbarSignOut => 'Sign out';

  @override
  String trackingAfterGap(Object waited) {
    return 'after $waited';
  }

  @override
  String trackingAtStage(Object role, Object step) {
    return 'At stage $step: $role';
  }

  @override
  String get trackingChooseFactory => 'Choose a factory';

  @override
  String get trackingConfirmReceipt => 'Confirm receipt';

  @override
  String trackingDaysWaitedOne(Object count) {
    return '$count day';
  }

  @override
  String trackingDaysWaitedOther(Object count) {
    return '$count days';
  }

  @override
  String trackingFromFactory(Object code) {
    return 'From $code';
  }

  @override
  String trackingHeldBy(Object names) {
    return 'Held by $names';
  }

  @override
  String trackingHoursWaitedOne(Object count) {
    return '$count hour';
  }

  @override
  String trackingHoursWaitedOther(Object count) {
    return '$count hours';
  }

  @override
  String get trackingInTransit => 'On its way, not signed for yet';

  @override
  String get trackingJustNow => 'Just now';

  @override
  String get trackingKindApproved => 'Approved';

  @override
  String get trackingKindArrived => 'Reached the stage';

  @override
  String get trackingKindReceived => 'Paper received';

  @override
  String get trackingKindRelay => 'Relayed';

  @override
  String get trackingKindReturned => 'Returned';

  @override
  String get trackingKindSubmit => 'Submitted';

  @override
  String get trackingKindWithdraw => 'Withdrawn';

  @override
  String get trackingMovementNote => 'Note with the paper';

  @override
  String get trackingMovementReceived => 'Receipt recorded';

  @override
  String get trackingMovementSent => 'The paper is on its way';

  @override
  String get trackingMovements => 'The paper between factories';

  @override
  String get trackingNoMovements => 'The paper has not left its factory yet.';

  @override
  String get trackingNobody => 'No eligible holder found';

  @override
  String get trackingNumber => 'Number';

  @override
  String get trackingPaperEdit => 'Edit';

  @override
  String get trackingPaperFactory => 'It belongs to the factory';

  @override
  String get trackingPaperHolder => 'Held by';

  @override
  String get trackingPaperLocation => 'The paper is at';

  @override
  String get trackingPaperNone => 'Nobody has recorded where the paper is.';

  @override
  String get trackingPaperRecord => 'Record';

  @override
  String get trackingPaperSaved => 'Paper location saved';

  @override
  String get trackingPaperTitle => 'Where the paper is';

  @override
  String trackingPaperUpdated(Object at, Object name) {
    return 'Updated by $name · $at';
  }

  @override
  String get trackingPapers => 'Documents';

  @override
  String get trackingPerson => 'Person';

  @override
  String trackingReceivedBy(Object at, Object name) {
    return 'Received by $name · $at';
  }

  @override
  String get trackingSendPaper => 'Send the paper';

  @override
  String get trackingSendPaperBody =>
      'The paper counts as on its way until someone at the other factory signs for it.';

  @override
  String get trackingSendPaperTitle => 'Send the paper to another factory';

  @override
  String trackingSentBy(Object at, Object name) {
    return 'Sent by $name · $at';
  }

  @override
  String trackingSinceFor(Object waited) {
    return 'For $waited';
  }

  @override
  String get trackingStage => 'Stage';

  @override
  String get trackingSummary => 'Summary';

  @override
  String get trackingToFactory => 'Factory';

  @override
  String get trackingTrailTitle => 'Custody trail';

  @override
  String get trackingWaiting => 'Waiting';

  @override
  String get trackingWhereNow => 'Where it is now';

  @override
  String get workflowsFULL9 => 'Full nine-stage approval';

  @override
  String get workflowsPR2 => 'Purchase requisition, two stages then purchasing';

  @override
  String get paperEdit => 'Set rights';

  @override
  String get paperNone => 'No rights';

  @override
  String get paperSaved => 'Paper rights saved';

  @override
  String get paperTitle => 'Paper permissions';

  @override
  String get attachmentsPickerUnavailable =>
      'This device did not open a file picker, so the attachment cannot be chosen here. Add it from the web.';

  @override
  String accessTopRoleLocked(Object roles) {
    return 'Not granted here: $roles are claimed at sign-up or given by the Administrator.';
  }

  @override
  String get adminDescAccess =>
      'Which papers and factories each account may use, and the department it files under.';

  @override
  String get adminDescAccessRequests =>
      'Requests from people who need access, waiting for someone to decide.';

  @override
  String get adminDescAudit =>
      'Every change made in this installation, who made it and when.';

  @override
  String get adminDescAutomation =>
      'Workflows that act on a paper by themselves, and the record of every run.';

  @override
  String get adminDescConfigTransfer =>
      'Take the whole configuration out as a file, or bring one back in.';

  @override
  String get adminDescCycles =>
      'The approval route for each paper: who decides at each stage, and the branches.';

  @override
  String get adminDescDelegations =>
      'Who acts for whom while someone is away, and for how long.';

  @override
  String get adminDescDocTypes =>
      'The papers this factory runs on: their fields, attachments and who may raise them.';

  @override
  String get adminDescFactories =>
      'The factories, and the departments inside each one with their managers.';

  @override
  String get adminDescIntegrations =>
      'The systems outside Flow, the endpoints they call, their tokens and their call log.';

  @override
  String get adminDescMyActivity =>
      'Your own actions, in your own words, without the rest of the installation.';

  @override
  String get adminDescPaperPermissions =>
      'Who may create, send, receive and print a paper, factory by factory.';

  @override
  String get adminDescUsers =>
      'The people with an account here, their roles, and their sign-in state.';

  @override
  String get adminSubtitle =>
      'The screens that set this installation up: people and their access, factories, the papers the factory runs on, and what connects it to other systems.';

  @override
  String get adminTitle => 'Administration';

  @override
  String get detailBranchSideFalse => 'branch not taken';

  @override
  String get detailBranchSideTrue => 'branch taken';

  @override
  String get navAdministration => 'Administration';

  @override
  String get navGroupAccount => 'Your account';

  @override
  String get navGroupAdministration => 'Administration';

  @override
  String get navGroupInsight => 'Insight';

  @override
  String get navGroupWork => 'Work';

  @override
  String get printSkipped => 'skipped (branch)';

  @override
  String get cycleBoardNote =>
      'The cycle as it runs. Every stage, its branch and where each side leads — edit a card to change its holder, branch, quorum, raised papers and stage permissions, then save.';

  @override
  String get cycleNeedsSignature => 'Needs a signature';

  @override
  String get integrationsEmpty => 'No connections yet.';

  @override
  String get integrationsPhoneNote =>
      'The connections and what crossed them. Adding an endpoint or a mapping needs the web, so it stays there; replaying a failed call works here.';

  @override
  String get integrationsReceived => 'What came back';

  @override
  String get integrationsSent => 'What it sent';

  @override
  String get integrationsStatePending => 'Waiting';

  @override
  String get adminDescRules =>
      'Every rule that decides who may do what, why a person was refused, and who changed a rule.';

  @override
  String get automationActionAssignStage => 'Assign the stage holder';

  @override
  String get automationActionCreatePaper => 'Create a paper';

  @override
  String get automationActionDecide => 'Approve or return';

  @override
  String get automationActionNotify => 'Notify people';

  @override
  String get automationActionSetField => 'Set a field';

  @override
  String get automationActionStartWorkflow => 'Start another workflow';

  @override
  String get automationActionWebhook => 'Call an outside system';

  @override
  String get automationAudienceCreator => 'Whoever wrote the paper';

  @override
  String get automationAudienceOwner => 'Whoever is told when it fails';

  @override
  String get automationAudienceRole => 'A role';

  @override
  String get automationAudienceStepHolder => 'Whoever holds the stage now';

  @override
  String get automationAudienceUser => 'One person';

  @override
  String get automationCanvasActionType => 'What it does';

  @override
  String get automationCanvasAmount => 'Amount';

  @override
  String get automationCanvasApprove => 'Approve';

  @override
  String get automationCanvasAudience => 'Who';

  @override
  String get automationCanvasBody => 'Body';

  @override
  String get automationCanvasBodyAr => 'Message in Arabic';

  @override
  String get automationCanvasBodyEn => 'Message in English';

  @override
  String get automationCanvasComment => 'Comment (needed for a return)';

  @override
  String get automationCanvasConditionOptional =>
      'Optionally, only when this is true:';

  @override
  String get automationCanvasCreatedPaper => 'The paper it created';

  @override
  String get automationCanvasDailyAt => 'Every day at';

  @override
  String get automationCanvasDecideHint =>
      'It goes through the same path a person uses: the account this workflow acts as needs the right, the decision is recorded, and the audit says it acted as the automation.';

  @override
  String get automationCanvasDecision => 'Decision';

  @override
  String get automationCanvasDocumentType => 'Document type';

  @override
  String get setupCode => 'Setup code';

  @override
  String get setupCodeHint => 'The code the server printed on its first start.';

  @override
  String get codeRequired => 'Enter the setup code.';

  @override
  String get adminDoorNote =>
      'This form creates the administrator once. After that, every account is created by the administrator from inside Flow.';

  @override
  String get adminExists =>
      'The administrator account already exists. Ask the administrator to create an account for you.';

  @override
  String get regTitle => 'Create the administrator account';

  @override
  String get regSubmit => 'Create the administrator';

  @override
  String get regNote =>
      'Accounts are created by the administrator from inside Flow. This form exists once, for the account that makes the first administrator.';

  @override
  String get newHere => 'Set up this installation';

  @override
  String automationCanvasDraftOpen(Object version) {
    return 'version $version open as a draft';
  }

  @override
  String get automationCanvasEveryMinutes => 'Every so many minutes';

  @override
  String get automationCanvasField => 'Field';

  @override
  String get automationCanvasKindAction => 'Action';

  @override
  String get automationCanvasKindCondition => 'Condition';

  @override
  String get automationCanvasKindEnd => 'End';

  @override
  String get automationCanvasKindLoop => 'Loop';

  @override
  String get automationCanvasKindTrigger => 'Trigger';

  @override
  String get automationCanvasKindWait => 'Wait';

  @override
  String get automationCanvasKindHintAction =>
      'One thing the run does: raise a paper, set a field, assign a stage, approve or return, call an outside system, or notify people.';

  @override
  String get automationCanvasKindHintCondition =>
      'Two ways out: the side taken when it is true, and the side taken when it is not.';

  @override
  String get automationCanvasKindHintEnd => 'Where a path finishes.';

  @override
  String get automationCanvasKindHintLoop =>
      'Repeats the cards in its body, at most the number of times set on the card.';

  @override
  String get automationCanvasKindHintTrigger =>
      'One per workflow. It decides when a run starts.';

  @override
  String get automationCanvasKindHintWait =>
      'The run stops here and carries on when the time comes, even across a restart.';

  @override
  String get automationCanvasLabelAr => 'Card label in Arabic';

  @override
  String get automationCanvasLabelEn => 'Card label in English';

  @override
  String get automationCanvasLoopHint =>
      'The loop card is the limit. Join the last card of the body back to it, and join the loop card out for what happens after.';

  @override
  String get automationCanvasLoopItems => 'List to repeat over';

  @override
  String get automationCanvasLoopItemsHint =>
      'A field of the paper that holds a list, such as paper.field.lines.';

  @override
  String get automationCanvasLoopMax => 'Most times it may repeat';

  @override
  String get automationCanvasMethod => 'Method';

  @override
  String get automationCanvasMinutes => 'Minutes';

  @override
  String get automationCanvasNeedsAttention => 'Needs attention';

  @override
  String get automationCanvasNeverPublished => 'Never published';

  @override
  String automationCanvasOnVersion(Object version) {
    return 'Live on version $version';
  }

  @override
  String get automationCanvasPublish => 'Publish';

  @override
  String automationCanvasPublishedVersion(Object version) {
    return 'Published as version $version';
  }

  @override
  String get automationCanvasRefusals => 'Why it cannot run yet';

  @override
  String automationCanvasRefusedCount(Object count) {
    return '$count refusals';
  }

  @override
  String get automationCanvasReturn => 'Return';

  @override
  String get automationCanvasRole => 'Role';

  @override
  String get automationCanvasRoleHint =>
      'The role whose first holder in the factory receives the stage.';

  @override
  String get automationCanvasSaveDraft => 'Save draft';

  @override
  String get automationCanvasScheduleKind => 'How often';

  @override
  String get automationCanvasStatuses => 'Statuses that count';

  @override
  String get automationCanvasStatusesHint =>
      'The status codes of your document types, comma separated. Publishing refuses one that does not exist.';

  @override
  String get automationCanvasSubjectAr => 'Subject in Arabic';

  @override
  String get automationCanvasSubjectEn => 'Subject in English';

  @override
  String get automationCanvasSubmitIt => 'Send it on in the same step';

  @override
  String get automationCanvasSubtitle =>
      'The trigger, the conditions it checks, and what it does. Drag the cards, join them, and the arrows show which way a run travels.';

  @override
  String get automationCanvasSummary => 'Summary';

  @override
  String get automationCanvasTarget => 'Which paper';

  @override
  String get automationCanvasTemplateHint =>
      'Use «paper.amount» or «paper.field.key» to read the paper.';

  @override
  String get automationCanvasTime => 'Time (HH:MM)';

  @override
  String get automationCanvasTimeout => 'Timeout in milliseconds';

  @override
  String get automationCanvasTriggerPaper => 'The paper that started it';

  @override
  String get automationCanvasTriggerType => 'What starts it';

  @override
  String get automationCanvasUrl => 'URL';

  @override
  String get automationCanvasValue => 'Value';

  @override
  String get automationCanvasValuesHint =>
      'Values for the new paper. Anything in «braces» is read from the trigger.';

  @override
  String automationCanvasWaitAt(Object braces) {
    return 'Until (a date, or something in $braces)';
  }

  @override
  String get automationCanvasWaitDuration => 'A length of time';

  @override
  String get automationCanvasWaitKind => 'Wait for';

  @override
  String get automationCanvasWaitSeconds => 'Seconds';

  @override
  String get automationCanvasWaitUntil => 'Until a time';

  @override
  String get automationCanvasWholeWorkflow => 'The workflow';

  @override
  String get automationCanvasWorkflowId => 'Workflow id';

  @override
  String get automationCanvasWorkflowIdHint =>
      'The id of another workflow this one starts.';

  @override
  String get automationCompareContains => 'contains';

  @override
  String get automationCompareEmpty => 'is empty';

  @override
  String get automationCompareEq => 'is';

  @override
  String get automationCompareGt => 'is more than';

  @override
  String get automationCompareGte => 'is at least';

  @override
  String get automationCompareIn => 'is one of';

  @override
  String get automationCompareLt => 'is less than';

  @override
  String get automationCompareLte => 'is at most';

  @override
  String get automationCompareNeq => 'is not';

  @override
  String get automationCompareNotEmpty => 'is not empty';

  @override
  String automationFieldOwnField(Object name) {
    return 'Field: $name';
  }

  @override
  String get automationFieldPaperAmount => 'Amount';

  @override
  String get automationFieldPaperCurrency => 'Currency';

  @override
  String get automationFieldPaperNumber => 'Paper number';

  @override
  String get automationFieldPaperStatus => 'Status';

  @override
  String get automationFieldPaperStep => 'Stage number';

  @override
  String get automationFieldPaperSummary => 'Summary';

  @override
  String get automationFieldPaperTypeCode => 'Document type';

  @override
  String get automationNodeKindAction => 'Acts';

  @override
  String get automationNodeKindCondition => 'Checks';

  @override
  String get automationNodeKindEnd => 'Ends';

  @override
  String get automationNodeKindLoop => 'Repeats';

  @override
  String get automationNodeKindTrigger => 'Starts';

  @override
  String get automationNodeKindWait => 'Waits';

  @override
  String get automationRunStatusCancelled => 'Cancelled';

  @override
  String get automationRunStatusFailed => 'Failed';

  @override
  String get automationRunStatusQueued => 'Queued';

  @override
  String get automationRunStatusRunning => 'Running';

  @override
  String get automationRunStatusSucceeded => 'Succeeded';

  @override
  String get automationRunStatusWaiting => 'Waiting';

  @override
  String get automationRunsActsAs => 'Acts as';

  @override
  String get automationRunsAnyStatus => 'Any status';

  @override
  String get automationRunsAnyWorkflow => 'Any workflow';

  @override
  String get automationRunsCancel => 'Cancel this run';

  @override
  String get automationRunsCancelled => 'The run was cancelled.';

  @override
  String get automationRunsColumnsAttempt => 'Attempt';

  @override
  String get automationRunsColumnsBack => 'Came back (raw)';

  @override
  String get automationRunsColumnsError => 'Error';

  @override
  String get automationRunsColumnsEvent => 'Event';

  @override
  String get automationRunsColumnsKind => 'Kind';

  @override
  String get automationRunsColumnsNode => 'Step';

  @override
  String get automationRunsColumnsPaper => 'Paper';

  @override
  String get automationRunsColumnsSent => 'Sent';

  @override
  String get automationRunsColumnsStarted => 'Started';

  @override
  String get automationRunsColumnsTook => 'Took';

  @override
  String get automationRunsColumnsWhy => 'Why';

  @override
  String get automationRunsColumnsWorkflow => 'Workflow';

  @override
  String get automationRunsDetailTitle => 'Run';

  @override
  String get automationRunsDidNothing => 'nothing sent';

  @override
  String get automationRunsDidRaisePaper => 'raised a paper';

  @override
  String get automationRunsDidStart => 'started the run';

  @override
  String automationRunsDidWait(Object until) {
    return 'waited until $until';
  }

  @override
  String get automationRunsDidWaitShort => 'waited';

  @override
  String get automationRunsDraftPaper => 'Draft paper';

  @override
  String automationRunsDurationMinutes(Object value) {
    return '$value min';
  }

  @override
  String automationRunsDurationMs(Object value) {
    return '$value ms';
  }

  @override
  String automationRunsDurationSeconds(Object value) {
    return '$value s';
  }

  @override
  String get automationRunsEmpty => 'No run has happened yet.';

  @override
  String automationRunsLeftOut(Object fields) {
    return 'left out: $fields';
  }

  @override
  String get automationRunsLeftOutHint =>
      'This field was not in the body because a rule hides it from the account the workflow acts as, or the run never held it. The step still ran.';

  @override
  String get automationRunsNoSteps => 'No step has run yet.';

  @override
  String get automationRunsNodeGone => 'A step that is no longer on the canvas';

  @override
  String get automationRunsOpen => 'Open';

  @override
  String automationRunsPapersRaised(Object count) {
    return '$count papers';
  }

  @override
  String get automationRunsReasonUnknown => 'The engine did not say why.';

  @override
  String get automationRunsReplay => 'Replay';

  @override
  String get automationRunsReplayed => 'The step was queued again.';

  @override
  String get automationRunsStep => 'Step';

  @override
  String get automationRunsSubtitle =>
      'What the automations actually did: every run, the step that failed and why, and what can be done about it.';

  @override
  String get automationRunsVerdictCancelled =>
      'Cancelled. Nothing else will run.';

  @override
  String automationRunsVerdictCancelledBy(Object name) {
    return 'Cancelled by $name. Nothing else will run.';
  }

  @override
  String automationRunsVerdictFailed(Object where) {
    return 'Stopped at $where';
  }

  @override
  String get automationRunsVerdictReplay => 'Replay that step to try again.';

  @override
  String get automationRunsVerdictRunning => 'Running now.';

  @override
  String get automationRunsVerdictSucceeded =>
      'Finished. Nothing is waiting on this run.';

  @override
  String automationRunsVerdictWaiting(Object where) {
    return 'Waiting at $where';
  }

  @override
  String automationRunsVerdictWaitingUntil(Object until) {
    return 'until $until.';
  }

  @override
  String get automationRunsWorkflowGone => 'A workflow that is no longer there';

  @override
  String get automationStepStatusCancelled => 'Cancelled';

  @override
  String get automationStepStatusDead => 'Dead';

  @override
  String get automationStepStatusFailed => 'Failed';

  @override
  String get automationStepStatusPending => 'Pending';

  @override
  String get automationStepStatusRunning => 'Running';

  @override
  String get automationStepStatusSkipped => 'Skipped';

  @override
  String get automationStepStatusSucceeded => 'Succeeded';

  @override
  String get automationStepStatusWaiting => 'Waiting';

  @override
  String get automationTabsBoard => 'Board';

  @override
  String get automationTabsRuns => 'Runs';

  @override
  String get automationTabsWorkflows => 'Workflows';

  @override
  String get automationTriggerKindDeadlinePassed => 'A deadline passes';

  @override
  String get automationTriggerKindFieldChanged => 'A field changes';

  @override
  String get automationTriggerKindPaperCreated => 'A paper is created';

  @override
  String get automationTriggerKindPaperStatus => 'A paper reaches a status';

  @override
  String get automationTriggerKindPaperSubmitted => 'A paper is submitted';

  @override
  String get automationTriggerKindSchedule => 'A scheduled time';

  @override
  String get automationTriggerKindStageApproved => 'A stage is approved';

  @override
  String get automationTriggerKindStageReturned => 'A stage is returned';

  @override
  String get automationTriggerKindWebhook => 'A webhook arrives';

  @override
  String get automationWorkflowsActingAccount => 'Acts as';

  @override
  String get automationWorkflowsActingHint =>
      'The workflow acts as this account. Every grant, paper right and permission that account holds applies to it, and nothing more.';

  @override
  String get automationWorkflowsAllFactories => 'All factories';

  @override
  String get automationWorkflowsArchive => 'Archive';

  @override
  String get automationWorkflowsArchived => 'Workflow archived';

  @override
  String get automationWorkflowsCreate => 'Create';

  @override
  String get automationWorkflowsEmpty => 'No workflow yet';

  @override
  String get automationWorkflowsEmptyBody =>
      'A workflow starts with a trigger - a paper submitted, a stage approved, a webhook, a time - and then does something: raises a paper, sets a field, assigns a stage, approves or returns through the same path a person uses, calls an external system, or notifies people. Create one below, then build it on the canvas.';

  @override
  String get automationWorkflowsFactory => 'Factory';

  @override
  String automationWorkflowsFailedCount(Object count) {
    return '$count failed';
  }

  @override
  String get automationWorkflowsHealth => 'Health';

  @override
  String get automationWorkflowsHealthy => 'Ready';

  @override
  String get automationWorkflowsName => 'Workflow';

  @override
  String get automationWorkflowsNameAr => 'Name in Arabic';

  @override
  String get automationWorkflowsNameEn => 'Name in English';

  @override
  String get automationWorkflowsNeverPublished => 'Not published';

  @override
  String get automationWorkflowsNew => 'New workflow';

  @override
  String get automationWorkflowsOpen => 'Open';

  @override
  String automationWorkflowsOverviewDead(Object count) {
    return '$count steps gave up';
  }

  @override
  String automationWorkflowsOverviewLive(Object count) {
    return '$count live';
  }

  @override
  String automationWorkflowsOverviewRuns(Object count) {
    return '$count runs today';
  }

  @override
  String automationWorkflowsOverviewWorkflows(Object count) {
    return '$count workflows';
  }

  @override
  String get automationWorkflowsOwner => 'Who is told when it fails';

  @override
  String get automationWorkflowsPause => 'Pause';

  @override
  String get automationWorkflowsPaused => 'Workflow paused';

  @override
  String get automationWorkflowsPublish => 'Publish';

  @override
  String get automationWorkflowsPublished => 'Workflow published';

  @override
  String get automationWorkflowsResume => 'Resume';

  @override
  String get automationWorkflowsResumed => 'Workflow resumed';

  @override
  String get automationWorkflowsRuns24h => 'Runs today';

  @override
  String get automationWorkflowsStateDraft => 'Draft';

  @override
  String get automationWorkflowsStateLive => 'Live';

  @override
  String get automationWorkflowsStatePaused => 'Paused';

  @override
  String get automationWorkflowsSubtitle =>
      'What runs by itself: one trigger, the conditions it checks, and what it does. A workflow is configuration - no code, and nothing about your document types written into it.';

  @override
  String get automationWorkflowsTitle => 'Workflows';

  @override
  String get automationWorkflowsTrigger => 'Trigger';

  @override
  String get automationWorkflowsVersion => 'Version';

  @override
  String get commonBack => 'Back';

  @override
  String get commonEdit => 'Edit';

  @override
  String get detailOrAnyoneGranted => ', or anyone granted this stage';

  @override
  String get errorsDetailAccountUnknown =>
      'An account this workflow names does not exist.';

  @override
  String get errorsDetailActingAccountNotAllowed =>
      'The account this workflow acts as no longer holds what this step needs. Grant it, or point the workflow at another account.';

  @override
  String get errorsDetailActingAccountUnavailable =>
      'The account this workflow acts as is disabled, suspended, or waiting to change its password, so the step stopped.';

  @override
  String get errorsDetailActionUnknown =>
      'A card is set to do something that is not configured.';

  @override
  String get errorsDetailAssignmentRefused =>
      'The stage could not be assigned: the account this workflow acts as cannot hand it over, or that person cannot hold it.';

  @override
  String get errorsDetailAttemptExhausted =>
      'Every attempt failed, so the step gave up.';

  @override
  String get errorsDetailAutomationReadRefused =>
      'The account this workflow acts as may not read this paper through automation, so the step did not run.';

  @override
  String get errorsDetailBranchIncomplete =>
      'A condition needs both ways out: the side when it is true and the side when it is not.';

  @override
  String get errorsDetailConditionNotMet =>
      'The condition was not met, so nothing was done.';

  @override
  String get errorsDetailDefinitionInvalid =>
      'This workflow is not a shape the engine can run. Check the cards and the links between them.';

  @override
  String get errorsDetailEdgeInvalid =>
      'A link on this workflow is not valid: it points nowhere, loops back on itself, or closes a circle.';

  @override
  String get errorsDetailEventWriteFailed =>
      'The event this run belongs to could not be recorded, so the run was not started.';

  @override
  String get errorsDetailFieldUnknown =>
      'A field this workflow names does not belong to the document type it uses.';

  @override
  String get errorsDetailForbidden =>
      'This right cannot be granted here: it belongs to the CFO, the GM or the Administrator, and only they can hold it.';

  @override
  String get errorsDetailInternalError =>
      'Something failed inside the engine. The error is in the log.';

  @override
  String get errorsDetailLoopLimitReached =>
      'The list is longer than the loop allows.';

  @override
  String get errorsDetailLoopNested => 'A loop cannot sit inside another loop.';

  @override
  String get errorsDetailLoopUnbounded =>
      'A loop needs a body, an exit, and a way back to itself, so its number of repeats is bounded.';

  @override
  String get errorsDetailNodeUnknown =>
      'A card on this workflow is not one the engine knows.';

  @override
  String get errorsDetailNodeUnreachable =>
      'A card cannot be reached from the trigger, so nothing will ever run it.';

  @override
  String get errorsDetailNotificationRefused => 'Nobody was found to notify.';

  @override
  String get errorsDetailOutboundHttpError =>
      'The outside system answered with an error.';

  @override
  String get errorsDetailOutboundNetworkError =>
      'The outside system could not be reached.';

  @override
  String get errorsDetailOutboundTimeout =>
      'The outside system did not answer in time.';

  @override
  String get errorsDetailPaperCreateRefused =>
      'The paper could not be created: the account this workflow acts as is not allowed to raise it.';

  @override
  String get errorsDetailPaperNotDecidable =>
      'The paper is not at a stage that can be decided.';

  @override
  String get errorsDetailPaperNotFound =>
      'The paper this step works on does not exist.';

  @override
  String get errorsDetailPayloadInvalid =>
      'The payload is not what this endpoint expects.';

  @override
  String get errorsDetailPayloadTooLarge =>
      'The payload is larger than this installation accepts.';

  @override
  String get errorsDetailRateLimited =>
      'Too many calls on this token; try again in a minute.';

  @override
  String get errorsDetailRecursionLimit =>
      'This would start too many workflows inside each other.';

  @override
  String get errorsDetailRoleUnknown =>
      'A role this workflow names does not exist.';

  @override
  String get errorsDetailRunCancelled => 'A person stopped this run.';

  @override
  String get errorsDetailStageUnknown =>
      'A stage this workflow names does not belong to the cycle.';

  @override
  String get errorsDetailStaleLeaseRecovered =>
      'The process holding this step stopped; the step was taken back and run again.';

  @override
  String get errorsDetailStatusUnknown =>
      'A status this workflow names does not belong to the document type.';

  @override
  String get errorsDetailStepNotOpen => 'No stage is open on the paper.';

  @override
  String errorsDetailTemplatePathUnknown(Object braces) {
    return 'Something in $braces names a value that does not exist.';
  }

  @override
  String get errorsDetailTimeoutOutOfRange =>
      'The timeout is outside what the engine allows.';

  @override
  String get errorsDetailTokenUnknown =>
      'This webhook token is not one of ours.';

  @override
  String get errorsDetailTriggerDuplicate =>
      'A workflow has one trigger, not two.';

  @override
  String get errorsDetailTriggerMissing => 'A workflow needs one trigger.';

  @override
  String get errorsDetailTriggerUnknown =>
      'The trigger is missing something it needs.';

  @override
  String get errorsDetailTypeUnknown =>
      'A document type this workflow names does not exist.';

  @override
  String get errorsDetailUrlInvalid => 'The address is not a valid URL.';

  @override
  String get errorsDetailVersionNotPublished =>
      'This workflow has no published version to run.';

  @override
  String get errorsDetailWaitTooLong =>
      'The wait is longer than the engine allows.';

  @override
  String get errorsDetailWebhookNotForThisWorkflow =>
      'This webhook belongs to another workflow, so this workflow did not start.';

  @override
  String get errorsDetailWorkflowArchived => 'This workflow is archived.';

  @override
  String get errorsDetailWorkflowUnknown =>
      'The workflow this card starts does not exist.';

  @override
  String get integrationsStateFailed => 'Failed';

  @override
  String get integrationsStateOk => 'Sent';

  @override
  String get navRules => 'Rules';

  @override
  String get rulesChoose => 'Choose';

  @override
  String get rulesCodeLabel => 'Rule code';

  @override
  String get rulesColumnAction => 'Action';

  @override
  String get rulesColumnEffect => 'Effect';

  @override
  String get rulesColumnExpires => 'Expires';

  @override
  String get rulesColumnOrigin => 'Written by';

  @override
  String get rulesColumnPriority => 'Order';

  @override
  String get rulesColumnResource => 'On what';

  @override
  String get rulesColumnSubject => 'Who';

  @override
  String get rulesColumnWhen => 'When';

  @override
  String get rulesConditionAdd => 'Add a condition';

  @override
  String get rulesConditionAll => 'all of them';

  @override
  String get rulesConditionAny => 'any of them';

  @override
  String get rulesConditionFact => 'What to read';

  @override
  String get rulesConditionIntro =>
      'A rule without a condition applies to every paper. A condition makes it about this paper: its amount, its type, its department, its status, the stage, or the person.';

  @override
  String get rulesConditionListHint => 'Separate values with a comma';

  @override
  String get rulesConditionMode => 'Match';

  @override
  String get rulesConditionOp => 'Compared with';

  @override
  String get rulesConditionRemove => 'Remove';

  @override
  String get rulesConditionTitle => 'When it applies';

  @override
  String get rulesConditionValue => 'Value';

  @override
  String get rulesDeleted => 'The rule is removed';

  @override
  String get rulesEdit => 'Edit rule';

  @override
  String get rulesEffectAllow => 'Allow';

  @override
  String get rulesEffectDeny => 'Deny';

  @override
  String get rulesEffectHardDeny => 'Hard deny';

  @override
  String get rulesFactNow => 'The time now';

  @override
  String get rulesFactPaperAmount => 'The amount';

  @override
  String get rulesFactPaperCreator => 'Who created it';

  @override
  String get rulesFactPaperDepartment => 'The department of the paper';

  @override
  String get rulesFactPaperFactory => 'The factory of the paper';

  @override
  String get rulesFactPaperStatus => 'The status';

  @override
  String get rulesFactPaperStep => 'The stage';

  @override
  String get rulesFactPaperType => 'The document type';

  @override
  String get rulesFactPersonDepartment => 'Their department';

  @override
  String get rulesFactPersonFactory => 'Their factory';

  @override
  String get rulesFactPersonId => 'The person';

  @override
  String get rulesFactPersonRole => 'Their role';

  @override
  String get rulesFieldAction => 'Action';

  @override
  String get rulesFieldDenyIsFinal =>
      'A deny here cannot be overridden by any rule, at any level. It is the strongest thing you can write.';

  @override
  String get rulesFieldDepartment => 'Department';

  @override
  String get rulesFieldEffect => 'Allow or deny';

  @override
  String get rulesFieldExpiry => 'Expires at (optional)';

  @override
  String get rulesFieldFactory => 'Factory';

  @override
  String get rulesFieldFieldName => 'Field key';

  @override
  String get rulesFieldFrom => 'From factory';

  @override
  String get rulesFieldHardDeny => 'Hard deny: nobody can be allowed around it';

  @override
  String get rulesFieldHardDenyHint =>
      'A hard deny is checked first. No rule on a person can override it, and the screen marks it as its own kind of row.';

  @override
  String get rulesFieldNote => 'Note';

  @override
  String get rulesFieldPaperId => 'Paper id';

  @override
  String get rulesFieldPerson => 'Person';

  @override
  String get rulesFieldPriority => 'Order among equal rules';

  @override
  String get rulesFieldResource => 'What it covers';

  @override
  String get rulesFieldRole => 'Role';

  @override
  String get rulesFieldSoftDeny =>
      'Only stop this rule from granting anything: a more specific rule can still allow it';

  @override
  String get rulesFieldSoftDenyHint =>
      'This is the soft kind of deny. It says \"this rule grants nothing\" rather than \"nobody may do this\", so a rule on one person or one stage can still allow it.';

  @override
  String get rulesFieldStage => 'Stage of a cycle';

  @override
  String get rulesFieldSubject => 'Who the rule is about';

  @override
  String get rulesFieldTo => 'To factory';

  @override
  String get rulesFieldType => 'Document type';

  @override
  String get rulesGeneratedShown => 'Hide the rules the access screen writes';

  @override
  String rulesGeneratedToggle(Object count) {
    return 'Show the $count rules the access screen writes';
  }

  @override
  String rulesHistoryBy(Object name, Object when) {
    return 'by $name on $when';
  }

  @override
  String rulesHistoryChangedWords(Object after, Object before) {
    return 'Changed from \"$before\" to \"$after\"';
  }

  @override
  String get rulesHistoryCreate => 'Created';

  @override
  String rulesHistoryCreatedWords(Object sentence) {
    return 'Created: $sentence';
  }

  @override
  String get rulesHistoryDelete => 'Removed';

  @override
  String get rulesHistoryEmpty => 'No rule has been changed yet';

  @override
  String get rulesHistoryIntro =>
      'Every change to a rule, with who made it and when.';

  @override
  String rulesHistoryRemovedWords(Object sentence) {
    return 'Removed: $sentence';
  }

  @override
  String get rulesHistoryTitle => 'Change log';

  @override
  String get rulesHistoryUpdate => 'Changed';

  @override
  String get rulesIntro =>
      'Every check in Flow reads a rule. Nothing gets through without one.';

  @override
  String get rulesListTitle => 'The rules';

  @override
  String get rulesManualOnly =>
      'Showing the rules written here. Nothing written by hand yet.';

  @override
  String get rulesNever => 'Never';

  @override
  String get rulesNew => 'New rule';

  @override
  String get rulesOpEq => 'is';

  @override
  String get rulesOpGt => 'is more than';

  @override
  String get rulesOpGte => 'is at least';

  @override
  String get rulesOpIn => 'is one of';

  @override
  String get rulesOpIsNull => 'is empty';

  @override
  String get rulesOpLt => 'is less than';

  @override
  String get rulesOpLte => 'is at most';

  @override
  String get rulesOpNeq => 'is not';

  @override
  String get rulesOpNotIn => 'is none of';

  @override
  String get rulesOpNotNull => 'is not empty';

  @override
  String get rulesOriginGenerated => 'The access screen';

  @override
  String get rulesOriginManual => 'The rules screen';

  @override
  String get rulesResourceDepartment => 'One department';

  @override
  String get rulesResourceDocumentType => 'A document type';

  @override
  String get rulesResourceFactory => 'One factory';

  @override
  String get rulesResourceField => 'One field';

  @override
  String get rulesResourceGlobal => 'Everything';

  @override
  String get rulesResourceOwnDepartment => 'Their own department';

  @override
  String get rulesResourceOwnFactories => 'Their own factories';

  @override
  String get rulesResourcePaper => 'One paper';

  @override
  String get rulesResourceReport => 'A report';

  @override
  String get rulesResourceRoute => 'A route between factories';

  @override
  String get rulesResourceScreen => 'A screen';

  @override
  String get rulesResourceStep => 'a stage of a cycle';

  @override
  String get rulesResourceWordAReport => 'a report';

  @override
  String get rulesResourceWordAScreen => 'a screen';

  @override
  String get rulesResourceWordEverything => 'everything';

  @override
  String get rulesResourceWordOneDepartment => 'one department';

  @override
  String get rulesResourceWordOneFactory => 'one factory';

  @override
  String rulesResourceWordOneField(Object name) {
    return 'the field $name';
  }

  @override
  String get rulesResourceWordOnePaper => 'one paper';

  @override
  String get rulesResourceWordOwnDepartment => 'their own department';

  @override
  String get rulesResourceWordOwnFactories => 'their own factories';

  @override
  String rulesResourceWordRoute(Object from, Object to) {
    return 'the route $from to $to';
  }

  @override
  String get rulesResourceWordStep => 'a stage of a cycle';

  @override
  String rulesResourceWordType(Object name) {
    return '$name';
  }

  @override
  String get rulesSaved => 'The rule is saved';

  @override
  String get rulesSearch => 'Find a rule';

  @override
  String get rulesSearchHint => 'An action, a rule code or a note';

  @override
  String rulesSentence(
    Object action,
    Object effect,
    Object resource,
    Object subject,
  ) {
    return '$effect $action on $resource for $subject';
  }

  @override
  String rulesSentenceWhen(Object condition, Object sentence) {
    return '$sentence, when $condition';
  }

  @override
  String rulesStageNo(Object n) {
    return 'stage $n';
  }

  @override
  String get rulesSubjectDepartment => 'A department';

  @override
  String get rulesSubjectEveryone => 'Everyone';

  @override
  String get rulesSubjectFactory => 'A factory';

  @override
  String get rulesSubjectPerson => 'One person';

  @override
  String get rulesSubjectRole => 'A role';

  @override
  String rulesSubjectWordDepartment(Object name) {
    return 'the department $name';
  }

  @override
  String get rulesSubjectWordEveryone => 'everyone';

  @override
  String rulesSubjectWordFactory(Object code) {
    return 'the factory $code';
  }

  @override
  String rulesSubjectWordPerson(Object name) {
    return '$name';
  }

  @override
  String rulesSubjectWordRole(Object role) {
    return 'the role $role';
  }

  @override
  String get rulesTitle => 'Rules and permissions';

  @override
  String get rulesWhoAllowed => 'Can';

  @override
  String get rulesWhoAnswer => 'Answer';

  @override
  String get rulesWhoIntro =>
      'Every action for one person, allowed or refused, with the rule that decided.';

  @override
  String get rulesWhoRefused => 'Cannot';

  @override
  String get rulesWhoTitle => 'Who can do what';

  @override
  String get rulesWhyAction => 'Action';

  @override
  String get rulesWhyAllowed => 'Allowed';

  @override
  String get rulesWhyAsk => 'Answer why';

  @override
  String get rulesWhyDecided => 'Decided';

  @override
  String get rulesWhyDecidedBy => 'Deciding rule';

  @override
  String get rulesWhyEmpty => 'Nothing to explain yet';

  @override
  String rulesWhyExpired(Object codes) {
    return 'Rules that had run out: $codes';
  }

  @override
  String rulesWhyHardDenyNamed(Object sentence) {
    return 'A hard deny refused this: $sentence. No rule on the person can be allowed around it.';
  }

  @override
  String rulesWhyHardDenySentence(Object code) {
    return 'A hard deny refused this: $code. No rule on the person can be allowed around it.';
  }

  @override
  String get rulesWhyIntro =>
      'Ask for one person and one paper: which rules applied, in order, and which one decided.';

  @override
  String get rulesWhyNoRule => 'No rule allowed it';

  @override
  String get rulesWhyNoRuleSentence =>
      'No rule allowed this. Nothing gets through without a rule, so the answer is no.';

  @override
  String get rulesWhyPaper => 'Paper id (optional)';

  @override
  String get rulesWhyPaperHint => 'Leave empty to ask about the whole product';

  @override
  String get rulesWhyPerson => 'Person';

  @override
  String get rulesWhyRefused => 'Refused';

  @override
  String rulesWhyRuleSentence(Object code) {
    return 'The rule that decided is $code.';
  }

  @override
  String rulesWhySentenceNamed(Object sentence) {
    return 'The rule that decided: $sentence';
  }

  @override
  String get rulesWhyTitle => 'Why';

  @override
  String get automationReadOnlyWorkflows =>
      'Read-only on the phone: you see every workflow, its state and what it last did. Building, editing and publishing a workflow stay on the web.';

  @override
  String get automationReadOnlyRuns =>
      'Read-only on the phone: cancelling a run and replaying a step stay on the web.';

  @override
  String get budgetsReadOnly =>
      'Read-only for your role: what is left, what is spent and what is spoken for. Setting an allocation needs the budgets permission.';

  @override
  String get dashboardsListOnly =>
      'The same figures, charts and CSV export as the web.';

  @override
  String get adminDescEInvoicing =>
      'The factory\'s registration number, its rates, and the invoice a paper carries.';

  @override
  String automationRunsVerdictWaitingNoDate(Object where) {
    return 'Waiting at $where.';
  }

  @override
  String detailFieldsNotShared(Object fields) {
    return 'Not shared with you: $fields';
  }

  @override
  String etaAccepted(Object uuid) {
    return 'Accepted for processing, document id $uuid';
  }

  @override
  String get etaActivityCode => 'Activity code';

  @override
  String get etaActivityCodeHint => 'Four digits, from the tax registration';

  @override
  String get etaAddLine => 'Add a line';

  @override
  String get etaAddRate => 'Add the rate';

  @override
  String get etaAttempt => 'Attempt';

  @override
  String get etaAttemptsHint =>
      'Every call is kept, with the Tax Authority\'s own answer. Flow never retries on its own: an identical submission inside ten minutes is treated as a duplicate.';

  @override
  String get etaAttemptsTitle => 'What was sent, and what came back';

  @override
  String get etaBackToPaper => 'Back to the paper';

  @override
  String get etaBranchId => 'Branch code';

  @override
  String get etaBranchIdHint => 'The branch registered for this factory';

  @override
  String get etaBridgeReady =>
      'The signing bridge is configured. Signing happens on the machine that holds the token.';

  @override
  String get etaBuildingNumber => 'Building number';

  @override
  String get etaChooseTax => 'Choose a rate';

  @override
  String get etaClientId => 'System client id';

  @override
  String get etaClientIdHint =>
      'The id the Tax Authority issued for this factory\'s system';

  @override
  String get etaClientSecret => 'System client secret';

  @override
  String get etaClientSecretHint => 'Written once and never shown again';

  @override
  String get etaClientSecretStored =>
      'A secret is stored. Leave this empty to keep it, or type a new one to replace it.';

  @override
  String get etaCode => 'Tax code';

  @override
  String get etaDiscountRate => 'Discount %';

  @override
  String get etaDocumentStatusAccepted => 'Accepted for processing';

  @override
  String get etaDocumentStatusFailed => 'Failed';

  @override
  String get etaDocumentStatusGenerated => 'Built, not signed';

  @override
  String get etaDocumentStatusInvalid => 'Invalid';

  @override
  String get etaDocumentStatusRejected => 'Rejected';

  @override
  String get etaDocumentStatusSigned => 'Signed, not sent';

  @override
  String get etaDocumentStatusSubmitted => 'Sent, waiting';

  @override
  String get etaEnvironment => 'Environment';

  @override
  String get etaEnvironmentHint =>
      'Preproduction is the test portal. Nothing sent there reaches the Tax Authority.';

  @override
  String get etaEtaUuid => 'ETA document id';

  @override
  String get etaFactory => 'Factory';

  @override
  String get etaGenerate => 'Build the invoice';

  @override
  String get etaGenerateHint =>
      'Builds the document from this paper and the factory\'s own settings, and checks it against the Tax Authority\'s rules before anything is signed.';

  @override
  String etaGenerated(Object total) {
    return 'Built, total $total. Nothing has been signed or sent.';
  }

  @override
  String get etaGovernate => 'Governorate';

  @override
  String get etaHash => 'Signed hash';

  @override
  String get etaHttpStatus => 'Answer';

  @override
  String get etaIdentityTitle => 'The factory at the Tax Authority';

  @override
  String get etaInvoiceDate => 'Invoice date';

  @override
  String get etaItemCode => 'Item code';

  @override
  String get etaItemType => 'Code scheme';

  @override
  String get etaLandmark => 'Landmark';

  @override
  String get etaLegal =>
      'Flow builds and signs the invoice; the Tax Authority accepts or rejects it. An accepted document is not a filed return.';

  @override
  String get etaLineDescription => 'Description';

  @override
  String etaLinesHint(Object amount) {
    return 'The total built from these lines has to equal the paper\'s amount ($amount). Anything else is refused, because an invoice that disagrees with its paper is a mistake.';
  }

  @override
  String get etaLinesTitle => 'The lines, as they are on the paper';

  @override
  String get etaMessage => 'Message';

  @override
  String get etaName => 'Name';

  @override
  String get etaNameAr => 'Name in Arabic';

  @override
  String get etaNameEn => 'Name in English';

  @override
  String get etaNoAttempts => 'Nothing sent yet';

  @override
  String get etaNoAttemptsBody =>
      'Nothing for this document has left Flow. A row appears here after it is signed and sent, with what the Tax Authority answered.';

  @override
  String get etaNoBridge =>
      'No signing bridge is configured on this installation, so nothing can be signed here.';

  @override
  String get etaNoCredentials =>
      'This factory has no Tax Authority client id and secret yet, so Flow cannot send anything from here. An administrator enters them on the E-invoicing settings screen.';

  @override
  String get etaNoDocument => 'No document built yet';

  @override
  String get etaNoDocumentBody =>
      'Fill the receiver and the lines, then build the invoice to see exactly what would be signed.';

  @override
  String get etaNoRates => 'No rates yet';

  @override
  String get etaNoRatesBody =>
      'Add the tax code this factory charges, with its own rate, before an invoice can be built.';

  @override
  String etaNotAccepted(Object code) {
    return 'Not accepted: $code';
  }

  @override
  String get etaNotConfigured => 'This factory has no e-invoice identity yet';

  @override
  String get etaNotConfiguredBody =>
      'An administrator has to enter the registration number, the activity code and the address before an invoice can be built from this paper.';

  @override
  String get etaNotSignedYet =>
      'Built and checked, not signed: it has not been sent, and the Tax Authority has not seen it.';

  @override
  String get etaOpenOnPaper => 'E-invoice on this paper';

  @override
  String get etaOpenSettings => 'Open the e-invoicing settings';

  @override
  String get etaOutcome => 'Outcome';

  @override
  String get etaPaperTitle => 'The e-invoice on this paper';

  @override
  String get etaPaymentTerms => 'Payment terms';

  @override
  String get etaPostalCode => 'Postal code';

  @override
  String get etaPreproduction => 'Preproduction';

  @override
  String get etaPreviewTitle => 'The document, before anything is sent';

  @override
  String get etaProduction => 'Production';

  @override
  String get etaQr => 'QR';

  @override
  String get etaQrReasonAwaitingEtaUuid =>
      'The QR appears after the Tax Authority accepts the document and assigns it an id.';

  @override
  String get etaQrReasonAwaitingLongId =>
      'The Tax Authority has not returned the long id yet.';

  @override
  String get etaQrReasonNoTemplate =>
      'No verification link is set for this factory yet, so there is nothing for the QR to point at.';

  @override
  String get etaQrReasonTemplateInvalid =>
      'The verification link set for this factory has no document id placeholder.';

  @override
  String get etaQuantity => 'Quantity';

  @override
  String get etaRate => 'Rate';

  @override
  String get etaRateHint => 'A percentage, e.g. 14';

  @override
  String get etaRatesHint =>
      'Every line on an invoice picks one of these. The rate comes from here, never from the paper.';

  @override
  String get etaRatesTitle => 'The rates this factory charges';

  @override
  String get etaReceiverB => 'A business in Egypt';

  @override
  String get etaReceiverF => 'A foreign buyer';

  @override
  String get etaReceiverId => 'Receiver registration number';

  @override
  String get etaReceiverIdHint =>
      'Nine digits for a business, fourteen for a person';

  @override
  String get etaReceiverName => 'Receiver name';

  @override
  String get etaReceiverP => 'A person';

  @override
  String get etaReceiverTitle => 'Who the paper invoices';

  @override
  String get etaReceiverType => 'Receiver type';

  @override
  String get etaRegionCity => 'City or region';

  @override
  String get etaRegisteredName => 'Registered name';

  @override
  String get etaRemoved => 'Removed';

  @override
  String get etaRin => 'Registration number';

  @override
  String get etaRinHint => 'Nine digits, as registered with the Tax Authority';

  @override
  String get etaSaveData => 'Save the invoice data';

  @override
  String get etaSaved => 'Saved';

  @override
  String get etaSecretStored => 'Secret stored';

  @override
  String etaSerialPattern(Object code) {
    return 'Flow numbers a paper as $code-TYPE-YEAR-NUMBER. The reference sent to ETA is that number, with the prefix set below in front of it.';
  }

  @override
  String get etaSerialPrefix => 'Serial prefix';

  @override
  String get etaSerialPrefixHint =>
      'Put in front of the paper\'s number in the reference ETA keeps. Empty means the number alone.';

  @override
  String get etaSettingsSubtitle =>
      'What the Egyptian Tax Authority knows about this factory, and the rates it charges. Nothing here has a default: without a registration number and a rate, no invoice can be issued.';

  @override
  String get etaSettingsTitle => 'E-invoicing';

  @override
  String get etaSign => 'Sign with the company\'s token';

  @override
  String get etaSigned => 'Signed on the operator\'s machine';

  @override
  String get etaStatus => 'Status';

  @override
  String get etaStreet => 'Street';

  @override
  String get etaSubmit => 'Send to the Tax Authority';

  @override
  String get etaSubtype => 'Subtype';

  @override
  String get etaSubtypeHint =>
      'From the Tax Authority\'s table, e.g. V009 for a general sale';

  @override
  String get etaTaxT1 => 'Value added tax';

  @override
  String get etaTaxT10 => 'Municipality fees';

  @override
  String get etaTaxT11 => 'Medical insurance fee';

  @override
  String get etaTaxT12 => 'Other fees';

  @override
  String get etaTaxT2 => 'Table tax, percentage';

  @override
  String get etaTaxT3 => 'Table tax, fixed amount';

  @override
  String get etaTaxT4 => 'Withholding tax';

  @override
  String get etaTaxT5 => 'Stamping tax, percentage';

  @override
  String get etaTaxT6 => 'Stamping tax, fixed amount';

  @override
  String get etaTaxT7 => 'Entertainment tax';

  @override
  String get etaTaxT8 => 'Resource development fee';

  @override
  String get etaTaxT9 => 'Service charges';

  @override
  String get etaTaxLabel => 'Rate used';

  @override
  String get etaUnitPrice => 'Unit price';

  @override
  String get etaUnitType => 'Unit';

  @override
  String get etaVerificationUrl => 'Verification link';

  @override
  String etaVerificationUrlHint(Object longId, Object uuid) {
    return 'The address a reader reaches when scanning the QR. It must contain $uuid and may contain $longId.';
  }

  @override
  String get etaWhen => 'When';

  @override
  String flowApprovedByNoDate(Object name) {
    return 'Approved by $name';
  }

  @override
  String get integrationsCallFallback => 'A call';

  @override
  String integrationsCallTitle(Object event) {
    return '$event';
  }

  @override
  String get integrationsConnect => 'Connect';

  @override
  String get integrationsConnectOwn => 'Connect your own account';

  @override
  String get integrationsConnectOwnHint =>
      'Add your own account at the outside system. It belongs to you, it is used only when you send a paper through it, and every use is written down with your name on it.';

  @override
  String get integrationsConnection => 'Connection';

  @override
  String get integrationsConnectionsSubtitle =>
      'Your own account at each system Flow talks to. The secret is yours: nobody else uses it unless you share it or hand it on, and no one, not even an administrator, can read it.';

  @override
  String get integrationsConnectionsTitle => 'My connections';

  @override
  String get integrationsCreatedFor => 'Raised for';

  @override
  String get integrationsDocumentType => 'Document type';

  @override
  String integrationsEventCode(Object code) {
    return 'Event code: $code';
  }

  @override
  String get integrationsEventKindConnectionTest => 'The connection was tested';

  @override
  String get integrationsEventKindDocumentSend =>
      'A paper was sent through the connection';

  @override
  String get integrationsEventKindSourcePull =>
      'Records were read from the service';

  @override
  String get integrationsEventKindUpdateFields => 'Fills the paper\'s fields';

  @override
  String get integrationsEveryConnection =>
      'Every connection in the installation';

  @override
  String get integrationsEveryConnectionHint =>
      'You can see that a connection exists, who owns it and whether it is healthy. You cannot read or use its secret, and you cannot read a paper\'s data through it.';

  @override
  String get integrationsFactory => 'Factory';

  @override
  String get integrationsFieldMap => 'Field map';

  @override
  String get integrationsFieldMapHint =>
      'One per line, payload token = paper field. Example: invoiceNumber = invoiceNo';

  @override
  String get integrationsHealthHealthy => 'Healthy';

  @override
  String get integrationsHealthUnhealthy => 'Not answering';

  @override
  String get integrationsHealthUnknown => 'Not tested';

  @override
  String get integrationsIdempotencyField => 'Idempotency field';

  @override
  String get integrationsIdempotencyHint =>
      'The payload field that decides whether this event was already received. The same value twice never makes a second paper.';

  @override
  String integrationsKeyedOn(Object field) {
    return 'keyed on $field';
  }

  @override
  String get integrationsMappingBecomes => 'The payload becomes';

  @override
  String get integrationsMappingRemoved => 'The mapping is gone';

  @override
  String get integrationsMappings => 'What an incoming payload becomes';

  @override
  String get integrationsMappingsHint =>
      'Every inbound payload is turned into a paper by the mapping below. Nothing about the payload\'s shape is written in code: the type, the factory, the person it is raised for and the field map are entered here.';

  @override
  String get integrationsMine => 'My connections';

  @override
  String get integrationsMineShort => 'Mine';

  @override
  String get integrationsNoAnswer => 'No answer was recorded.';

  @override
  String get integrationsNoConnectionHint =>
      'A connection is added from the account that has the right to configure integrations.';

  @override
  String get integrationsNoConnectionTitle => 'You have no connection yet';

  @override
  String get integrationsNoFactoriesYet =>
      'No factories yet. An administrator creates them on the Factories screen, and a paper needs one.';

  @override
  String get integrationsNoMappings =>
      'No mapping yet, so an incoming payload has nothing to become.';

  @override
  String get integrationsNoPayload => 'No payload was recorded.';

  @override
  String get integrationsNoSealBody =>
      'There is no INTEGRATION_SECRET_KEY in the server environment, so a secret cannot be sealed and nothing that needs one can be saved. An administrator sets that key in the server environment and restarts the API; the key is never entered on this screen.';

  @override
  String get integrationsNoSealHint =>
      'Not available until the installation has INTEGRATION_SECRET_KEY.';

  @override
  String get integrationsNoSealTitle =>
      'This installation cannot store a secret yet';

  @override
  String get integrationsNoSendable =>
      'No connection of yours can send this paper yet.';

  @override
  String get integrationsNoShares => 'Not shared with anybody.';

  @override
  String get integrationsNoTypesYet =>
      'No document types yet. An administrator creates them on the Document types screen, then a payload can become a paper of that type.';

  @override
  String get integrationsOwner => 'Owner';

  @override
  String integrationsOwnerIs(Object name) {
    return 'Owner: $name';
  }

  @override
  String get integrationsPerson => 'Person';

  @override
  String get integrationsRawNote =>
      'Raw, exactly as it travelled. Nothing here is translated or rewritten.';

  @override
  String get integrationsReachedAs => 'Reached as';

  @override
  String get integrationsReasonKindConnectionDisabled =>
      'Connection turned off';

  @override
  String get integrationsReasonKindConnectionRevoked => 'Stopped connection';

  @override
  String get integrationsReasonKindShareRevoked => 'Stopped share';

  @override
  String get integrationsReasonKindTokenRevoked => 'Revoked token';

  @override
  String get integrationsRequiredFields => 'Required fields';

  @override
  String get integrationsRequiredHint =>
      'Comma separated. A payload missing one is refused with the field named.';

  @override
  String get integrationsRevokedNotice => 'The connection is stopped';

  @override
  String get integrationsRole => 'Role';

  @override
  String get integrationsSend => 'Send through a connection';

  @override
  String get integrationsSendBody =>
      'The paper travels on that person\'s account. The call is written down with both names on it.';

  @override
  String integrationsSendOwnedBy(Object name) {
    return '$name\'s connection';
  }

  @override
  String integrationsSendThrough(Object name) {
    return 'Send through $name';
  }

  @override
  String get integrationsSendTitle => 'Send through a connection';

  @override
  String get integrationsShare => 'Share';

  @override
  String get integrationsShareRevoked => 'The share is stopped';

  @override
  String get integrationsShareWith => 'Share with';

  @override
  String integrationsSharedBy(Object name) {
    return 'Shared by $name';
  }

  @override
  String get integrationsSharedWithMe => 'Shared with me';

  @override
  String get integrationsSharedWithMeHint =>
      'Somebody gave you their connection. You can use it on a paper you can open, and you see whose it is every time.';

  @override
  String get integrationsSharing => 'Sharing';

  @override
  String get integrationsSharingHint =>
      'Nobody sees this connection until you share it. A share can be taken back at any moment, and the calls waiting on it stop with it.';

  @override
  String get integrationsStatusCode => 'Status code';

  @override
  String get integrationsStop => 'Stop this connection';

  @override
  String get integrationsStopBody =>
      'Its tokens stop working, the calls still waiting become dead letters that say why, and the papers it produced are untouched.';

  @override
  String get integrationsStopHint =>
      'Stopping ends its tokens and the calls waiting on it, and takes it out of every screen. The papers it produced stay where they are.';

  @override
  String get integrationsStopSharing => 'Stop sharing';

  @override
  String get integrationsStopTitle => 'Stop this connection?';

  @override
  String get integrationsSubjectKindRole => 'A role';

  @override
  String get integrationsSubjectKindSite => 'A factory';

  @override
  String get integrationsSubjectKindUser => 'A person';

  @override
  String get integrationsTest => 'Test';

  @override
  String integrationsTestFailed(Object error) {
    return 'Failed: $error';
  }

  @override
  String integrationsTestOk(Object ms) {
    return 'Answered in $ms ms';
  }

  @override
  String get integrationsUsedBy => 'Used by';

  @override
  String get integrationsViaOwn => 'Own connection';

  @override
  String get integrationsViaShare => 'Shared connection';

  @override
  String get integrationsWhatCameBack => 'What came back';

  @override
  String get integrationsWhatCameIn => 'What came in';

  @override
  String get integrationsWhatWentOut => 'What went out';

  @override
  String get navEInvoicing => 'E-invoicing';

  @override
  String notificationsEventsAutomationRunFailed(Object workflow) {
    return 'The automation $workflow stopped before it finished';
  }

  @override
  String get notificationsEventsChatMessage =>
      'A new message on a paper you are on';

  @override
  String notificationsEventsPaperSpawned(
    Object number,
    Object parentNumber,
    Object type,
  ) {
    return '$type $number was raised from $parentNumber';
  }

  @override
  String notificationsEventsUnknownEvent(Object number, Object type) {
    return 'A notice about $type $number';
  }

  @override
  String get workflowsFULLN9 => 'Full nine-stage approval';

  @override
  String get workflowsPRN2 =>
      'Purchase requisition, two stages then purchasing';

  @override
  String get auditActionPublish => 'Published the workflow';

  @override
  String get auditActionSaveDefinition => 'Saved the workflow definition';

  @override
  String get auditActionPause => 'Paused the workflow';

  @override
  String get auditActionResume => 'Resumed the workflow';

  @override
  String get auditActionArchive => 'Archived the workflow';

  @override
  String get auditActionIssueToken => 'Issued a workflow token';

  @override
  String get auditActionReplay => 'Replayed the failed step';

  @override
  String get auditEntityAutomationWorkflow => 'Automation workflow';

  @override
  String get auditEntityAutomationRun => 'Automation run';

  @override
  String get auditEntityAutomationStep => 'Automation step';

  @override
  String get archiveDiscard => 'Discard';

  @override
  String get archiveDiscardBody => 'What you typed will be lost.';

  @override
  String get archiveDiscardTitle => 'Discard this record?';

  @override
  String get archiveKeepEditing => 'Keep editing';

  @override
  String get auditActionAddEndpoint => 'Added an endpoint';

  @override
  String get auditActionAddMapping => 'Added a mapping';

  @override
  String get auditActionAddSource => 'Added a source';

  @override
  String get auditActionAdminEndSessions => 'Ended sessions';

  @override
  String get auditActionAdminResetPassword => 'Reset a password';

  @override
  String get auditActionAnnounce => 'Sent an announcement';

  @override
  String get auditActionAutomationSetField => 'Set a field by automation';

  @override
  String get auditActionBreakGlass => 'Opened an emergency access';

  @override
  String get auditActionConnect => 'Connected an account';

  @override
  String get auditActionDeleteDraft => 'Deleted a draft';

  @override
  String get auditActionDownloadAll => 'Downloaded all files';

  @override
  String get auditActionExport => 'Exported';

  @override
  String get auditActionForward => 'Forwarded';

  @override
  String get auditActionGenerate => 'Generated';

  @override
  String get auditActionImport => 'Imported';

  @override
  String get auditActionManualReminder => 'Sent a reminder';

  @override
  String get auditActionPaperReceived => 'Received the paper original';

  @override
  String get auditActionPaperSent => 'Sent the paper original';

  @override
  String get auditActionPaperTransfer => 'Transferred the paper original';

  @override
  String get auditActionPrinted => 'Printed';

  @override
  String get auditActionReassign => 'Reassigned a stage';

  @override
  String get auditActionReferenceUpdated => 'Wrote a reference field';

  @override
  String get auditActionRegisterDuplicate => 'Registered a duplicate';

  @override
  String get auditActionReject => 'Rejected';

  @override
  String get auditActionRemoveMapping => 'Removed a mapping';

  @override
  String get auditActionRemoveSignature => 'Removed a signature';

  @override
  String get auditActionActivateSignature => 'Made a signature active';

  @override
  String get auditActionCreateSignature => 'Added a signature';

  @override
  String get auditActionReplaceSignature => 'Replaced their signature';

  @override
  String get auditActionSetSignature => 'Set their signature';

  @override
  String get auditActionUpdateSignature => 'Changed a signature';

  @override
  String get auditActionRequest => 'Requested access';

  @override
  String get auditActionRevoke => 'Revoked a token';

  @override
  String get auditActionRevokeShare => 'Revoked a share';

  @override
  String get auditActionSetBudget => 'Set a budget';

  @override
  String get auditActionShare => 'Shared';

  @override
  String get auditActionSign => 'Signed';

  @override
  String get auditActionSpawnedFromParent => 'Raised from a parent paper';

  @override
  String get auditActionUse => 'Used';

  @override
  String get auditActionVersion => 'Saved a version';

  @override
  String get auditEntityAccessRequest => 'Access request';

  @override
  String get auditEntityAccessRule => 'Access rule';

  @override
  String get auditEntityAnnouncement => 'Announcement';

  @override
  String get auditEntityArchivePolicy => 'Archive policy';

  @override
  String get auditEntityConfiguration => 'Configuration';

  @override
  String get auditEntityDepartment => 'Department';

  @override
  String get auditEntityDepartmentBudget => 'Department budget';

  @override
  String get auditEntityDocumentInvoice => 'Invoice';

  @override
  String get auditEntityEtaDocument => 'Tax Authority document';

  @override
  String get auditEntityEtaIssuerProfile => 'Tax Authority profile';

  @override
  String get auditEntityEtaSubmission => 'Tax Authority submission';

  @override
  String get auditEntityEtaTaxCode => 'Tax code';

  @override
  String get auditEntityIntegration => 'Integration';

  @override
  String get auditEntityIntegrationCall => 'Integration call';

  @override
  String get auditEntityUserPaperPermissions => 'Paper permissions';

  @override
  String get auditEntityWorkflow => 'Cycle';

  @override
  String auditEntryCountOne(Object n) {
    return '$n entry';
  }

  @override
  String auditEntryCountOther(Object n) {
    return '$n entries';
  }

  @override
  String get auditFieldAddress => 'Address';

  @override
  String get auditFieldAllocated => 'Allocated';

  @override
  String get auditFieldAllowSelfPayment => 'Allow self payment';

  @override
  String get auditFieldAutoArchiveDays => 'Auto archive days';

  @override
  String get auditFieldAutomation => 'Automation';

  @override
  String get auditFieldBody => 'Body';

  @override
  String get auditFieldBytes => 'Size in bytes';

  @override
  String get auditFieldCapabilityKeys => 'Capabilities';

  @override
  String get auditFieldCount => 'Count';

  @override
  String get auditFieldCounts => 'Counts';

  @override
  String get auditFieldCreatorRoles => 'Creator roles';

  @override
  String get auditFieldDirection => 'Direction';

  @override
  String get auditFieldDueAt => 'Due';

  @override
  String get auditFieldEffect => 'Effect';

  @override
  String get auditFieldEnabled => 'Enabled';

  @override
  String get auditFieldEntitySet => 'Entities';

  @override
  String get auditFieldEnvironment => 'Environment';

  @override
  String get auditFieldError => 'Error';

  @override
  String get auditFieldErrorCode => 'Error code';

  @override
  String get auditFieldEvent => 'Event';

  @override
  String get auditFieldExpiresAt => 'Expires';

  @override
  String get auditFieldField => 'Field';

  @override
  String get auditFieldFiscalYear => 'Fiscal year';

  @override
  String get auditFieldGrants => 'Grants';

  @override
  String get auditFieldHasSecret => 'Secret set';

  @override
  String get auditFieldHidden => 'Hidden';

  @override
  String get auditFieldHolders => 'Holders';

  @override
  String get auditFieldHttpStatus => 'HTTP status';

  @override
  String get auditFieldInvoiceDate => 'Invoice date';

  @override
  String get auditFieldIssues => 'Issues';

  @override
  String get auditFieldJobTitle => 'Job title';

  @override
  String get auditFieldKey => 'Key';

  @override
  String get auditFieldKind => 'Kind';

  @override
  String get auditFieldLines => 'Lines';

  @override
  String get auditFieldMethod => 'Method';

  @override
  String get auditFieldMime => 'MIME type';

  @override
  String get auditFieldMinAttachments => 'Min attachments';

  @override
  String get auditFieldNameAr => 'Name in Arabic';

  @override
  String get auditFieldNameEn => 'Name in English';

  @override
  String get auditFieldNote => 'Note';

  @override
  String get auditFieldNumber => 'Number';

  @override
  String get auditFieldOnBehalfOf => 'On behalf of';

  @override
  String get auditFieldOverrides => 'Overrides';

  @override
  String get auditFieldPermission => 'Permission';

  @override
  String get auditFieldPresent => 'Present';

  @override
  String get auditFieldReceiver => 'Receiver';

  @override
  String get auditFieldRecipients => 'Recipients';

  @override
  String get auditFieldReferenceNo => 'Reference number';

  @override
  String get auditFieldRequired => 'Required';

  @override
  String get auditFieldRequiresSignature => 'Needs a signature';

  @override
  String get auditFieldRevokedTokens => 'Revoked tokens';

  @override
  String get auditFieldRoleCode => 'Role';

  @override
  String get auditFieldRoleCodes => 'Roles';

  @override
  String get auditFieldServiceUrl => 'Service URL';

  @override
  String get auditFieldSessionsEnded => 'Sessions ended';

  @override
  String get auditFieldSigned => 'Signed';

  @override
  String get auditFieldSignedFrom => 'Signed from';

  @override
  String get auditFieldState => 'State';

  @override
  String get auditFieldStatuses => 'Statuses';

  @override
  String get auditFieldSteps => 'Stages';

  @override
  String get auditFieldStoppedCalls => 'Stopped calls';

  @override
  String get auditFieldSubjectKind => 'Subject kind';

  @override
  String get auditFieldTotal => 'Total';

  @override
  String get auditFieldType => 'Type';

  @override
  String get auditFieldTypeCodes => 'Document types';

  @override
  String get auditFieldUrl => 'Address';

  @override
  String get auditFieldValue => 'Value';

  @override
  String get auditFieldVersionNo => 'Version';

  @override
  String get auditFieldVia => 'Via';

  @override
  String get auditFieldViaAutomation => 'Through an automation';

  @override
  String get auditFieldViaShare => 'Through a share';

  @override
  String get auditFieldWarnings => 'Warnings';

  @override
  String get automationStepStatusRetrying => 'Retrying';

  @override
  String get budgetsNoLimit => 'No limit';

  @override
  String get budgetsNoLimitHint =>
      'Zero means no limit: this line does not refuse anything.';

  @override
  String canvasBranchCondition(Object field, Object op, Object value) {
    return '$field $op $value';
  }

  @override
  String get canvasFieldAmount => 'Amount';

  @override
  String get capabilitiesNameAccessRulesManage => 'Write the rules';

  @override
  String get capabilitiesNameAccessRulesView => 'See the rules';

  @override
  String get capabilitiesNameAdminAutomations => 'Configure automations';

  @override
  String get capabilitiesNameAdminBudgets => 'Set budgets';

  @override
  String get capabilitiesNameAdminConfigTransfer =>
      'Move settings between installations';

  @override
  String get capabilitiesNameAdminEta => 'Set up ETA invoicing';

  @override
  String get capabilitiesNameAdminIntegrations => 'Configure integrations';

  @override
  String get capabilitiesNameIntegrationsOwnAccount =>
      'Link your own external account';

  @override
  String get capabilitiesNameDocumentsEtaInvoice => 'Enter an e-invoice';

  @override
  String get capabilitiesNameDocumentsEtaSubmit =>
      'Submit to the tax authority';

  @override
  String get capabilitiesNameDocumentsOpenReceipts => 'Open receipts';

  @override
  String get capabilitiesNameDocumentsRelay => 'Relay a returned paper';

  @override
  String get capabilitiesNameReportsMonitoring => 'Open the monitoring board';

  @override
  String get capabilitiesNameUsersDelete => 'Delete accounts';

  @override
  String get commonNotTranslated => 'Not available';

  @override
  String get datePick => 'Choose a date';

  @override
  String get datePickTime => 'Choose a date and time';

  @override
  String get datePlaceholder => 'dd/mm/yyyy';

  @override
  String get dateTimePlaceholder => 'dd/mm/yyyy hh:mm';

  @override
  String get delegationReasonDelegate => 'choose who the work is delegated to';

  @override
  String get delegationReasonEnd => 'choose when the delegation ends';

  @override
  String get delegationReasonOrder => 'the end must come after the start';

  @override
  String get delegationReasonStart => 'choose when the delegation starts';

  @override
  String get delegationReasonTitle => 'Cannot save yet';

  @override
  String get docadminFieldKeyHint =>
      'Letters and digits, starting with a lowercase letter. Capitals after the first letter are fine: deliveryDate, invoiceNumber.';

  @override
  String get docadminFieldKeyInvalid =>
      'A key starts with a lowercase letter and holds no spaces or underscores.';

  @override
  String get docadminFieldRole => 'Who fills it';

  @override
  String get docadminFieldRoleHint =>
      'A reference field is written by a system outside Flow, after the paper has moved.';

  @override
  String get docadminReasonCode => 'the code needs 2 to 6 capital letters';

  @override
  String get docadminReasonDuplicateKey => 'two fields share a key';

  @override
  String docadminReasonFieldKey(Object n) {
    return 'field $n has a key that starts with a lowercase letter and holds no spaces';
  }

  @override
  String docadminReasonFieldLabels(Object n) {
    return 'field $n needs both an English and an Arabic label';
  }

  @override
  String docadminReasonFieldSelect(Object n) {
    return 'field $n is a choice field with no choices';
  }

  @override
  String get docadminReasonNameAr =>
      'the Arabic name needs at least two letters';

  @override
  String get docadminReasonNameEn =>
      'the English name needs at least two letters';

  @override
  String get docadminReasonRoles =>
      'at least one role must be able to create the paper';

  @override
  String get docadminReasonSteps => 'the cycle needs at least one stage';

  @override
  String get docadminReasonTitle => 'Cannot save yet';

  @override
  String get docadminRoleApprover => 'The person filling the form';

  @override
  String get docadminRoleReference => 'A system outside Flow';

  @override
  String errorsDetailBudgetCurrency(
    Object budgetDepartmentAr,
    Object budgetDepartmentEn,
    Object budgetTypeNameAr,
    Object budgetTypeNameEn,
    Object budgetYear,
    Object currency,
    Object paperCurrency,
  ) {
    return 'The $budgetTypeNameEn budget for $budgetDepartmentEn in $budgetYear is kept in $currency, and this paper is in $paperCurrency. The two amounts cannot be compared: set the paper\'s currency to $currency, or keep the budget in $paperCurrency.';
  }

  @override
  String errorsDetailLinkedParentNotApproved(
    Object parentNumber,
    Object parentStatus,
  ) {
    return 'This paper is linked to $parentNumber ($parentStatus), which is not approved yet.';
  }

  @override
  String errorsDetailOverBudget(
    Object amount,
    Object budgetDepartmentAr,
    Object budgetDepartmentEn,
    Object budgetTypeNameAr,
    Object budgetTypeNameEn,
    Object budgetYear,
    Object currency,
    Object remaining,
  ) {
    return 'This paper asks for $amount $currency, and the $budgetTypeNameEn budget for $budgetDepartmentEn in $budgetYear has $remaining $currency left. Raise the budget, or lower the amount, then send it again.';
  }

  @override
  String get errorsDetailPaperOutOfReach =>
      'The paper is outside the factories this account can reach, so nothing was run.';

  @override
  String get errorsDetailPaperSubmitRefused =>
      'The paper was raised but could not be sent on: the account this workflow acts as is not allowed to send it.';

  @override
  String get errorsDetailRoleTaken =>
      'That role was claimed by someone else a moment ago. Choose another role, or ask the Administrator to give it to them.';

  @override
  String get etaCodeOnly =>
      'The Tax Authority answered with a code and no message.';

  @override
  String get etaMessageMissing => 'No message from the Tax Authority.';

  @override
  String get etaOutcomeAccepted => 'Accepted';

  @override
  String get etaOutcomeFailed => 'Failed';

  @override
  String get etaOutcomeRejected => 'Rejected';

  @override
  String get etaOutcomeLabel => 'Outcome';

  @override
  String get etaOutcomeUnknown => 'Sent, the answer was not recognised';

  @override
  String get integrationsEventKindPushDocument =>
      'Sends the paper and takes its code';

  @override
  String get linkAddRule => 'Add the rule';

  @override
  String get linkCodeField => 'The code comes back in';

  @override
  String get linkCodeFieldHint =>
      'The field the answer carries the code in. Leave it empty when the answer is the record itself.';

  @override
  String get linkEntitySet => 'Entity set';

  @override
  String get linkFieldMap => 'What goes where';

  @override
  String get linkFieldMapHint =>
      'One line per field: what the paper has=what the other system calls it.';

  @override
  String get linkFilter => 'Filter';

  @override
  String get linkFilterHint =>
      'Which records Flow reads. Left empty, it reads the whole set.';

  @override
  String get linkKeyField => 'Key field';

  @override
  String get linkKeyFieldHint =>
      'The field that identifies one record over there.';

  @override
  String linkKeyedOn(Object field) {
    return 'keyed on $field';
  }

  @override
  String get linkNoReferenceField =>
      'This type declares no reference field yet. Add one in the document type first.';

  @override
  String get linkNoRules => 'No rule yet';

  @override
  String get linkNoSources => 'No source yet';

  @override
  String get linkPushHint =>
      'A paper that reaches the status you choose is written to the system of record, and the code it answers with is put on the paper.';

  @override
  String get linkPushNow => 'Send the waiting papers now';

  @override
  String get linkPushNowHint =>
      'The server does this on its own clock as well.';

  @override
  String linkPushRan(Object codes, Object sent) {
    return '$sent sent, $codes codes came back';
  }

  @override
  String get linkPushRules => 'When a paper goes there';

  @override
  String get linkRecordSet => 'Record set';

  @override
  String get linkRecordSetHint => 'The set a new record is written to.';

  @override
  String get linkReferenceField => 'The code goes in';

  @override
  String get linkReferenceFieldHint =>
      'A field the document type declares as written by another system.';

  @override
  String get linkRuleSaved => 'The rule is saved';

  @override
  String get linkServiceUrl => 'Service address';

  @override
  String get linkServiceUrlHint =>
      'The address the system answers on, including any company part.';

  @override
  String get linkSource => 'Through';

  @override
  String get linkSourceName => 'Name';

  @override
  String get linkSources => 'Where the system lives';

  @override
  String get linkSourcesHint =>
      'The address Flow reads from and writes to. Every part of it is typed here; nothing about the other system is built in.';

  @override
  String get linkStatus => 'When it reaches';

  @override
  String get linkStatusHint =>
      'The status you choose. It is not built in anywhere.';

  @override
  String get linkTop => 'Records per pull';

  @override
  String get linkUpdateMethod => 'Update with';

  @override
  String get linkUpdateMethodHint =>
      'What the other system accepts when the record is already there.';

  @override
  String notificationsEventsAutomationRunFailedPaper(
    Object number,
    Object workflow,
  ) {
    return 'The automation $workflow stopped on paper $number before it finished';
  }

  @override
  String notificationsEventsUnknownNotice(Object number) {
    return 'A notice about a paper $number';
  }

  @override
  String get referenceBy => 'By';

  @override
  String get referenceKind => 'What';

  @override
  String get referenceKindsReferenceWritten => 'Code written';

  @override
  String get referenceNotYet => 'No code yet. Nothing has been sent for it.';

  @override
  String referencePushFailed(Object error, Object when) {
    return 'The send did not go through: $error ($when). It will be tried again, or replayed from the connection.';
  }

  @override
  String get referencePushFailedUnknown => 'no answer';

  @override
  String get referenceSystemNotDecision =>
      'Written by another system. These are not decisions on the paper.';

  @override
  String get referenceSystemUpdates => 'What the system did';

  @override
  String get referenceTitle => 'Code from the system of record';

  @override
  String get referenceValue => 'Value';

  @override
  String referenceWaiting(Object connection, Object when) {
    return 'Sent through $connection on $when. Waiting for the code.';
  }

  @override
  String referenceWritten(Object connection, Object when) {
    return 'written by $connection on $when';
  }

  @override
  String get reqCreateNeedsType =>
      'Creating a document needs a document type to create it in: choose one above, and the tick can be sent with it.';

  @override
  String get rulesFieldExpiryHint =>
      'A rule past this moment no longer applies.';

  @override
  String get statusReassignmentRight => 'Reassignment right';

  @override
  String get statusStageHolder => 'Stage holder';

  @override
  String get documentsMoreFilters => 'More filters';

  @override
  String get documentsApply => 'Apply';

  @override
  String get documentsCreatedFrom => 'Created from';

  @override
  String get documentsCreatedTo => 'Created to';

  @override
  String get documentsAmountMin => 'Amount from';

  @override
  String get documentsAmountMax => 'Amount to';

  @override
  String get documentsCurrency => 'Currency';

  @override
  String get documentsCreator => 'Creator';

  @override
  String get documentsHandler => 'Current handler';

  @override
  String get documentsFactory => 'Factory';

  @override
  String get documentsAllFactories => 'All factories';

  @override
  String get documentsAnyPerson => 'Anyone';

  @override
  String get documentsClearFilters => 'Clear filters';

  @override
  String get documentsRenameFilter => 'Rename';

  @override
  String get documentsEditFilter => 'Update to current filters';

  @override
  String get documentsShareFilter => 'Share';

  @override
  String get documentsShareFilterTitle => 'Share this filter';

  @override
  String get documentsShareWithPerson => 'A person';

  @override
  String get documentsShareWithRole => 'A role';

  @override
  String get documentsShareWithFactory => 'A factory';

  @override
  String documentsSharedBy(String name) {
    return 'Shared by $name';
  }

  @override
  String get documentsFilterUpdated => 'Filter updated';

  @override
  String get documentsFilterShared => 'Filter shared';

  @override
  String get documentsFilterUnshared => 'Share removed';

  @override
  String get documentsNoShares => 'Not shared with anyone yet.';

  @override
  String get documentsShareHint =>
      'They can apply this filter. It gives them no document access of their own.';

  @override
  String get docadminSlots => 'Attachment slots';

  @override
  String get docadminSlotsHint =>
      'Name the files this paper must carry. A required slot is filled only by a file uploaded into it; an optional slot is a named place that may stay empty.';

  @override
  String get docadminSlotKey => 'Slot key';

  @override
  String get docadminSlotRequired => 'Required';

  @override
  String get docadminAddSlot => 'Add slot';

  @override
  String get docadminNoSlots =>
      'No named slots. The count above is the only attachment rule.';

  @override
  String get docadminPlacements => 'Signature placement';

  @override
  String get docadminPlacementsHint =>
      'Where each signature prints on this form: for a role or for one named person, at the header, the footer, a field, or the approvals table. A person\'s placement beats their role\'s.';

  @override
  String get docadminPlacementSubject => 'Signature of';

  @override
  String get docadminPlacementRole => 'A role';

  @override
  String get docadminPlacementPerson => 'A named person';

  @override
  String get docadminPlacementAnchor => 'Printed at';

  @override
  String get docadminAnchorHeader => 'Header';

  @override
  String get docadminAnchorFooter => 'Footer';

  @override
  String get docadminAnchorApprovals => 'Approvals table';

  @override
  String get docadminAddPlacement => 'Add placement';

  @override
  String get docadminNoPlacements =>
      'No placement set. Every signature prints in the approvals table.';

  @override
  String get docadminHolder => 'Stage holder';

  @override
  String get docadminHolderRole => 'A role';

  @override
  String get docadminHolderPerson => 'A named person';

  @override
  String get docadminPerson => 'Person';

  @override
  String get docadminChoosePerson => 'Choose a person';

  @override
  String get attachmentsSlotRequired => 'Required';

  @override
  String get attachmentsSlotOptional => 'Optional';

  @override
  String get attachmentsSlotMissing => 'Still needed';

  @override
  String get attachmentsSlotFilled => 'Attached';

  @override
  String get attachmentsUploadToSlot => 'Upload';

  @override
  String get attachmentsGeneral => 'Other files';

  @override
  String get canvasOwnerKind => 'Stage holder';

  @override
  String get canvasOwnerPerson => 'Named person';

  @override
  String get canvasChoosePerson => 'Choose a person';

  @override
  String get canvasPersonLabel => 'Named person';

  @override
  String get archiveDateFrom => 'From date';

  @override
  String get archiveDateTo => 'To date';

  @override
  String get archiveMineOnly => 'Filed by me';

  @override
  String get archiveHasFiles => 'With files';

  @override
  String get archiveSort => 'Order';

  @override
  String get archiveSortDocDate => 'Document date';

  @override
  String get archiveSortCreated => 'Filed on';

  @override
  String get archiveSortTitle => 'Title';

  @override
  String get archiveTabLocal => 'Archive';

  @override
  String get archiveTabNavision => 'Navision';

  @override
  String get archiveNavHint =>
      'Papers read live from Navision through your connection. Navision decides what your account may see; nothing is copied here.';

  @override
  String get archiveNavNoSources =>
      'No Navision source is open to you yet. Connect one under My connections, or ask its owner to share it.';

  @override
  String get archiveNavSource => 'Navision source';

  @override
  String get archiveNavMine => 'Your connection';

  @override
  String get archiveNavTruncated =>
      'Navision returned a full page, so more papers may exist. Narrow the filters or the source filter.';

  @override
  String get archiveNavEmpty => 'No papers match.';

  @override
  String get archiveNavKey => 'Number';

  @override
  String get archiveNavTitle => 'Paper';

  @override
  String get archiveNavType => 'Type';

  @override
  String get archiveNavDate => 'Date';

  @override
  String get archiveNoFiles => 'Without files';

  @override
  String get portalTitle => 'Portal';

  @override
  String get portalSubtitle => 'Your Tax Portal papers, for your company.';

  @override
  String get portalLiveNote =>
      'This screen is built and tested against a stand-in Tax Portal. It has not been called on the real portal yet; the first live sign-in is the test.';

  @override
  String get portalConnectTitle => 'Sign in with your Tax Portal user';

  @override
  String get portalUsername => 'Portal username';

  @override
  String get portalPassword => 'Portal password';

  @override
  String get portalPasswordHint =>
      'Sealed on the server, never shown again, and used only to read your company papers.';

  @override
  String get portalEnvironment => 'Environment';

  @override
  String get portalPreproduction => 'Preproduction';

  @override
  String get portalProduction => 'Production';

  @override
  String get portalFactory => 'Factory';

  @override
  String get portalNoFactory => 'No factory';

  @override
  String get portalConnect => 'Sign in';

  @override
  String get portalConnected => 'Signed in to the Portal';

  @override
  String get portalDisconnect => 'Disconnect';

  @override
  String get portalDisconnected => 'Portal connection removed';

  @override
  String get portalNoConnections =>
      'No Portal sign-in yet. Sign in with your Tax Portal user to see your company papers.';

  @override
  String get portalCompany => 'Company';

  @override
  String get portalPapers => 'Papers';

  @override
  String get portalSearch => 'Search papers';

  @override
  String get portalType => 'Type';

  @override
  String get portalFrom => 'From';

  @override
  String get portalTo => 'To';

  @override
  String get portalNumber => 'Number';

  @override
  String get portalReceiver => 'Receiver';

  @override
  String get portalDate => 'Date';

  @override
  String get portalStatus => 'Status';

  @override
  String get portalTotal => 'Total';

  @override
  String get portalOpen => 'Open';

  @override
  String get portalDownload => 'Download';

  @override
  String get portalPrint => 'Print';

  @override
  String get portalEmpty => 'No papers match.';

  @override
  String get portalSelectConnection => 'Company sign-in';

  @override
  String get portalAccept => 'Accept';

  @override
  String get portalReject => 'Reject';

  @override
  String get portalCancelPaper => 'Cancel paper';

  @override
  String get portalReason => 'Reason';

  @override
  String get portalReasonHint =>
      'The reason the portal records for this decision';

  @override
  String get portalActionDone => 'The portal recorded your decision';

  @override
  String get portalControlHint =>
      'Control this paper from Flow, through your own portal sign-in: accept it, or reject or cancel it with a reason.';

  @override
  String get navPortal => 'Portal';

  @override
  String get auditActionBrowseNavArchive => 'Browsed the Navision archive';

  @override
  String get auditActionPortalConnect => 'Connected to the Tax Portal';

  @override
  String get auditActionPortalDisconnect => 'Disconnected from the Tax Portal';

  @override
  String get auditActionPortalListPapers => 'Listed Tax Portal papers';

  @override
  String get auditActionPortalOpenPdf => 'Opened a Tax Portal PDF';

  @override
  String get auditActionTestSource => 'Tested a Navision source';

  @override
  String get auditEntityPortalConnection => 'Tax Portal connection';

  @override
  String get pdfFormPrintFull => 'Print full paper (PDF form)';

  @override
  String get pdfFormPrintInputs => 'Print inputs only (pre-printed form)';

  @override
  String get pdfFormTitle => 'Printed PDF form';

  @override
  String get pdfFormHint =>
      'Upload the paper form as a PDF, or photograph/scan the paper (PNG or JPEG). The system scans its fields - a scan or photo is read by OCR, labels and empty boxes together - you confirm them and say which stage signs in each signature box. Papers of this type then fill the fields here and print back onto the same form.';

  @override
  String get pdfFormUpload => 'Upload PDF, scan or photo';

  @override
  String pdfFormScanned(Object count) {
    return 'Scanned the form: $count fields found';
  }

  @override
  String get pdfFormScanNote =>
      'This file is a scan and no fields could be read from it. Try a straighter, sharper photo with the whole page in frame, or upload the digital original.';

  @override
  String get pdfFormOcrNote =>
      'These fields were proposed by reading the scan/photo. Check each box sits on its blank - drag it on the page preview or adjust its numbers - then save the map.';

  @override
  String pdfFormConfidence(Object percent) {
    return 'Reading confidence $percent%';
  }

  @override
  String get pdfFormConfirmOnWeb =>
      'Confirm and adjust the field map on the web, then papers of this type fill and sign in these boxes.';

  @override
  String get pdfFormKindText => 'Text';

  @override
  String get pdfFormKindNumber => 'Number';

  @override
  String get pdfFormKindDate => 'Date';

  @override
  String get pdfFormKindCheckbox => 'Checkbox';

  @override
  String get pdfFormKindSignature => 'Signature';

  @override
  String get auditActionPdfFormRender => 'Printed the paper on its PDF form';

  @override
  String get auditActionPdfTemplateMap => 'Saved the PDF form field map';

  @override
  String get auditActionPdfTemplateUpload => 'Uploaded a PDF form template';

  @override
  String get canvasKindSubflow => 'Invoke a paper';

  @override
  String get canvasSubflowType => 'Paper type it invokes';

  @override
  String get canvasSubflowHint =>
      'The paper waits here while a linked paper of this type runs its own cycle. Completion takes the true side; a return or cancellation takes the false side.';

  @override
  String get canvasSubflowBranchTrue => 'Linked paper completed';

  @override
  String get canvasSubflowBranchFalse => 'Linked paper did not complete';

  @override
  String canvasSubflowWaiting(Object type) {
    return 'Waiting on $type';
  }

  @override
  String get detailKindSubflowStart => 'Linked paper raised';

  @override
  String get detailKindSubflowTrue => 'Linked paper completed';

  @override
  String get detailKindSubflowFalse => 'Linked paper did not complete';

  @override
  String get notifprefsEventDraftCreatedForYou => 'Draft created for me';

  @override
  String get notifprefsEventDocumentForwarded => 'Paper forwarded to me';

  @override
  String get notifprefsEventDocumentReassigned => 'Paper reassigned to me';

  @override
  String get notifprefsEventBreakGlass => 'Emergency access used';

  @override
  String get notifprefsEventAnnouncement => 'Announcements';

  @override
  String get notifprefsEventDelegationRequested =>
      'Delegation requested from me';

  @override
  String get notifprefsEventPaperTransferred => 'Paper original handed to me';

  @override
  String get notifprefsEventPaperSpawned => 'Linked paper created';

  @override
  String get notifprefsEventAutomationNotify => 'Automation notices';

  @override
  String get notifprefsEventAutomationRunFailed => 'Automation run failed';

  @override
  String get adminDescPendingChanges =>
      'Privilege changes that widen access, waiting for a second person to check them before they apply.';

  @override
  String get navPendingChanges => 'Pending changes';

  @override
  String get pendingChangesAfter => 'After';

  @override
  String get pendingChangesAll => 'All';

  @override
  String get pendingChangesApprove => 'Approve and apply';

  @override
  String get pendingChangesApproveHint =>
      'The change applies exactly as shown, under the name of the person who proposed it.';

  @override
  String get pendingChangesApproveTitle => 'Approve this change?';

  @override
  String get pendingChangesApproved => 'Approved and applied.';

  @override
  String get pendingChangesBefore => 'Before';

  @override
  String get pendingChangesCancelHint =>
      'Nothing is applied, and the proposal leaves the queue.';

  @override
  String get pendingChangesCancelMine => 'Withdraw';

  @override
  String get pendingChangesCancelTitle => 'Withdraw this change?';

  @override
  String get pendingChangesCancelled => 'Withdrawn. Nothing was applied.';

  @override
  String get pendingChangesCheckedBy => 'Checked by';

  @override
  String get pendingChangesClassificationExpansion => 'Widens access';

  @override
  String get pendingChangesClassificationNeutral => 'No access change';

  @override
  String get pendingChangesClassificationRestrictive => 'Narrows access';

  @override
  String get pendingChangesClassificationUnclassifiable =>
      'Could not be proven safe';

  @override
  String get pendingChangesDecisionNote => 'Decision note';

  @override
  String get pendingChangesDiff => 'What changes';

  @override
  String get pendingChangesDirectionExpansion => 'Widens';

  @override
  String get pendingChangesDirectionNeutral => 'Neutral';

  @override
  String get pendingChangesDirectionRestrictive => 'Narrows';

  @override
  String get pendingChangesDirectionUnknown => 'Uncertain';

  @override
  String get pendingChangesEmpty => 'Nothing is waiting for a check.';

  @override
  String get pendingChangesEmptyHint =>
      'When a change widens access, it will wait here until a second person approves it.';

  @override
  String get pendingChangesKindAccessRequest => 'Access request';

  @override
  String get pendingChangesKindAccountAccess => 'Account access';

  @override
  String get pendingChangesKindCapability => 'Capability';

  @override
  String get pendingChangesKindConfigImport => 'Configuration import';

  @override
  String get pendingChangesKindPaperPermissions => 'Paper permissions';

  @override
  String get pendingChangesKindRole => 'Role';

  @override
  String get pendingChangesKindRules => 'Rule';

  @override
  String get pendingChangesLockoutRisk =>
      'Could leave nobody able to check changes';

  @override
  String get pendingChangesMine => 'Mine';

  @override
  String get pendingChangesNoDiff => 'No line-by-line difference was recorded.';

  @override
  String get pendingChangesProposedBy => 'Proposed by';

  @override
  String get pendingChangesReason => 'Reason (optional)';

  @override
  String get pendingChangesReasonHint =>
      'Written on the record and sent to the person who proposed the change.';

  @override
  String get pendingChangesReasons => 'Why it waits';

  @override
  String get pendingChangesReject => 'Reject';

  @override
  String get pendingChangesRejectHint =>
      'Nothing is applied. The person who proposed it is told.';

  @override
  String get pendingChangesRejectTitle => 'Reject this change?';

  @override
  String get pendingChangesRejected => 'Rejected. Nothing was applied.';

  @override
  String get pendingChangesSelfBenefit => 'The proposer gains from this change';

  @override
  String get pendingChangesStatusApproved => 'Approved';

  @override
  String get pendingChangesStatusCancelled => 'Withdrawn';

  @override
  String get pendingChangesStatusConflict => 'No longer applies';

  @override
  String get pendingChangesStatusPending => 'Waiting';

  @override
  String get pendingChangesStatusRejected => 'Rejected';

  @override
  String get pendingChangesSubmitted =>
      'Not applied yet: this widens access, so it is waiting in Pending changes for a second person to check it.';

  @override
  String get pendingChangesSubtitle =>
      'A change that widens what someone may do does not apply at once. Someone other than the person who made it — and other than anyone who gains from it — checks it here first.';

  @override
  String get pendingChangesTitle => 'Pending changes';

  @override
  String get pendingChangesToCheck => 'To check';

  @override
  String get destinationsAllowPrivate =>
      'This address may resolve inside the local network';

  @override
  String get destinationsAllowPrivateAck =>
      'I understand Flow may dial inside the local network for this exact address.';

  @override
  String get destinationsApprove => 'Approve';

  @override
  String get destinationsDecided => 'Saved';

  @override
  String get destinationsEmpty => 'No address here';

  @override
  String get destinationsEndpointWaiting =>
      'Endpoint saved. Its address is waiting for approval, so Flow will not call it yet.';

  @override
  String get destinationsFilterAll => 'All addresses';

  @override
  String get destinationsHint =>
      'Flow only calls an address an integration administrator approved exactly as written: scheme, host, port and path. A waiting or revoked address gets no call at all.';

  @override
  String get destinationsNote => 'Note for the approver';

  @override
  String get destinationsPendingReason =>
      'Waiting for an administrator to approve this address; Flow makes no call to it yet.';

  @override
  String get destinationsPrivateBadge => 'May resolve inside the local network';

  @override
  String get destinationsPurpose => 'What it is for';

  @override
  String get destinationsPurposeKindAutomationWebhook =>
      'An automation webhook';

  @override
  String get destinationsPurposeKindIntegrationEndpoint =>
      'A connection endpoint';

  @override
  String get destinationsPurposeKindManual => 'Something else';

  @override
  String get destinationsPurposeKindOdataSource => 'A system source (OData)';

  @override
  String get destinationsQueueHint =>
      'Approving covers exactly the scheme, host, port and path shown, nothing else on that host.';

  @override
  String get destinationsQueueTitle => 'Approval queue';

  @override
  String get destinationsReject => 'Reject';

  @override
  String get destinationsRequest => 'Ask for approval';

  @override
  String get destinationsRequestedApproved =>
      'This address is already approved.';

  @override
  String get destinationsRequestedPending =>
      'Registered as waiting. Flow will not call it until an administrator approves it.';

  @override
  String get destinationsRequestedRevoked =>
      'This address was revoked. Flow will not call it.';

  @override
  String destinationsRequestedBy(Object name) {
    return 'asked by $name';
  }

  @override
  String get destinationsRevoke => 'Revoke';

  @override
  String get destinationsRevokedReason =>
      'An administrator revoked this address; Flow makes no call to it.';

  @override
  String get destinationsSelectHint =>
      'Picking an approved address fills the service address. A new address is registered as waiting when the source is saved.';

  @override
  String get destinationsSelectLabel => 'Approved address';

  @override
  String get destinationsSelectNew => 'Type a new address below';

  @override
  String get destinationsSourceWaiting =>
      'Source saved. Its address is waiting for approval, so Flow will not call it yet.';

  @override
  String get destinationsStatusKindApproved => 'Approved';

  @override
  String get destinationsStatusKindPending => 'Waiting for approval';

  @override
  String get destinationsStatusKindRevoked => 'Revoked';

  @override
  String get destinationsTitle => 'Addresses Flow may call';

  @override
  String get destinationsUrl => 'Address';

  @override
  String get destinationsUrlHint =>
      'The full address, including any company part. Asking registers it as waiting; it is not called until approved.';

  @override
  String get extrasFollow => 'Follow this paper';

  @override
  String get extrasUnfollow => 'Following — stop';

  @override
  String extrasFollowers(Object count) {
    return '$count following';
  }

  @override
  String get extrasAmountWords => 'Amount in words';

  @override
  String get extrasQrHint => 'Scan to open this paper in Flow.';

  @override
  String get extrasRecurring => 'Make recurring';

  @override
  String get extrasRecurringMake => 'Start recurring';

  @override
  String get extrasCadenceWeekly => 'Weekly';

  @override
  String get extrasCadenceMonthly => 'Monthly';

  @override
  String get extrasCadenceQuarterly => 'Quarterly';

  @override
  String get extrasCadenceYearly => 'Yearly';

  @override
  String get extrasPaused => 'paused';

  @override
  String get extrasPause => 'Pause';

  @override
  String get extrasResume => 'Resume';

  @override
  String get extrasDelete => 'Delete';

  @override
  String get extrasFailed => 'That did not go through. Try again.';

  @override
  String extrasBulkSelected(Object count) {
    return '$count selected';
  }

  @override
  String extrasBulkConfirm(Object count) {
    return 'Approve $count papers?';
  }

  @override
  String extrasBulkDone(Object count, Object total) {
    return 'Approved $count of $total';
  }

  @override
  String get canvasAutobuild => 'Autobuild a cycle';

  @override
  String get canvasAutobuildHint =>
      'Regenerate this board from its approvers in order, with an optional extra approver over an amount. It lands unsaved for review.';

  @override
  String get canvasAutobuildThreshold => 'Over this amount, add';

  @override
  String get canvasAutobuildThresholdRole => 'Extra approver';

  @override
  String get canvasAutobuildBuild => 'Build';

  @override
  String get canvasAutobuildDone => 'Board generated — review it, then save';

  @override
  String get canvasAutobuildConfirm =>
      'This replaces the drawn board with the generated one. Papers already on the old route keep it.';

  @override
  String get canvasCopyCycle => 'Copy this cycle';

  @override
  String get canvasCopyDone => 'Cycle copied';

  @override
  String get canvasNodeComments => 'Node comments';

  @override
  String notificationsEventsFollowedPaperUpdate(Object type, Object number) {
    return 'A paper you follow moved: $type $number';
  }

  @override
  String notificationsEventsRecurringPaperCreated(Object type) {
    return 'Your recurring $type was raised';
  }

  @override
  String get notifprefsEventFollowedPaperUpdate => 'A paper I follow moves';

  @override
  String get notifprefsEventRecurringPaperCreated =>
      'My recurring paper is raised';

  @override
  String get accountSingleSession => 'One session only';

  @override
  String get accountSingleSessionHint =>
      'Signing in anywhere signs out every other device. Turning this on signs out the others now.';

  @override
  String get notifprefsEventChatMention => 'Someone mentions me on a paper';

  @override
  String get notificationsEventsChatMention => 'You were mentioned on a paper';

  @override
  String get evChatMention => 'You were mentioned on a paper';

  @override
  String get notifprefsQuietTitle => 'Quiet hours';

  @override
  String get notifprefsQuietHint =>
      'Push and live pings are held during these hours; notifications still land here.';

  @override
  String get notifprefsQuietFrom => 'From';

  @override
  String get notifprefsQuietTo => 'Until';

  @override
  String get notifprefsQuietSave => 'Save quiet hours';

  @override
  String get notifprefsQuietSnooze => 'Snooze notifications';

  @override
  String get notifprefsQuietSnooze1h => '1 hour';

  @override
  String get notifprefsQuietSnoozeTomorrow => 'Until tomorrow 7:00';

  @override
  String get notifprefsQuietSnoozeOff => 'Turn snooze off';

  @override
  String get notifprefsQuietSnoozedUntil => 'Snoozed until';

  @override
  String get flowForecast => 'Expected to finish by';

  @override
  String flowForecastBasis(String samples) {
    return 'from $samples decided stages of this cycle';
  }

  @override
  String get flowWaitingReason => 'Waiting because';

  @override
  String flowWaitingReasonBy(String name) {
    return '— $name';
  }

  @override
  String get flowWaitingReasonLabel => 'Why is this paper waiting?';

  @override
  String get flowWaitingReasonPlaceholder =>
      'e.g. Waiting for the supplier invoice';

  @override
  String get flowWaitingReasonSave => 'Save reason';

  @override
  String get flowWaitingReasonClear => 'Clear';

  @override
  String get chatMentionLabel => 'Mention someone';

  @override
  String get chatMentionHint =>
      'Type @ and part of a name, then pick the person. They get a notification. Only people who can open this paper can be mentioned.';

  @override
  String get chatMentionNone => 'Nobody matches';

  @override
  String chatMentioned(String names) {
    return 'Mentioned: $names';
  }

  @override
  String get csvImportTitle => 'Spreadsheet import';

  @override
  String get csvImportSubtitle =>
      'Bring accounts or papers in from a spreadsheet, checked line by line before anything is written.';

  @override
  String get csvImportUsers => 'Accounts';

  @override
  String get csvImportPapers => 'Papers';

  @override
  String get csvImportUsersBody =>
      'Columns: email, full_name, and optionally job_title, locale (en or ar), site_code and department_name. Accounts arrive disabled with no roles or grants beyond the standard one. Passwords are never imported from a file.';

  @override
  String get csvImportPapersBody =>
      'Columns: type_code, site_code, summary, and optionally amount, currency and one field_<key> column per form field (for example field_payee). Papers arrive as your own drafts, ready to review and submit.';

  @override
  String get csvImportOrPaste => 'Paste the CSV here';

  @override
  String get csvImportPreview => 'Check the file';

  @override
  String get csvImportChecking => 'Checking…';

  @override
  String get csvImportCommit => 'Import the ready rows';

  @override
  String get csvImportPreviewTitle => 'What this import would do';

  @override
  String get csvImportDoneTitle => 'What this import did';

  @override
  String csvImportSummary(
    String total,
    String ready,
    String created,
    String failed,
  ) {
    return '$total rows: $ready ready, $created created, $failed with errors.';
  }

  @override
  String get csvImportReady => 'Ready';

  @override
  String get csvImportCreated => 'Created';

  @override
  String get csvImportError => 'Error';

  @override
  String csvImportImported(String created, String failed) {
    return 'Import finished: $created created, $failed with errors.';
  }

  @override
  String get globalSearchTitle => 'Search papers';

  @override
  String get globalSearchHint =>
      'Number, summary, amount, person or attachment';

  @override
  String get globalSearchEmpty => 'No paper you may open matches that.';

  @override
  String get stagePermissionsTitle => 'Stage permissions';

  @override
  String stageViewRoles(String roles) {
    return 'May view: $roles';
  }

  @override
  String stageEditRoles(String roles) {
    return 'May edit: $roles';
  }

  @override
  String stageViewPeople(String count) {
    return 'May view: $count people';
  }

  @override
  String stageEditPeople(String count) {
    return 'May edit: $count people';
  }

  @override
  String get stageAccessView => 'You may view this paper at this stage';

  @override
  String get stageAccessEdit =>
      'You may view and edit this paper at this stage';

  @override
  String get cycleHealthTitle => 'Cycle health';

  @override
  String cycleHealthScore(String score) {
    return 'Score $score / 100';
  }

  @override
  String get cycleHealthNoScore => 'No decided stage yet';

  @override
  String cycleHealthReturnRate(String rate) {
    return 'Return rate $rate%';
  }

  @override
  String cycleHealthAvgStage(String hours) {
    return 'Avg stage ${hours}h';
  }

  @override
  String cycleHealthBlocking(String step, String count) {
    return 'Blocking: stage $step, $count waiting';
  }

  @override
  String get cycleHealthBlockingNone => 'Nothing waiting';

  @override
  String get csvImportChooseFile => 'Choose a CSV, Excel (.xlsx) or PDF file';

  @override
  String csvImportChosen(String name) {
    return 'Chosen file: $name';
  }

  @override
  String get csvImportUnsupportedFile =>
      'Choose a CSV, Excel (.xlsx) or text-layer PDF file. Other files cannot be imported as rows, and a scanned PDF has no text to read.';

  @override
  String get csvImportFileTooLarge =>
      'That file is larger than 1 MB. Split it and import each part.';

  @override
  String get demoDataTitle => 'Demo data';

  @override
  String get demoDataHint =>
      'Create clearly marked demo draft papers to explore Flow, then remove them in one action. They are your own drafts and are never submitted.';

  @override
  String demoDataCount(String count) {
    return '$count demo drafts';
  }

  @override
  String get demoDataCreate => 'Create demo papers';

  @override
  String get demoDataRemove => 'Remove demo papers';

  @override
  String get demoDataDone => 'Demo data updated';

  @override
  String demoDataSkipped(String types) {
    return 'Some types were skipped: $types';
  }

  @override
  String get demoDataRefused => 'Only a top approver can manage demo data.';

  @override
  String get demoDataTenantOn =>
      'Demo location is on: new demo papers are created there, away from real locations.';

  @override
  String get demoDataTenantOff =>
      'Demo location is off: demo papers are created in your own location.';

  @override
  String get demoDataTenantTurnOn => 'Turn demo location on';

  @override
  String get demoDataTenantTurnOff => 'Turn demo location off';

  @override
  String get emailPaperTitle => 'Paper from email';

  @override
  String get emailPaperHint =>
      'Paste a raw email you sent yourself. Subject like [CDV] title, body lines amount: and currency: become the paper.';

  @override
  String get emailPaperRaw => 'Raw email';

  @override
  String get emailPaperAction => 'Create draft paper';

  @override
  String get emailPaperDone => 'Draft paper created from the email.';

  @override
  String get emailPaperReplayed =>
      'That email was already turned into a paper; nothing was duplicated.';

  @override
  String emailPaperAttachmentsStored(String count) {
    return '$count attachment(s) stored.';
  }

  @override
  String emailPaperAttachmentsRefused(String count) {
    return '$count attachment(s) refused.';
  }

  @override
  String get emailPaperFailed => 'That email could not be turned into a paper.';

  @override
  String get whatsappTitle => 'WhatsApp notifications';

  @override
  String get whatsappHint =>
      'Send a WhatsApp message, or open WhatsApp to send it yourself.';

  @override
  String get whatsappPhone => 'Phone with country code';

  @override
  String get whatsappMessage => 'Message';

  @override
  String get whatsappSend => 'Send or get link';

  @override
  String get whatsappReady => 'Automatic WhatsApp sending is configured.';

  @override
  String get whatsappMissing =>
      'Automatic sending is not configured; open the link to send from your own WhatsApp.';

  @override
  String get whatsappOpened => 'WhatsApp opened.';

  @override
  String get whatsappInvalidPhone => 'Enter a phone number with country code.';

  @override
  String get whatsappTemplateParameters => 'Template values, one per line';

  @override
  String get whatsappTemplateParametersHint =>
      'In template order, for the automatic send only. Leave empty when the template has none; the message above is for the manual link.';

  @override
  String get whatsappTemplateParametersTooMany =>
      'At most 10 template values, each at most 500 characters.';

  @override
  String get whatsappDeliveries => 'Recent deliveries';

  @override
  String get whatsappNoDeliveries =>
      'No WhatsApp messages sent as the company number yet.';

  @override
  String get whatsappDeliverySent => 'Sent';

  @override
  String get whatsappDeliveryDelivered => 'Delivered';

  @override
  String get whatsappDeliveryRead => 'Read';

  @override
  String get whatsappDeliveryFailed => 'Failed';

  @override
  String whatsappDeliveryError(String code) {
    return 'Meta error $code';
  }

  @override
  String get canvasTestRun => 'Test route';

  @override
  String get canvasTestRunHint =>
      'Try the route with sample values. This only walks the drawing — nothing is saved, sent or approved.';

  @override
  String get canvasTestRunGo => 'Run test';

  @override
  String get canvasTestRunClear => 'Clear';

  @override
  String get canvasTestRunStopEnd => 'The route ends here.';

  @override
  String get canvasTestRunStopNoEdge =>
      'The route stops here — no link leaves this card.';

  @override
  String canvasTestRunStopMissingSide(String side) {
    return 'The $side side has no link drawn, so the route stops here.';
  }

  @override
  String get canvasTestRunStopLoopLimit =>
      'The route keeps going around in a circle, so the test stopped.';

  @override
  String get canvasTestRunStopEmpty => 'Add a card to test a route.';

  @override
  String get canvasSideTrue => 'True';

  @override
  String get canvasSideFalse => 'False';

  @override
  String get canvasSideBody => 'Repeat';

  @override
  String get canvasSideDone => 'Done';

  @override
  String get automationCanvasViewSubtitle =>
      'The trigger, the conditions it checks, and what it does. Drag cards, wire them, and the arrows show which way a run travels.';

  @override
  String get automationCanvasEmpty =>
      'This workflow has no cards yet. Add a card to start.';

  @override
  String get biometricTitle => 'Biometric lock';

  @override
  String get biometricHint =>
      'Ask for your fingerprint or face when the app opens.';

  @override
  String get biometricNotEnrolled =>
      'No fingerprint or face is set up on this phone yet.';

  @override
  String get biometricUnavailable =>
      'Biometrics are not available on this phone.';

  @override
  String get biometricUnlock => 'Unlock';

  @override
  String get biometricUsePassword => 'Use password instead';

  @override
  String get biometricReason => 'Confirm it is you to open Flow';

  @override
  String get canvasUndo => 'Undo';

  @override
  String get canvasRedo => 'Redo';

  @override
  String canvasConnectSide(Object side) {
    return 'Connect: $side';
  }

  @override
  String canvasConnectHintSide(Object side) {
    return 'Drawing the $side wire — tap the card it leads to.';
  }

  @override
  String canvasSideTaken(Object side) {
    return 'The $side side is already wired. Remove that link before drawing another.';
  }

  @override
  String get canvasLinks => 'Links';

  @override
  String get automationCanvasUnsaved => 'Unsaved changes';

  @override
  String get canvasNodeCommentsEmpty => 'No comments on this card yet.';

  @override
  String get canvasNodeCommentHint =>
      'Leave a note on this card for the next manager…';

  @override
  String get canvasNodeCommentAdd => 'Add comment';

  @override
  String get canvasQuorum => 'Approvers needed (parallel)';

  @override
  String get canvasQuorumHint =>
      'How many distinct approvers this stage needs before the paper moves. 1 is the usual single approval.';

  @override
  String get canvasStagePermissions => 'Stage permissions';

  @override
  String get canvasStagePermissionsHint =>
      'Beyond the holder: who may open this paper while it stands at this stage, and who may edit its content there. Editing never approves.';

  @override
  String get canvasStageViewRoles => 'May view — roles';

  @override
  String get canvasStageEditRoles => 'May edit — roles';

  @override
  String get canvasStageViewPeople => 'May view — people';

  @override
  String get canvasStageEditPeople => 'May edit — people';

  @override
  String get canvasStagePermissionsNone => 'Nobody extra';

  @override
  String get canvasLeadsTo => 'Leads to';

  @override
  String get canvasNeedsStage =>
      'A cycle needs at least one approval or subflow stage.';

  @override
  String get canvasNodeNeedsLabel => 'Every card needs a name.';

  @override
  String get canvasSubflowNeedsType =>
      'A subflow stage needs the paper type it invokes.';

  @override
  String get canvasQuorumPerson =>
      'A stage given to one named person cannot need a quorum.';

  @override
  String get canvasConditionInvalid =>
      'The branch condition needs a field key, a comparison and a value.';

  @override
  String canvasValidationNoHolder(String label) {
    return '$label has no holder yet';
  }

  @override
  String get canvasUnsavedChanges => 'Unsaved changes';

  @override
  String get canvasDiscardChanges => 'Discard changes';

  @override
  String get canvasPublishDraft => 'Publish draft';

  @override
  String get canvasRollback => 'Rollback';

  @override
  String canvasHeldByRole(String role) {
    return '$role';
  }

  @override
  String canvasHeldByNamed(String names) {
    return 'also granted to $names';
  }

  @override
  String get canvasHeldByNobody => 'no holder yet';

  @override
  String get canvasGrantOnePerson => 'Give this stage to one person';

  @override
  String get canvasOpenGrantRule => 'Open the rule that grants it';

  @override
  String get canvasNameSeparator => ', ';

  @override
  String get canvasNodeLabelTooLong => 'A card name is at most 80 characters.';

  @override
  String get canvasTooManyCards =>
      'A cycle holds at most 80 cards and 200 wires.';

  @override
  String get canvasTemplates => 'Cycle templates';

  @override
  String get canvasTemplatesHint =>
      'A named starting point, generated onto the board for you to review before saving.';

  @override
  String get canvasTemplateSimple => 'Simple approval';

  @override
  String get canvasTemplatePayment => 'Payment voucher';

  @override
  String get canvasTemplatePurchase => 'Purchase request';

  @override
  String get canvasTemplateExecutive => 'Executive sign-off';

  @override
  String get canvasValidationTitle => 'Live check';

  @override
  String get canvasValidationOk => 'No problems on this canvas';

  @override
  String canvasValidationDuplicateId(String label) {
    return 'Two cards carry the same id: $label';
  }

  @override
  String canvasValidationDuplicateEdge(String label) {
    return 'The same connection is drawn twice from $label';
  }

  @override
  String get canvasValidationDanglingEdge =>
      'A connection points at a card that is not on the canvas';

  @override
  String canvasValidationSelfEdge(String label) {
    return '$label points at itself';
  }

  @override
  String canvasValidationBranchSides(String label) {
    return '$label needs exactly one true and one false connection';
  }

  @override
  String canvasValidationBranchWithoutCondition(String label) {
    return '$label has a true/false connection but no condition';
  }

  @override
  String canvasValidationTooManyOutgoing(String label) {
    return '$label points at more than one next stage';
  }

  @override
  String canvasValidationUnreachable(String label) {
    return '$label cannot be reached from the start';
  }

  @override
  String canvasOwnerWorkload(String count) {
    return '$count papers waiting on this holder';
  }

  @override
  String get configTransferEntitiesOutboundDestination =>
      'Outbound destinations (pending approval)';

  @override
  String get configTransferEntitiesSodRule => 'Separation-of-duties rules';

  @override
  String get configTransferEntitiesNotificationPrefs =>
      'Notification quiet hours and mutes';

  @override
  String get configTransferEntitiesDepartmentManager => 'Department managers';

  @override
  String get nameField => 'Name';

  @override
  String get errorsBadRequest =>
      'The request could not be read. Nothing was saved; check the values and try again.';

  @override
  String get errorsPasswordChangeRequired =>
      'Change your password before you continue.';

  @override
  String get errorsTooBusy =>
      'The system is busy with another operation. Wait a moment and try again.';

  @override
  String get errorsFieldNoDigits => 'A name cannot contain numbers.';

  @override
  String get errorsFieldNoControl => 'Remove the hidden control characters.';

  @override
  String get errorsFieldEmailShape => 'Write the address as name@domain.';

  @override
  String get errorsFieldEmailDomain =>
      'The address must be a company address ending in @flow.';

  @override
  String get errorsFieldNoLetters => 'This field takes numbers only.';

  @override
  String get errorsFieldNumberFormat =>
      'Write the number with digits only, no letters or symbols.';

  @override
  String get errorsFieldInvalidChoice => 'Choose one of the listed values.';

  @override
  String get errorsFieldUnknownField =>
      'This field is not part of this request.';

  @override
  String get errorsFieldDuplicate => 'Another record already uses this value.';

  @override
  String get errorsFieldUnknownReference =>
      'This points at something that does not exist.';

  @override
  String get errorsDetailFieldNotWritableInState =>
      'The paper is in a state this workflow may not change a field in.';

  @override
  String get errorsDetailFieldRefusedByRule =>
      'A rule forbids this workflow from writing that field.';

  @override
  String get errorsDetailNoLocationAccess =>
      'Your account is not assigned to this location.';

  @override
  String get errorsDetailNoDocumentAccess =>
      'This paper is outside what your account can see.';

  @override
  String get errorsDetailNotTheCreator =>
      'Only the person who wrote the paper can do this.';

  @override
  String get errorsDetailOwnRequest =>
      'You cannot answer your own access request.';

  @override
  String get errorsDetailOwnAccount =>
      'You cannot change your own account this way.';

  @override
  String get errorsDetailTopRoleProtected =>
      'A top approval role cannot be changed while it is the last active holder.';

  @override
  String get errorsDetailNeedsTopApprover =>
      'Only a top approver can change an account that holds an approval role.';

  @override
  String get errorsDetailCannotCheckChange =>
      'This change is not yours to check.';

  @override
  String get errorsDetailApprovedItYourself =>
      'You approved a stage on this paper, so someone else records the payment.';

  @override
  String get errorsDetailDraftNotForwardable =>
      'A draft cannot be forwarded. Send it for approval first.';

  @override
  String get errorsDetailColleagueOutsideLocation =>
      'That colleague is not assigned to this location.';

  @override
  String get errorsDetailNotYourDraft => 'Only your own draft can be deleted.';

  @override
  String get errorsDetailTypeNotGranted =>
      'Your account has not been given this paper type.';

  @override
  String get errorsDetailCannotPay =>
      'Recording a payment is not open to your account.';

  @override
  String get errorsDetailCannotCancel =>
      'Cancelling a paper in review is not open to your account.';

  @override
  String get errorsDetailCannotForward =>
      'Forwarding papers is not open to your account.';

  @override
  String get errorsDetailCannotDeleteDraft =>
      'Deleting drafts is not open to your account.';

  @override
  String get errorsDetailCannotBulkApprove =>
      'Approving in bulk is not open to your account.';

  @override
  String get errorsDetailCannotCreate =>
      'Creating papers is not open to your account.';

  @override
  String get errorsDetailCannotExport =>
      'Exporting is not open to your account.';

  @override
  String get errorsDetailCannotViewAudit =>
      'Reading the audit log is not open to your account.';

  @override
  String get errorsDetailCannotDownloadReport =>
      'Downloading reports is not open to your account.';

  @override
  String get errorsDetailCannotUploadArchive =>
      'Adding to the archive is not open to your account.';

  @override
  String get errorsDetailCannotDownloadArchive =>
      'Downloading from the archive is not open to your account.';

  @override
  String get errorsDetailCannotDeleteArchive =>
      'Deleting from the archive is not open to your account.';

  @override
  String get errorsDetailCannotLinkArchive =>
      'Linking archive records is not open to your account.';

  @override
  String get errorsDetailCannotAnnounce =>
      'Sending an announcement is not open to your account.';

  @override
  String get errorsDetailCannotReassign =>
      'Reassigning a step is not open to your account.';

  @override
  String get errorsDetailCannotViewDirectory =>
      'The staff directory is not open to your account.';

  @override
  String get errorsDetailCannotViewDelivery =>
      'Message delivery status is not open to your account.';

  @override
  String get errorsDetailCannotViewMailbox =>
      'Mailbox polling status is not open to your account.';

  @override
  String get errorsFieldAddressShape =>
      'This is not an address. Write it in full, like https://erp.example.com/odata.';

  @override
  String get errorsFieldAddressScheme =>
      'An address starts with http:// or https://.';

  @override
  String get errorsFieldAddressCredentials =>
      'Do not put a user name or password in the address; the secret has its own field.';

  @override
  String get errorsFieldAddressMetadata =>
      'This address is the cloud metadata endpoint, which no source may point at.';

  @override
  String get imapTitle => 'Papers mailbox';

  @override
  String imapPolling(String seconds) {
    return 'Mailbox polling is on: Flow checks the papers mailbox every $seconds seconds and turns each verified email from a person\'s own account into their draft paper.';
  }

  @override
  String get imapConfiguredOff =>
      'A papers mailbox is configured but polling is off. The operator enables it with EMAIL_IMAP_ENABLED=true.';

  @override
  String imapMissing(String missing) {
    return 'Mailbox polling is not configured. The operator sets: $missing. Pasting a raw email above still works.';
  }

  @override
  String imapLastPoll(String at) {
    return 'Last mailbox check: $at';
  }

  @override
  String imapLastResult(String created, String replayed, String failed) {
    return 'Last check created $created papers, replayed $replayed already-created, and refused $failed (refused mail stays unread).';
  }

  @override
  String imapLastError(String category) {
    return 'Last mailbox problem: $category';
  }

  @override
  String get imapErrorConnect => 'the mailbox server could not be reached';

  @override
  String get imapErrorTls => 'the secure connection to the mailbox failed';

  @override
  String get imapErrorAuth => 'the mailbox login was refused';

  @override
  String get imapErrorMailbox =>
      'the mailbox could not be opened for marking mail read';

  @override
  String get imapErrorProtocol => 'the mailbox server answered unexpectedly';

  @override
  String get imapErrorTimeout => 'the mailbox server did not answer in time';

  @override
  String get imapErrorOversize =>
      'a message was larger than the configured limit';

  @override
  String get imapErrorUnreadable => 'a message could not be read as a paper';

  @override
  String get imapErrorSenderUnknown => 'a sender is not an active Flow account';

  @override
  String get imapErrorSenderUnverified =>
      'a sender could not be verified (DMARC/DKIM)';

  @override
  String get imapErrorSenderMismatch => 'a sender did not match its account';

  @override
  String get imapErrorMissingType =>
      'a message named no paper type, e.g. [CDV] in the subject';

  @override
  String get imapErrorMissingSite => 'a message named no location (site: line)';

  @override
  String get imapErrorRefused =>
      'a paper was refused by the usual creation rules';

  @override
  String get imapErrorMarkSeen =>
      'a paper was created but the message could not be marked read; it will replay safely';

  @override
  String get imapErrorUnknown => 'an unexpected problem; check the server log';

  @override
  String get rolesAdminTitle => 'Roles';

  @override
  String get rolesAdminSubtitle =>
      'Position roles are data: create one, set its flags and what it may do by default, and it works at once.';

  @override
  String get rolesAdminNewRole => 'New role';

  @override
  String rolesAdminEditRole(Object name) {
    return 'Edit role — $name';
  }

  @override
  String get rolesAdminCodeHint =>
      'Lower-case letters, digits and underscores. The code never changes after creation.';

  @override
  String get rolesAdminFlags => 'Flags';

  @override
  String get rolesAdminBundle => 'Default capabilities';

  @override
  String get rolesAdminHolders => 'Holders';

  @override
  String get rolesAdminSystem => 'System';

  @override
  String get rolesAdminBundleHint =>
      'What a holder of this role may do by default. Per-person overrides on the access screen still apply on top.';

  @override
  String get rolesAdminActiveHint =>
      'An inactive role cannot be assigned and stops counting for the people who hold it.';

  @override
  String get rolesAdminClaimScope => 'Claimed';

  @override
  String get rolesAdminFlagAllSites => 'Every factory';

  @override
  String get rolesAdminFlagSiteWideView => 'Site-wide view';

  @override
  String get rolesAdminFlagTopApprover => 'Top approver';

  @override
  String get rolesAdminFlagAdminGrantOnly => 'Administrator grants only';

  @override
  String get rolesAdminFlagSignupOffered => 'Offered at sign-up';

  @override
  String get rolesAdminFlagHintAllSites =>
      'Holders reach every factory, assigned or not.';

  @override
  String get rolesAdminFlagHintSiteWideView =>
      'Holders see every document of the factories they can access.';

  @override
  String get rolesAdminFlagHintTopApprover =>
      'Holders approve at the top of any factory\'s chain.';

  @override
  String get rolesAdminFlagHintAdminGrantOnly =>
      'Only the Administrator may grant this role; lower admins cannot.';

  @override
  String get rolesAdminFlagHintSignupOffered =>
      'Shown on the sign-up form while its claim is free.';

  @override
  String get rolesAdminClaimNone => 'Freely held';

  @override
  String get rolesAdminClaimGlobal => 'Once, company-wide';

  @override
  String get rolesAdminClaimFactory => 'Once per factory';

  @override
  String get rolesAdminClaimDepartment => 'Once per department';

  @override
  String get navRoles => 'Roles';

  @override
  String get etaFloor => 'Floor';

  @override
  String get etaRoom => 'Room';

  @override
  String get etaAdditionalInformation => 'Additional information';

  @override
  String get adminDescGuide =>
      'How everything here works, for your role: what each screen does and where each task is done.';

  @override
  String get adminDescRoles =>
      'The position roles themselves: their flags and what each one may do by default.';

  @override
  String get adminDescCsvImport =>
      'Bring accounts or papers in from a CSV file, checked line by line first.';

  @override
  String get cyclesEmpty =>
      'No approval cycles yet. Create a document type and its cycle appears here.';

  @override
  String get notifprefsEventPrivilegeChangeSubmitted =>
      'Privilege change waiting for a checker';

  @override
  String get notifprefsEventPrivilegeChangeApproved =>
      'Privilege change approved';

  @override
  String get notifprefsEventPrivilegeChangeRejected =>
      'Privilege change declined';

  @override
  String get notifprefsEventPrivilegeChangeCancelled =>
      'Privilege change cancelled';

  @override
  String get notifprefsEventPrivilegeChangeConflict =>
      'Privilege change needs proposing again';

  @override
  String get notificationsEventsPrivilegeChangeSubmitted =>
      'A privilege change is waiting for a checker';

  @override
  String get notificationsEventsPrivilegeChangeApproved =>
      'A privilege change was approved';

  @override
  String get notificationsEventsPrivilegeChangeRejected =>
      'A privilege change was declined';

  @override
  String get notificationsEventsPrivilegeChangeCancelled =>
      'A privilege change was cancelled';

  @override
  String get notificationsEventsPrivilegeChangeConflict =>
      'A privilege change needs proposing again';

  @override
  String get accountTwoFactor => 'Two-factor authentication';

  @override
  String get accountTwoFactorHint =>
      'A second step at sign-in: a code from your authenticator app. Recovery codes cover a lost phone.';

  @override
  String get accountTwoFactorOff => 'Two-factor authentication is off.';

  @override
  String get accountTwoFactorOnNow => 'Two-factor authentication is on.';

  @override
  String accountTwoFactorOn(String at) {
    return 'On since $at';
  }

  @override
  String accountTwoFactorCodesLeft(String count) {
    return 'Recovery codes left: $count';
  }

  @override
  String get accountTwoFactorEnable => 'Turn on';

  @override
  String get accountTwoFactorDisable => 'Turn off';

  @override
  String get accountTwoFactorRegenerate => 'New recovery codes';

  @override
  String get accountTwoFactorCancel => 'Cancel';

  @override
  String get accountTwoFactorConfirm => 'Confirm';

  @override
  String get accountTwoFactorCode => 'Code from the app';

  @override
  String get accountTwoFactorPasswordHint =>
      'Type your password to start. Nothing changes until you confirm a code.';

  @override
  String get accountTwoFactorScan =>
      'Scan this with your authenticator app, then type the six-digit code it shows.';

  @override
  String get accountTwoFactorSecret => 'Or type this key:';

  @override
  String get accountTwoFactorRecoveryTitle => 'Recovery codes';

  @override
  String get accountTwoFactorRecoveryNote =>
      'Each code works once. Keep them somewhere safe and offline; they are shown only now.';

  @override
  String get accountTwoFactorRecoveryDone => 'Done';

  @override
  String get accountTwoFactorDisableHint =>
      'Type your password and a current code to turn it off.';

  @override
  String get accountTwoFactorRegenerateHint =>
      'Type your password and a current code to replace every recovery code.';

  @override
  String get accountTwoFactorEnabled => 'Two-factor authentication is on';

  @override
  String get accountTwoFactorDisabled => 'Two-factor authentication is off now';

  @override
  String get accountTwoFactorCodesIssued => 'New recovery codes issued';

  @override
  String get accountTwoFactorUnavailable =>
      'Two-factor authentication is not available on this installation.';

  @override
  String get pinTitle => 'Your PIN';

  @override
  String get pinHint =>
      'Enter the PIN you set in your account. Not your password.';

  @override
  String get pinLabel => 'PIN';

  @override
  String get pinSubmit => 'Sign in';

  @override
  String get pinInvalid =>
      'That PIN is not right. Check the digits and try again, or ask an administrator to reset it.';

  @override
  String get pinBack => 'Back to sign in';

  @override
  String get accountPin => 'Sign-in PIN';

  @override
  String get accountPinHint =>
      'A six-digit PIN you choose, asked for after your password when you sign in.';

  @override
  String get accountPinOn =>
      'On. Your password and your PIN are both asked for at sign-in.';

  @override
  String get accountPinOff => 'Off. Your password alone signs you in.';

  @override
  String get accountPinSet => 'Set a PIN';

  @override
  String get accountPinSetHint =>
      'Enter your password, then choose six digits you can remember. Not a run like 123456.';

  @override
  String get accountPinNew => 'New PIN';

  @override
  String get accountPinCurrent => 'Current PIN';

  @override
  String get accountPinChange => 'Change the PIN';

  @override
  String get accountPinChangeHint =>
      'Enter the PIN you use now, then the new one.';

  @override
  String get accountPinCancel => 'Cancel';

  @override
  String get accountPinSaved => 'Your PIN is set.';

  @override
  String get accountPinChanged => 'Your PIN is changed.';

  @override
  String get accountPinLocked =>
      'Too many wrong PINs. Sign-in with the PIN is locked for a while.';

  @override
  String get accountPinUnavailable =>
      'This server does not offer a sign-in PIN yet.';

  @override
  String get custodyLabel =>
      'Custody on a person (عهدة), not on the department budget';

  @override
  String get custodyHint =>
      'Tick this when the money is on somebody who must settle it, even if the paper is administrative or an advance that is not custody. The department budget is then left alone.';

  @override
  String get paidFrom => 'Paid from';

  @override
  String paidFromCustody(Object name) {
    return 'Custody on $name: he settles it';
  }

  @override
  String get paidFromBudget => 'The department budget';
}
