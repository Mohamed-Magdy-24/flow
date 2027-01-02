import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:material_ui/material_ui.dart' show GlobalMaterialLocalizations;
import 'package:intl/intl.dart' as intl;

import 'app_localizations_ar.dart';
import 'app_localizations_en.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        ...GlobalMaterialLocalizations.delegates,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('ar'),
    Locale('en'),
  ];

  /// No description provided for @appName.
  ///
  /// In en, this message translates to:
  /// **'Flow'**
  String get appName;

  /// No description provided for @showPassword.
  ///
  /// In en, this message translates to:
  /// **'Show password'**
  String get showPassword;

  /// No description provided for @hidePassword.
  ///
  /// In en, this message translates to:
  /// **'Hide password'**
  String get hidePassword;

  /// No description provided for @title.
  ///
  /// In en, this message translates to:
  /// **'Sign in to Flow'**
  String get title;

  /// No description provided for @tagline.
  ///
  /// In en, this message translates to:
  /// **'Every document, from request to approval'**
  String get tagline;

  /// No description provided for @haveAccount.
  ///
  /// In en, this message translates to:
  /// **'Already have an account? Sign in'**
  String get haveAccount;

  /// No description provided for @fullName.
  ///
  /// In en, this message translates to:
  /// **'Full name'**
  String get fullName;

  /// No description provided for @factory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get factory;

  /// No description provided for @factoryPick.
  ///
  /// In en, this message translates to:
  /// **'Pick your factory'**
  String get factoryPick;

  /// No description provided for @department.
  ///
  /// In en, this message translates to:
  /// **'Department'**
  String get department;

  /// No description provided for @departmentPick.
  ///
  /// In en, this message translates to:
  /// **'Pick your department'**
  String get departmentPick;

  /// No description provided for @position.
  ///
  /// In en, this message translates to:
  /// **'Position'**
  String get position;

  /// No description provided for @confirmPassword.
  ///
  /// In en, this message translates to:
  /// **'Confirm password'**
  String get confirmPassword;

  /// No description provided for @weak.
  ///
  /// In en, this message translates to:
  /// **'Use at least 8 characters.'**
  String get weak;

  /// No description provided for @mismatch.
  ///
  /// In en, this message translates to:
  /// **'Passwords do not match.'**
  String get mismatch;

  /// No description provided for @exists.
  ///
  /// In en, this message translates to:
  /// **'An account with this email already exists.'**
  String get exists;

  /// No description provided for @fieldsRequired.
  ///
  /// In en, this message translates to:
  /// **'Fill in every field.'**
  String get fieldsRequired;

  /// No description provided for @signIn.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get signIn;

  /// No description provided for @email.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get email;

  /// No description provided for @password.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get password;

  /// No description provided for @server.
  ///
  /// In en, this message translates to:
  /// **'Server address'**
  String get server;

  /// No description provided for @serverHint.
  ///
  /// In en, this message translates to:
  /// **'https://flow.example.com'**
  String get serverHint;

  /// No description provided for @signOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get signOut;

  /// No description provided for @invalidLogin.
  ///
  /// In en, this message translates to:
  /// **'Wrong email or password.'**
  String get invalidLogin;

  /// No description provided for @rememberMe.
  ///
  /// In en, this message translates to:
  /// **'Remember me on this device'**
  String get rememberMe;

  /// No description provided for @twoFactorTitle.
  ///
  /// In en, this message translates to:
  /// **'Two-step verification'**
  String get twoFactorTitle;

  /// No description provided for @twoFactorHint.
  ///
  /// In en, this message translates to:
  /// **'Enter the 6-digit code from your authenticator app. Lost your phone? Enter a recovery code instead.'**
  String get twoFactorHint;

  /// No description provided for @twoFactorCode.
  ///
  /// In en, this message translates to:
  /// **'Verification code'**
  String get twoFactorCode;

  /// No description provided for @twoFactorSubmit.
  ///
  /// In en, this message translates to:
  /// **'Verify and sign in'**
  String get twoFactorSubmit;

  /// No description provided for @twoFactorInvalid.
  ///
  /// In en, this message translates to:
  /// **'That code is not right, or it has expired. Try the current code from your app.'**
  String get twoFactorInvalid;

  /// No description provided for @twoFactorBack.
  ///
  /// In en, this message translates to:
  /// **'Back to sign in'**
  String get twoFactorBack;

  /// No description provided for @ssoSubmit.
  ///
  /// In en, this message translates to:
  /// **'Sign in with single sign-on'**
  String get ssoSubmit;

  /// No description provided for @ssoFailed.
  ///
  /// In en, this message translates to:
  /// **'Single sign-on did not finish. Try again, or sign in with your email and password.'**
  String get ssoFailed;

  /// No description provided for @network.
  ///
  /// In en, this message translates to:
  /// **'Could not reach the server.'**
  String get network;

  /// No description provided for @rateLimited.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Wait a few minutes, then try again.'**
  String get rateLimited;

  /// No description provided for @sessionEnded.
  ///
  /// In en, this message translates to:
  /// **'Your session ended. Sign in again.'**
  String get sessionEnded;

  /// No description provided for @serverProblem.
  ///
  /// In en, this message translates to:
  /// **'The server has a problem. Try again later.'**
  String get serverProblem;

  /// No description provided for @failed.
  ///
  /// In en, this message translates to:
  /// **'The server refused this request without saying why. Nothing was saved; try again.'**
  String get failed;

  /// No description provided for @documents.
  ///
  /// In en, this message translates to:
  /// **'Documents'**
  String get documents;

  /// No description provided for @empty.
  ///
  /// In en, this message translates to:
  /// **'No documents yet.'**
  String get empty;

  /// No description provided for @retry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get retry;

  /// No description provided for @language.
  ///
  /// In en, this message translates to:
  /// **'العربية'**
  String get language;

  /// No description provided for @amount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get amount;

  /// No description provided for @status.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get status;

  /// No description provided for @creator.
  ///
  /// In en, this message translates to:
  /// **'Created by'**
  String get creator;

  /// No description provided for @stage.
  ///
  /// In en, this message translates to:
  /// **'Stage'**
  String get stage;

  /// No description provided for @whereNow.
  ///
  /// In en, this message translates to:
  /// **'Where it is now'**
  String get whereNow;

  /// No description provided for @heldBy.
  ///
  /// In en, this message translates to:
  /// **'Held by'**
  String get heldBy;

  /// No description provided for @quorumApprovers.
  ///
  /// In en, this message translates to:
  /// **'{approved} of {required} approvers'**
  String quorumApprovers(String approved, String required);

  /// No description provided for @quorumNeeded.
  ///
  /// In en, this message translates to:
  /// **'{required} approvers needed'**
  String quorumNeeded(String required);

  /// No description provided for @noHolder.
  ///
  /// In en, this message translates to:
  /// **'Nobody holds it'**
  String get noHolder;

  /// No description provided for @onBehalf.
  ///
  /// In en, this message translates to:
  /// **'on behalf of'**
  String get onBehalf;

  /// No description provided for @paperHolder.
  ///
  /// In en, this message translates to:
  /// **'Held by'**
  String get paperHolder;

  /// No description provided for @paperLocation.
  ///
  /// In en, this message translates to:
  /// **'Kept at'**
  String get paperLocation;

  /// No description provided for @trail.
  ///
  /// In en, this message translates to:
  /// **'Custody trail'**
  String get trail;

  /// No description provided for @approve.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get approve;

  /// No description provided for @approveTitle.
  ///
  /// In en, this message translates to:
  /// **'Approve this document?'**
  String get approveTitle;

  /// No description provided for @approveBody.
  ///
  /// In en, this message translates to:
  /// **'It moves to the next stage and cannot be undone by you.'**
  String get approveBody;

  /// No description provided for @cancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get cancel;

  /// No description provided for @confirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get confirm;

  /// No description provided for @approved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get approved;

  /// No description provided for @changed.
  ///
  /// In en, this message translates to:
  /// **'This document changed. Reloaded the latest version.'**
  String get changed;

  /// No description provided for @statusDraft.
  ///
  /// In en, this message translates to:
  /// **'Draft'**
  String get statusDraft;

  /// No description provided for @statusInReview.
  ///
  /// In en, this message translates to:
  /// **'In review'**
  String get statusInReview;

  /// No description provided for @statusAtPurchasing.
  ///
  /// In en, this message translates to:
  /// **'At purchasing'**
  String get statusAtPurchasing;

  /// No description provided for @statusReturnedToAdmin.
  ///
  /// In en, this message translates to:
  /// **'Returned to accounts admin'**
  String get statusReturnedToAdmin;

  /// No description provided for @statusReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get statusReturned;

  /// No description provided for @statusApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get statusApproved;

  /// No description provided for @statusPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get statusPaid;

  /// No description provided for @statusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get statusCancelled;

  /// No description provided for @kindArrived.
  ///
  /// In en, this message translates to:
  /// **'Reached the stage'**
  String get kindArrived;

  /// No description provided for @kindReceived.
  ///
  /// In en, this message translates to:
  /// **'Paper received'**
  String get kindReceived;

  /// No description provided for @kindApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get kindApproved;

  /// No description provided for @kindReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get kindReturned;

  /// No description provided for @kindSubmit.
  ///
  /// In en, this message translates to:
  /// **'Submitted'**
  String get kindSubmit;

  /// No description provided for @kindRelay.
  ///
  /// In en, this message translates to:
  /// **'Relayed'**
  String get kindRelay;

  /// No description provided for @kindWithdraw.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn'**
  String get kindWithdraw;

  /// No description provided for @kindTransfer.
  ///
  /// In en, this message translates to:
  /// **'Paper handed over'**
  String get kindTransfer;

  /// No description provided for @stageN.
  ///
  /// In en, this message translates to:
  /// **'Stage'**
  String get stageN;

  /// No description provided for @navDesk.
  ///
  /// In en, this message translates to:
  /// **'Desk'**
  String get navDesk;

  /// No description provided for @navSupport.
  ///
  /// In en, this message translates to:
  /// **'Support'**
  String get navSupport;

  /// No description provided for @navMine.
  ///
  /// In en, this message translates to:
  /// **'My Documents'**
  String get navMine;

  /// No description provided for @navApprovals.
  ///
  /// In en, this message translates to:
  /// **'Approvals'**
  String get navApprovals;

  /// No description provided for @navAll.
  ///
  /// In en, this message translates to:
  /// **'All Documents'**
  String get navAll;

  /// No description provided for @navNotifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get navNotifications;

  /// No description provided for @menu.
  ///
  /// In en, this message translates to:
  /// **'Menu'**
  String get menu;

  /// No description provided for @notifEmpty.
  ///
  /// In en, this message translates to:
  /// **'You are all caught up.'**
  String get notifEmpty;

  /// No description provided for @notifMarkAll.
  ///
  /// In en, this message translates to:
  /// **'Mark all as read'**
  String get notifMarkAll;

  /// No description provided for @evAwaitingAction.
  ///
  /// In en, this message translates to:
  /// **'{type} is waiting for your action'**
  String evAwaitingAction(String type);

  /// No description provided for @evReturned.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was returned'**
  String evReturned(String type);

  /// No description provided for @evApproved.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was approved'**
  String evApproved(String type);

  /// No description provided for @evAtPurchasing.
  ///
  /// In en, this message translates to:
  /// **'Your {type} reached Purchasing'**
  String evAtPurchasing(String type);

  /// No description provided for @evReturnToRelay.
  ///
  /// In en, this message translates to:
  /// **'A returned {type} needs your relay'**
  String evReturnToRelay(String type);

  /// No description provided for @evDmMessage.
  ///
  /// In en, this message translates to:
  /// **'{sender}: {excerpt}'**
  String evDmMessage(String sender, String excerpt);

  /// No description provided for @evPurchased.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was purchased'**
  String evPurchased(String type);

  /// No description provided for @evPaid.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was paid'**
  String evPaid(String type);

  /// No description provided for @evDelegationStarted.
  ///
  /// In en, this message translates to:
  /// **'You were delegated approval authority until {endsAt}'**
  String evDelegationStarted(String endsAt);

  /// No description provided for @evCancelled.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was cancelled'**
  String evCancelled(String type);

  /// No description provided for @evAccessGranted.
  ///
  /// In en, this message translates to:
  /// **'Your account access was updated. You can create: {types}'**
  String evAccessGranted(String types);

  /// No description provided for @evStepReminder.
  ///
  /// In en, this message translates to:
  /// **'{type} has been waiting for you for {hours} hours'**
  String evStepReminder(String type, String hours);

  /// No description provided for @evStepEscalated.
  ///
  /// In en, this message translates to:
  /// **'{type} has been stuck at stage {step} for {hours} hours'**
  String evStepEscalated(String type, String step, String hours);

  /// No description provided for @evChatMessage.
  ///
  /// In en, this message translates to:
  /// **'New message on {type}'**
  String evChatMessage(String type);

  /// No description provided for @roleStandardUser.
  ///
  /// In en, this message translates to:
  /// **'Standard User'**
  String get roleStandardUser;

  /// No description provided for @roleDeptManager.
  ///
  /// In en, this message translates to:
  /// **'Department Manager'**
  String get roleDeptManager;

  /// No description provided for @roleFactoryManager.
  ///
  /// In en, this message translates to:
  /// **'Factory Manager'**
  String get roleFactoryManager;

  /// No description provided for @roleAccountsAdmin.
  ///
  /// In en, this message translates to:
  /// **'Accounts Admin'**
  String get roleAccountsAdmin;

  /// No description provided for @roleAccountant.
  ///
  /// In en, this message translates to:
  /// **'Accountant'**
  String get roleAccountant;

  /// No description provided for @roleAccountsSupervisor.
  ///
  /// In en, this message translates to:
  /// **'Accounts Supervisor'**
  String get roleAccountsSupervisor;

  /// No description provided for @roleAccountsManager.
  ///
  /// In en, this message translates to:
  /// **'Accounts Manager'**
  String get roleAccountsManager;

  /// No description provided for @roleTreasuryOfficer.
  ///
  /// In en, this message translates to:
  /// **'Treasury Officer'**
  String get roleTreasuryOfficer;

  /// No description provided for @roleFinanceManager.
  ///
  /// In en, this message translates to:
  /// **'Finance Manager'**
  String get roleFinanceManager;

  /// No description provided for @roleTreasuryManager.
  ///
  /// In en, this message translates to:
  /// **'Treasury Manager'**
  String get roleTreasuryManager;

  /// No description provided for @roleCfo.
  ///
  /// In en, this message translates to:
  /// **'CFO'**
  String get roleCfo;

  /// No description provided for @roleGm.
  ///
  /// In en, this message translates to:
  /// **'General Manager'**
  String get roleGm;

  /// No description provided for @roleAuditor.
  ///
  /// In en, this message translates to:
  /// **'Auditor'**
  String get roleAuditor;

  /// No description provided for @rolePurchasingManager.
  ///
  /// In en, this message translates to:
  /// **'Purchasing Manager'**
  String get rolePurchasingManager;

  /// No description provided for @rolePurchasingOfficer.
  ///
  /// In en, this message translates to:
  /// **'Purchasing Officer'**
  String get rolePurchasingOfficer;

  /// No description provided for @roleSystemAdmin.
  ///
  /// In en, this message translates to:
  /// **'System Admin'**
  String get roleSystemAdmin;

  /// No description provided for @typePr.
  ///
  /// In en, this message translates to:
  /// **'Purchase Requisition'**
  String get typePr;

  /// No description provided for @typeCdv.
  ///
  /// In en, this message translates to:
  /// **'Cash Disbursement Voucher'**
  String get typeCdv;

  /// No description provided for @typePcv.
  ///
  /// In en, this message translates to:
  /// **'Petty Cash Voucher'**
  String get typePcv;

  /// No description provided for @search.
  ///
  /// In en, this message translates to:
  /// **'Search by number or summary'**
  String get search;

  /// No description provided for @back.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get back;

  /// No description provided for @inboxTitle.
  ///
  /// In en, this message translates to:
  /// **'Inbox'**
  String get inboxTitle;

  /// No description provided for @inboxEmpty.
  ///
  /// In en, this message translates to:
  /// **'No conversations yet'**
  String get inboxEmpty;

  /// No description provided for @inboxHint.
  ///
  /// In en, this message translates to:
  /// **'A conversation starts when a manager or admin messages you, or when you message your manager about a returned paper.'**
  String get inboxHint;

  /// No description provided for @noMessages.
  ///
  /// In en, this message translates to:
  /// **'No messages yet'**
  String get noMessages;

  /// No description provided for @composer.
  ///
  /// In en, this message translates to:
  /// **'Write a message'**
  String get composer;

  /// No description provided for @send.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get send;

  /// No description provided for @newConv.
  ///
  /// In en, this message translates to:
  /// **'New conversation'**
  String get newConv;

  /// No description provided for @searchPeople.
  ///
  /// In en, this message translates to:
  /// **'Search people'**
  String get searchPeople;

  /// No description provided for @unreadN.
  ///
  /// In en, this message translates to:
  /// **'{count} unread'**
  String unreadN(String count);

  /// No description provided for @noMatches.
  ///
  /// In en, this message translates to:
  /// **'No results.'**
  String get noMatches;

  /// No description provided for @newTitle.
  ///
  /// In en, this message translates to:
  /// **'New Document'**
  String get newTitle;

  /// No description provided for @chooseType.
  ///
  /// In en, this message translates to:
  /// **'Document type'**
  String get chooseType;

  /// No description provided for @chooseFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get chooseFactory;

  /// No description provided for @saveDraft.
  ///
  /// In en, this message translates to:
  /// **'Save draft'**
  String get saveDraft;

  /// No description provided for @saveAndSubmit.
  ///
  /// In en, this message translates to:
  /// **'Save and submit'**
  String get saveAndSubmit;

  /// No description provided for @optional.
  ///
  /// In en, this message translates to:
  /// **'Optional'**
  String get optional;

  /// No description provided for @currencyLabel.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get currencyLabel;

  /// No description provided for @newBtn.
  ///
  /// In en, this message translates to:
  /// **'New'**
  String get newBtn;

  /// No description provided for @needsAttach.
  ///
  /// In en, this message translates to:
  /// **'This type needs {count} attachment(s). Save the draft, attach the files on the document page, then submit.'**
  String needsAttach(String count);

  /// No description provided for @noTypes.
  ///
  /// In en, this message translates to:
  /// **'Your roles cannot create documents.'**
  String get noTypes;

  /// No description provided for @summaryLabel.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get summaryLabel;

  /// No description provided for @optCash.
  ///
  /// In en, this message translates to:
  /// **'Cash'**
  String get optCash;

  /// No description provided for @optCheque.
  ///
  /// In en, this message translates to:
  /// **'Cheque'**
  String get optCheque;

  /// No description provided for @optTransfer.
  ///
  /// In en, this message translates to:
  /// **'Bank transfer'**
  String get optTransfer;

  /// No description provided for @saved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get saved;

  /// No description provided for @homeSubtitle.
  ///
  /// In en, this message translates to:
  /// **'{awaiting} waiting for your action. {mine} documents of yours are open.'**
  String homeSubtitle(String awaiting, String mine);

  /// No description provided for @homeAwaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting for you'**
  String get homeAwaiting;

  /// No description provided for @homeInReview.
  ///
  /// In en, this message translates to:
  /// **'Your documents in review'**
  String get homeInReview;

  /// No description provided for @homeReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned to you'**
  String get homeReturned;

  /// No description provided for @homeRecent.
  ///
  /// In en, this message translates to:
  /// **'Your recent documents'**
  String get homeRecent;

  /// No description provided for @homeRecentEmpty.
  ///
  /// In en, this message translates to:
  /// **'You have not created any documents yet.'**
  String get homeRecentEmpty;

  /// No description provided for @homeMorning.
  ///
  /// In en, this message translates to:
  /// **'Good morning'**
  String get homeMorning;

  /// No description provided for @homeAfternoon.
  ///
  /// In en, this message translates to:
  /// **'Good afternoon'**
  String get homeAfternoon;

  /// No description provided for @homeEvening.
  ///
  /// In en, this message translates to:
  /// **'Good evening'**
  String get homeEvening;

  /// No description provided for @homeQueue.
  ///
  /// In en, this message translates to:
  /// **'Approval queue'**
  String get homeQueue;

  /// No description provided for @homeThroughput.
  ///
  /// In en, this message translates to:
  /// **'Submitted this month'**
  String get homeThroughput;

  /// No description provided for @homeThisMonth.
  ///
  /// In en, this message translates to:
  /// **'this month'**
  String get homeThisMonth;

  /// No description provided for @homeVsLastMonth.
  ///
  /// In en, this message translates to:
  /// **'vs last month'**
  String get homeVsLastMonth;

  /// No description provided for @homePendingNow.
  ///
  /// In en, this message translates to:
  /// **'Pending now'**
  String get homePendingNow;

  /// No description provided for @homeReturnedRate.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get homeReturnedRate;

  /// No description provided for @homeApprovedMonth.
  ///
  /// In en, this message translates to:
  /// **'Approved this month'**
  String get homeApprovedMonth;

  /// No description provided for @homeStageMix.
  ///
  /// In en, this message translates to:
  /// **'Stage mix'**
  String get homeStageMix;

  /// No description provided for @homeStageMixSub.
  ///
  /// In en, this message translates to:
  /// **'{total} documents in the pipeline'**
  String homeStageMixSub(String total);

  /// No description provided for @homeStage.
  ///
  /// In en, this message translates to:
  /// **'Stage {n}'**
  String homeStage(String n);

  /// No description provided for @homeNoPending.
  ///
  /// In en, this message translates to:
  /// **'Nothing is waiting in the pipeline.'**
  String get homeNoPending;

  /// No description provided for @homeCleanRate.
  ///
  /// In en, this message translates to:
  /// **'{pct}% of submitted documents were never returned.'**
  String homeCleanRate(String pct);

  /// No description provided for @homeViewAll.
  ///
  /// In en, this message translates to:
  /// **'View all'**
  String get homeViewAll;

  /// No description provided for @homeChartApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get homeChartApproved;

  /// No description provided for @navHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get navHome;

  /// No description provided for @trackingTitle.
  ///
  /// In en, this message translates to:
  /// **'Paper tracking'**
  String get trackingTitle;

  /// No description provided for @trackingSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Where each document is now, who holds it, and what has stopped moving.'**
  String get trackingSubtitle;

  /// No description provided for @trackingStuckTitle.
  ///
  /// In en, this message translates to:
  /// **'Stuck documents'**
  String get trackingStuckTitle;

  /// No description provided for @trackingLoadTitle.
  ///
  /// In en, this message translates to:
  /// **'Who holds how many'**
  String get trackingLoadTitle;

  /// No description provided for @trackingWaitingAtLeast.
  ///
  /// In en, this message translates to:
  /// **'Waiting at least'**
  String get trackingWaitingAtLeast;

  /// No description provided for @trackingOldest.
  ///
  /// In en, this message translates to:
  /// **'Oldest'**
  String get trackingOldest;

  /// No description provided for @trackingNoneStuck.
  ///
  /// In en, this message translates to:
  /// **'Nothing is stuck for this long'**
  String get trackingNoneStuck;

  /// No description provided for @trackingNoneHeld.
  ///
  /// In en, this message translates to:
  /// **'No document is waiting on anyone'**
  String get trackingNoneHeld;

  /// No description provided for @trackingDaysOnly.
  ///
  /// In en, this message translates to:
  /// **'{days}d'**
  String trackingDaysOnly(String days);

  /// No description provided for @trackingDaysHours.
  ///
  /// In en, this message translates to:
  /// **'{days}d {hours}h'**
  String trackingDaysHours(String days, String hours);

  /// No description provided for @trackingHoursOnly.
  ///
  /// In en, this message translates to:
  /// **'{hours}h'**
  String trackingHoursOnly(String hours);

  /// No description provided for @trackingStepN.
  ///
  /// In en, this message translates to:
  /// **'Stage {step}'**
  String trackingStepN(String step);

  /// No description provided for @navTracking.
  ///
  /// In en, this message translates to:
  /// **'Paper tracking'**
  String get navTracking;

  /// No description provided for @accountFullName.
  ///
  /// In en, this message translates to:
  /// **'Full name'**
  String get accountFullName;

  /// No description provided for @accountJobTitle.
  ///
  /// In en, this message translates to:
  /// **'Job title'**
  String get accountJobTitle;

  /// No description provided for @accountPhone.
  ///
  /// In en, this message translates to:
  /// **'Phone'**
  String get accountPhone;

  /// No description provided for @accountEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get accountEmail;

  /// No description provided for @accountSaveProfile.
  ///
  /// In en, this message translates to:
  /// **'Save profile'**
  String get accountSaveProfile;

  /// No description provided for @accountMyAccess.
  ///
  /// In en, this message translates to:
  /// **'What you can do'**
  String get accountMyAccess;

  /// No description provided for @accountNoRoles.
  ///
  /// In en, this message translates to:
  /// **'No approval roles'**
  String get accountNoRoles;

  /// No description provided for @accountNoTypes.
  ///
  /// In en, this message translates to:
  /// **'No document types'**
  String get accountNoTypes;

  /// No description provided for @accountNoSites.
  ///
  /// In en, this message translates to:
  /// **'No factories'**
  String get accountNoSites;

  /// No description provided for @accountAccessNote.
  ///
  /// In en, this message translates to:
  /// **'The finance manager, the CFO, the GM or the Administrator gives you access. You can see and create only what your account has been granted.'**
  String get accountAccessNote;

  /// No description provided for @accountRoles.
  ///
  /// In en, this message translates to:
  /// **'Approval roles'**
  String get accountRoles;

  /// No description provided for @accountTypes.
  ///
  /// In en, this message translates to:
  /// **'Can create'**
  String get accountTypes;

  /// No description provided for @accountSites.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get accountSites;

  /// No description provided for @accountSecurity.
  ///
  /// In en, this message translates to:
  /// **'Security'**
  String get accountSecurity;

  /// No description provided for @accountSecurityHint.
  ///
  /// In en, this message translates to:
  /// **'Change your password or sign out of other devices.'**
  String get accountSecurityHint;

  /// No description provided for @accountCurrentPassword.
  ///
  /// In en, this message translates to:
  /// **'Current password'**
  String get accountCurrentPassword;

  /// No description provided for @accountNewPassword.
  ///
  /// In en, this message translates to:
  /// **'New password'**
  String get accountNewPassword;

  /// No description provided for @accountConfirmPassword.
  ///
  /// In en, this message translates to:
  /// **'Confirm new password'**
  String get accountConfirmPassword;

  /// No description provided for @accountPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'At least 8 characters.'**
  String get accountPasswordHint;

  /// No description provided for @accountPasswordMismatch.
  ///
  /// In en, this message translates to:
  /// **'The new passwords do not match.'**
  String get accountPasswordMismatch;

  /// No description provided for @accountChangePassword.
  ///
  /// In en, this message translates to:
  /// **'Change password'**
  String get accountChangePassword;

  /// No description provided for @accountPasswordChanged.
  ///
  /// In en, this message translates to:
  /// **'Password changed. Other devices were signed out.'**
  String get accountPasswordChanged;

  /// No description provided for @accountSessions.
  ///
  /// In en, this message translates to:
  /// **'Signed-in devices'**
  String get accountSessions;

  /// No description provided for @accountSessionsHint.
  ///
  /// In en, this message translates to:
  /// **'Each row is a place where this account is signed in.'**
  String get accountSessionsHint;

  /// No description provided for @accountThisDevice.
  ///
  /// In en, this message translates to:
  /// **'This device'**
  String get accountThisDevice;

  /// No description provided for @accountStartedAt.
  ///
  /// In en, this message translates to:
  /// **'Signed in'**
  String get accountStartedAt;

  /// No description provided for @accountLastActive.
  ///
  /// In en, this message translates to:
  /// **'Last active'**
  String get accountLastActive;

  /// No description provided for @accountEndSession.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get accountEndSession;

  /// No description provided for @accountEndOthers.
  ///
  /// In en, this message translates to:
  /// **'Sign out other devices'**
  String get accountEndOthers;

  /// No description provided for @accountNoOtherSessions.
  ///
  /// In en, this message translates to:
  /// **'No other devices are signed in.'**
  String get accountNoOtherSessions;

  /// No description provided for @accountFlowId.
  ///
  /// In en, this message translates to:
  /// **'Flow ID'**
  String get accountFlowId;

  /// No description provided for @accountFlowIdHint.
  ///
  /// In en, this message translates to:
  /// **'Your unique ID. Other users see it with your name.'**
  String get accountFlowIdHint;

  /// No description provided for @accountProfile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get accountProfile;

  /// No description provided for @accountTitle.
  ///
  /// In en, this message translates to:
  /// **'Account settings'**
  String get accountTitle;

  /// No description provided for @accountSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Your profile, photo and preferences. The same account signs in to the mobile app.'**
  String get accountSubtitle;

  /// No description provided for @notifprefsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notification preferences'**
  String get notifprefsTitle;

  /// No description provided for @notifprefsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Choose which events land in your notifications. Changes apply to new notifications only.'**
  String get notifprefsSubtitle;

  /// No description provided for @notifprefsOn.
  ///
  /// In en, this message translates to:
  /// **'On'**
  String get notifprefsOn;

  /// No description provided for @notifprefsOff.
  ///
  /// In en, this message translates to:
  /// **'Muted'**
  String get notifprefsOff;

  /// No description provided for @notifprefsEventAwaitingAction.
  ///
  /// In en, this message translates to:
  /// **'Waiting for my action'**
  String get notifprefsEventAwaitingAction;

  /// No description provided for @notifprefsEventApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get notifprefsEventApproved;

  /// No description provided for @notifprefsEventAtPurchasing.
  ///
  /// In en, this message translates to:
  /// **'Sent to purchasing'**
  String get notifprefsEventAtPurchasing;

  /// No description provided for @notifprefsEventReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned to me'**
  String get notifprefsEventReturned;

  /// No description provided for @notifprefsEventReturnToRelay.
  ///
  /// In en, this message translates to:
  /// **'Return to relay'**
  String get notifprefsEventReturnToRelay;

  /// No description provided for @notifprefsEventPaid.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get notifprefsEventPaid;

  /// No description provided for @notifprefsEventPurchased.
  ///
  /// In en, this message translates to:
  /// **'Purchased'**
  String get notifprefsEventPurchased;

  /// No description provided for @notifprefsEventCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get notifprefsEventCancelled;

  /// No description provided for @notifprefsEventChatMessage.
  ///
  /// In en, this message translates to:
  /// **'Document chat messages'**
  String get notifprefsEventChatMessage;

  /// No description provided for @notifprefsEventDmMessage.
  ///
  /// In en, this message translates to:
  /// **'Direct messages'**
  String get notifprefsEventDmMessage;

  /// No description provided for @notifprefsEventDelegationStarted.
  ///
  /// In en, this message translates to:
  /// **'Delegation assigned to me'**
  String get notifprefsEventDelegationStarted;

  /// No description provided for @notifprefsEventAccessGranted.
  ///
  /// In en, this message translates to:
  /// **'Access granted to my account'**
  String get notifprefsEventAccessGranted;

  /// No description provided for @notifprefsEventStepReminder.
  ///
  /// In en, this message translates to:
  /// **'Reminder: waiting too long'**
  String get notifprefsEventStepReminder;

  /// No description provided for @notifprefsEventStepEscalated.
  ///
  /// In en, this message translates to:
  /// **'Escalation: stuck document'**
  String get notifprefsEventStepEscalated;

  /// No description provided for @navAccount.
  ///
  /// In en, this message translates to:
  /// **'Account settings'**
  String get navAccount;

  /// No description provided for @navNotifPrefs.
  ///
  /// In en, this message translates to:
  /// **'Notification preferences'**
  String get navNotifPrefs;

  /// No description provided for @navSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get navSettings;

  /// No description provided for @archiveTitle.
  ///
  /// In en, this message translates to:
  /// **'Archive'**
  String get archiveTitle;

  /// No description provided for @archiveSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Legacy files kept for reference, searchable by type and date.'**
  String get archiveSubtitle;

  /// No description provided for @archiveSearchPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Title, reference, notes, file name or file contents'**
  String get archiveSearchPlaceholder;

  /// No description provided for @archiveSearchPlaceholderCross.
  ///
  /// In en, this message translates to:
  /// **'Title, reference, file contents, or the number or supplier of a linked document'**
  String get archiveSearchPlaceholderCross;

  /// No description provided for @archiveFiles.
  ///
  /// In en, this message translates to:
  /// **'Files'**
  String get archiveFiles;

  /// No description provided for @archiveDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get archiveDate;

  /// No description provided for @archiveReference.
  ///
  /// In en, this message translates to:
  /// **'Reference no'**
  String get archiveReference;

  /// No description provided for @archiveNotes.
  ///
  /// In en, this message translates to:
  /// **'Notes'**
  String get archiveNotes;

  /// No description provided for @archiveLinkedDocs.
  ///
  /// In en, this message translates to:
  /// **'Linked documents'**
  String get archiveLinkedDocs;

  /// No description provided for @archiveNoLinks.
  ///
  /// In en, this message translates to:
  /// **'No documents linked yet.'**
  String get archiveNoLinks;

  /// No description provided for @archiveEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing in the archive yet'**
  String get archiveEmpty;

  /// No description provided for @archiveNoResults.
  ///
  /// In en, this message translates to:
  /// **'No records match the filters.'**
  String get archiveNoResults;

  /// No description provided for @navArchive.
  ///
  /// In en, this message translates to:
  /// **'Archive'**
  String get navArchive;

  /// No description provided for @type.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get type;

  /// No description provided for @searchPlain.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get searchPlain;

  /// No description provided for @auditTitle.
  ///
  /// In en, this message translates to:
  /// **'Audit log'**
  String get auditTitle;

  /// No description provided for @auditSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Every action in the system, hash-chained and tamper-evident.'**
  String get auditSubtitle;

  /// No description provided for @auditDocFilter.
  ///
  /// In en, this message translates to:
  /// **'Filter by document number'**
  String get auditDocFilter;

  /// No description provided for @auditEmpty.
  ///
  /// In en, this message translates to:
  /// **'No audit entries match these filters.'**
  String get auditEmpty;

  /// No description provided for @auditSystem.
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get auditSystem;

  /// No description provided for @auditActionApprove.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get auditActionApprove;

  /// No description provided for @auditActionCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get auditActionCancel;

  /// No description provided for @auditActionChangePassword.
  ///
  /// In en, this message translates to:
  /// **'Changed password'**
  String get auditActionChangePassword;

  /// No description provided for @auditActionCreate.
  ///
  /// In en, this message translates to:
  /// **'Created'**
  String get auditActionCreate;

  /// No description provided for @auditActionCreateDraft.
  ///
  /// In en, this message translates to:
  /// **'Created draft'**
  String get auditActionCreateDraft;

  /// No description provided for @auditActionDelete.
  ///
  /// In en, this message translates to:
  /// **'Deleted'**
  String get auditActionDelete;

  /// No description provided for @auditActionEdit.
  ///
  /// In en, this message translates to:
  /// **'Edited'**
  String get auditActionEdit;

  /// No description provided for @auditActionEndOtherSessions.
  ///
  /// In en, this message translates to:
  /// **'Signed out other sessions'**
  String get auditActionEndOtherSessions;

  /// No description provided for @auditActionEndSession.
  ///
  /// In en, this message translates to:
  /// **'Ended session'**
  String get auditActionEndSession;

  /// No description provided for @auditActionHide.
  ///
  /// In en, this message translates to:
  /// **'Hid'**
  String get auditActionHide;

  /// No description provided for @auditActionPay.
  ///
  /// In en, this message translates to:
  /// **'Marked paid'**
  String get auditActionPay;

  /// No description provided for @auditActionPost.
  ///
  /// In en, this message translates to:
  /// **'Posted'**
  String get auditActionPost;

  /// No description provided for @auditActionPurchase.
  ///
  /// In en, this message translates to:
  /// **'Marked purchased'**
  String get auditActionPurchase;

  /// No description provided for @auditActionRegister.
  ///
  /// In en, this message translates to:
  /// **'Registered'**
  String get auditActionRegister;

  /// No description provided for @auditActionRelay.
  ///
  /// In en, this message translates to:
  /// **'Relayed'**
  String get auditActionRelay;

  /// No description provided for @auditActionReplace.
  ///
  /// In en, this message translates to:
  /// **'Replaced'**
  String get auditActionReplace;

  /// No description provided for @auditActionReturn.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get auditActionReturn;

  /// No description provided for @auditActionSubmit.
  ///
  /// In en, this message translates to:
  /// **'Submitted'**
  String get auditActionSubmit;

  /// No description provided for @auditActionUpdate.
  ///
  /// In en, this message translates to:
  /// **'Updated'**
  String get auditActionUpdate;

  /// No description provided for @auditActionUpdateContent.
  ///
  /// In en, this message translates to:
  /// **'Edited content'**
  String get auditActionUpdateContent;

  /// No description provided for @auditActionUpdateProfile.
  ///
  /// In en, this message translates to:
  /// **'Updated profile'**
  String get auditActionUpdateProfile;

  /// No description provided for @auditActionUpload.
  ///
  /// In en, this message translates to:
  /// **'Uploaded file'**
  String get auditActionUpload;

  /// No description provided for @auditActionWithdraw.
  ///
  /// In en, this message translates to:
  /// **'Withdrew'**
  String get auditActionWithdraw;

  /// No description provided for @auditActionReceive.
  ///
  /// In en, this message translates to:
  /// **'Marked received'**
  String get auditActionReceive;

  /// No description provided for @auditActionRemind.
  ///
  /// In en, this message translates to:
  /// **'Sent reminder'**
  String get auditActionRemind;

  /// No description provided for @auditActionEscalate.
  ///
  /// In en, this message translates to:
  /// **'Escalated'**
  String get auditActionEscalate;

  /// No description provided for @auditActionLink.
  ///
  /// In en, this message translates to:
  /// **'Linked document'**
  String get auditActionLink;

  /// No description provided for @auditActionUnlink.
  ///
  /// In en, this message translates to:
  /// **'Removed link'**
  String get auditActionUnlink;

  /// No description provided for @auditActionAutoArchive.
  ///
  /// In en, this message translates to:
  /// **'Filed automatically'**
  String get auditActionAutoArchive;

  /// No description provided for @auditActionPaper.
  ///
  /// In en, this message translates to:
  /// **'Recorded the paper original'**
  String get auditActionPaper;

  /// No description provided for @auditEntityArchiveItem.
  ///
  /// In en, this message translates to:
  /// **'Archive record'**
  String get auditEntityArchiveItem;

  /// No description provided for @auditEntityAttachment.
  ///
  /// In en, this message translates to:
  /// **'Attachment'**
  String get auditEntityAttachment;

  /// No description provided for @auditEntityChatMessage.
  ///
  /// In en, this message translates to:
  /// **'Chat message'**
  String get auditEntityChatMessage;

  /// No description provided for @auditEntityDelegation.
  ///
  /// In en, this message translates to:
  /// **'Delegation'**
  String get auditEntityDelegation;

  /// No description provided for @auditEntityDocument.
  ///
  /// In en, this message translates to:
  /// **'Document'**
  String get auditEntityDocument;

  /// No description provided for @auditEntityDocumentType.
  ///
  /// In en, this message translates to:
  /// **'Document type'**
  String get auditEntityDocumentType;

  /// No description provided for @auditEntitySavedFilter.
  ///
  /// In en, this message translates to:
  /// **'Saved filter'**
  String get auditEntitySavedFilter;

  /// No description provided for @auditEntitySession.
  ///
  /// In en, this message translates to:
  /// **'Session'**
  String get auditEntitySession;

  /// No description provided for @auditEntitySite.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get auditEntitySite;

  /// No description provided for @auditEntityUser.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get auditEntityUser;

  /// No description provided for @auditEntityUserAccess.
  ///
  /// In en, this message translates to:
  /// **'Account access'**
  String get auditEntityUserAccess;

  /// No description provided for @auditEntityUserCapabilities.
  ///
  /// In en, this message translates to:
  /// **'Capabilities'**
  String get auditEntityUserCapabilities;

  /// No description provided for @auditEntityUserRoles.
  ///
  /// In en, this message translates to:
  /// **'Roles'**
  String get auditEntityUserRoles;

  /// No description provided for @auditEntityUserSites.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get auditEntityUserSites;

  /// No description provided for @navAudit.
  ///
  /// In en, this message translates to:
  /// **'Audit log'**
  String get navAudit;

  /// No description provided for @auditMore.
  ///
  /// In en, this message translates to:
  /// **'Load more'**
  String get auditMore;

  /// No description provided for @delegationTitle.
  ///
  /// In en, this message translates to:
  /// **'Delegations'**
  String get delegationTitle;

  /// No description provided for @delegationSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Cover for absent managers: a delegate approves on behalf of the manager for a period.'**
  String get delegationSubtitle;

  /// No description provided for @delegationNew.
  ///
  /// In en, this message translates to:
  /// **'New delegation'**
  String get delegationNew;

  /// No description provided for @delegationCreate.
  ///
  /// In en, this message translates to:
  /// **'Create delegation'**
  String get delegationCreate;

  /// No description provided for @delegationDelegate.
  ///
  /// In en, this message translates to:
  /// **'Delegate'**
  String get delegationDelegate;

  /// No description provided for @delegationChooseDelegate.
  ///
  /// In en, this message translates to:
  /// **'Choose a person'**
  String get delegationChooseDelegate;

  /// No description provided for @delegationStartsAt.
  ///
  /// In en, this message translates to:
  /// **'Starts at'**
  String get delegationStartsAt;

  /// No description provided for @delegationEndsAt.
  ///
  /// In en, this message translates to:
  /// **'Ends at'**
  String get delegationEndsAt;

  /// No description provided for @delegationInactive.
  ///
  /// In en, this message translates to:
  /// **'Ended'**
  String get delegationInactive;

  /// No description provided for @navDelegations.
  ///
  /// In en, this message translates to:
  /// **'Delegations'**
  String get navDelegations;

  /// No description provided for @active.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get active;

  /// No description provided for @delete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get delete;

  /// No description provided for @paperRecord.
  ///
  /// In en, this message translates to:
  /// **'Record'**
  String get paperRecord;

  /// No description provided for @allFactories.
  ///
  /// In en, this message translates to:
  /// **'All factories'**
  String get allFactories;

  /// No description provided for @delegationDelegator.
  ///
  /// In en, this message translates to:
  /// **'Delegator'**
  String get delegationDelegator;

  /// No description provided for @delegationMyself.
  ///
  /// In en, this message translates to:
  /// **'Myself ({name})'**
  String delegationMyself(String name);

  /// No description provided for @archiveAdd.
  ///
  /// In en, this message translates to:
  /// **'Add record'**
  String get archiveAdd;

  /// No description provided for @archiveAddTitle.
  ///
  /// In en, this message translates to:
  /// **'Add an archive record'**
  String get archiveAddTitle;

  /// No description provided for @archiveFieldTitle.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get archiveFieldTitle;

  /// No description provided for @archiveDocDate.
  ///
  /// In en, this message translates to:
  /// **'Document date'**
  String get archiveDocDate;

  /// No description provided for @archiveUploadMore.
  ///
  /// In en, this message translates to:
  /// **'Add files'**
  String get archiveUploadMore;

  /// No description provided for @archiveFileAdded.
  ///
  /// In en, this message translates to:
  /// **'File added'**
  String get archiveFileAdded;

  /// No description provided for @archiveLinkPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Document number to link'**
  String get archiveLinkPlaceholder;

  /// No description provided for @archiveLink.
  ///
  /// In en, this message translates to:
  /// **'Link'**
  String get archiveLink;

  /// No description provided for @archiveUnlink.
  ///
  /// In en, this message translates to:
  /// **'Remove link'**
  String get archiveUnlink;

  /// No description provided for @archiveLinked.
  ///
  /// In en, this message translates to:
  /// **'Document linked'**
  String get archiveLinked;

  /// No description provided for @archiveLinkNotFound.
  ///
  /// In en, this message translates to:
  /// **'No document with that number, or you cannot see it.'**
  String get archiveLinkNotFound;

  /// No description provided for @archiveLinkExists.
  ///
  /// In en, this message translates to:
  /// **'Already linked.'**
  String get archiveLinkExists;

  /// No description provided for @archiveRuleButton.
  ///
  /// In en, this message translates to:
  /// **'Archive rule'**
  String get archiveRuleButton;

  /// No description provided for @archiveRuleTitle.
  ///
  /// In en, this message translates to:
  /// **'Automatic archiving'**
  String get archiveRuleTitle;

  /// No description provided for @archiveRuleLabel.
  ///
  /// In en, this message translates to:
  /// **'Days after a document closes'**
  String get archiveRuleLabel;

  /// No description provided for @archiveRuleHint.
  ///
  /// In en, this message translates to:
  /// **'Approved and paid documents are filed into the archive automatically after this many days. 0 means at the next automatic check.'**
  String get archiveRuleHint;

  /// No description provided for @archiveRuleSaved.
  ///
  /// In en, this message translates to:
  /// **'Archive rule saved'**
  String get archiveRuleSaved;

  /// No description provided for @archiveDeleteConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete this archive record? Its files will no longer be available.'**
  String get archiveDeleteConfirm;

  /// No description provided for @archiveDeleted.
  ///
  /// In en, this message translates to:
  /// **'Record deleted'**
  String get archiveDeleted;

  /// No description provided for @accountPhoto.
  ///
  /// In en, this message translates to:
  /// **'Profile photo'**
  String get accountPhoto;

  /// No description provided for @accountUpload.
  ///
  /// In en, this message translates to:
  /// **'Upload photo'**
  String get accountUpload;

  /// No description provided for @accountRemovePhoto.
  ///
  /// In en, this message translates to:
  /// **'Remove photo'**
  String get accountRemovePhoto;

  /// No description provided for @accountPhotoHint.
  ///
  /// In en, this message translates to:
  /// **'PNG, JPEG or WebP, up to 2 MB. Other people see it next to your name.'**
  String get accountPhotoHint;

  /// No description provided for @accountPhotoSaved.
  ///
  /// In en, this message translates to:
  /// **'Photo updated'**
  String get accountPhotoSaved;

  /// No description provided for @accountPhotoRemoved.
  ///
  /// In en, this message translates to:
  /// **'Photo removed'**
  String get accountPhotoRemoved;

  /// No description provided for @accountPhotoTooBig.
  ///
  /// In en, this message translates to:
  /// **'The photo must be a PNG, JPEG or WebP image up to 2 MB.'**
  String get accountPhotoTooBig;

  /// No description provided for @download.
  ///
  /// In en, this message translates to:
  /// **'Download'**
  String get download;

  /// No description provided for @accessTitle.
  ///
  /// In en, this message translates to:
  /// **'Account access'**
  String get accessTitle;

  /// No description provided for @accessSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Give new accounts the document types and factories they need. Finance manager, CFO, GM and Administrator.'**
  String get accessSubtitle;

  /// No description provided for @accessCanCreate.
  ///
  /// In en, this message translates to:
  /// **'Can create'**
  String get accessCanCreate;

  /// No description provided for @accessEditFor.
  ///
  /// In en, this message translates to:
  /// **'Access for {name}'**
  String accessEditFor(String name);

  /// No description provided for @accessTypes.
  ///
  /// In en, this message translates to:
  /// **'Document types this account can create'**
  String get accessTypes;

  /// No description provided for @accessSites.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get accessSites;

  /// No description provided for @accessSaved.
  ///
  /// In en, this message translates to:
  /// **'Access saved'**
  String get accessSaved;

  /// No description provided for @accessNoUsers.
  ///
  /// In en, this message translates to:
  /// **'No accounts yet.'**
  String get accessNoUsers;

  /// No description provided for @accessDepartmentHint.
  ///
  /// In en, this message translates to:
  /// **'Needed so the first approval (the department manager) can find the document.'**
  String get accessDepartmentHint;

  /// No description provided for @accessPending.
  ///
  /// In en, this message translates to:
  /// **'No permissions'**
  String get accessPending;

  /// No description provided for @accessActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get accessActive;

  /// No description provided for @accessNone.
  ///
  /// In en, this message translates to:
  /// **'None'**
  String get accessNone;

  /// No description provided for @settingsFactoriesTitle.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get settingsFactoriesTitle;

  /// No description provided for @settingsFactoriesSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Create factories and assign people to them. CFO and Administrator.'**
  String get settingsFactoriesSubtitle;

  /// No description provided for @settingsNewFactory.
  ///
  /// In en, this message translates to:
  /// **'New factory'**
  String get settingsNewFactory;

  /// No description provided for @settingsNameEn.
  ///
  /// In en, this message translates to:
  /// **'Name (English)'**
  String get settingsNameEn;

  /// No description provided for @settingsNameAr.
  ///
  /// In en, this message translates to:
  /// **'Name (Arabic)'**
  String get settingsNameAr;

  /// No description provided for @settingsCodeHint.
  ///
  /// In en, this message translates to:
  /// **'Letters and digits, up to 8. Used in document numbers.'**
  String get settingsCodeHint;

  /// No description provided for @settingsUsersPageTitle.
  ///
  /// In en, this message translates to:
  /// **'Users'**
  String get settingsUsersPageTitle;

  /// No description provided for @settingsUsersPageSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Create people, assign roles and factories.'**
  String get settingsUsersPageSubtitle;

  /// No description provided for @settingsNewUser.
  ///
  /// In en, this message translates to:
  /// **'New user'**
  String get settingsNewUser;

  /// No description provided for @settingsCreateUser.
  ///
  /// In en, this message translates to:
  /// **'Create user'**
  String get settingsCreateUser;

  /// No description provided for @settingsEditRoles.
  ///
  /// In en, this message translates to:
  /// **'Edit roles'**
  String get settingsEditRoles;

  /// No description provided for @settingsEditRolesFor.
  ///
  /// In en, this message translates to:
  /// **'Roles for {name}'**
  String settingsEditRolesFor(String name);

  /// No description provided for @settingsPassword.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get settingsPassword;

  /// No description provided for @settingsPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'At least 8 characters'**
  String get settingsPasswordHint;

  /// No description provided for @settingsRoles.
  ///
  /// In en, this message translates to:
  /// **'Roles'**
  String get settingsRoles;

  /// No description provided for @settingsSites.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get settingsSites;

  /// No description provided for @settingsDepartment.
  ///
  /// In en, this message translates to:
  /// **'Department'**
  String get settingsDepartment;

  /// No description provided for @settingsSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get settingsSaved;

  /// No description provided for @docadminTitle.
  ///
  /// In en, this message translates to:
  /// **'Document types and approval cycles'**
  String get docadminTitle;

  /// No description provided for @docadminSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Define each document, who may create it, its fields, attachments and the approval cycle. CFO, GM and Administrator.'**
  String get docadminSubtitle;

  /// No description provided for @docadminEnabled.
  ///
  /// In en, this message translates to:
  /// **'Enabled'**
  String get docadminEnabled;

  /// No description provided for @docadminDisabled.
  ///
  /// In en, this message translates to:
  /// **'Disabled'**
  String get docadminDisabled;

  /// No description provided for @docadminSteps.
  ///
  /// In en, this message translates to:
  /// **'Approval cycle'**
  String get docadminSteps;

  /// No description provided for @docadminFields.
  ///
  /// In en, this message translates to:
  /// **'Form fields'**
  String get docadminFields;

  /// No description provided for @docadminInFlight.
  ///
  /// In en, this message translates to:
  /// **'In review'**
  String get docadminInFlight;

  /// No description provided for @navAccess.
  ///
  /// In en, this message translates to:
  /// **'Account access'**
  String get navAccess;

  /// No description provided for @navUsers.
  ///
  /// In en, this message translates to:
  /// **'Users'**
  String get navUsers;

  /// No description provided for @navFactories.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get navFactories;

  /// No description provided for @navDocTypes.
  ///
  /// In en, this message translates to:
  /// **'Document types'**
  String get navDocTypes;

  /// No description provided for @inactive.
  ///
  /// In en, this message translates to:
  /// **'Inactive'**
  String get inactive;

  /// No description provided for @address.
  ///
  /// In en, this message translates to:
  /// **'Address'**
  String get address;

  /// No description provided for @docadminNew.
  ///
  /// In en, this message translates to:
  /// **'New document type'**
  String get docadminNew;

  /// No description provided for @docadminCode.
  ///
  /// In en, this message translates to:
  /// **'Code'**
  String get docadminCode;

  /// No description provided for @docadminCodeHint.
  ///
  /// In en, this message translates to:
  /// **'2 to 6 capital letters. Used in document numbers. Cannot change later.'**
  String get docadminCodeHint;

  /// No description provided for @docadminNameEn.
  ///
  /// In en, this message translates to:
  /// **'Name (English)'**
  String get docadminNameEn;

  /// No description provided for @docadminNameAr.
  ///
  /// In en, this message translates to:
  /// **'Name (Arabic)'**
  String get docadminNameAr;

  /// No description provided for @docadminCreators.
  ///
  /// In en, this message translates to:
  /// **'Roles that can create it'**
  String get docadminCreators;

  /// No description provided for @docadminCreatorsHint.
  ///
  /// In en, this message translates to:
  /// **'Accounts can also be granted this type one by one on the access screen.'**
  String get docadminCreatorsHint;

  /// No description provided for @docadminStandardCreatorHint.
  ///
  /// In en, this message translates to:
  /// **'The standard role alone never grants creation: grant this type to each account on the access screen, or name a position role above.'**
  String get docadminStandardCreatorHint;

  /// No description provided for @docadminAmountRequired.
  ///
  /// In en, this message translates to:
  /// **'Amount is required'**
  String get docadminAmountRequired;

  /// No description provided for @docadminMinAttachments.
  ///
  /// In en, this message translates to:
  /// **'Required attachments'**
  String get docadminMinAttachments;

  /// No description provided for @docadminMinAttachmentsHint.
  ///
  /// In en, this message translates to:
  /// **'Documents cannot be submitted without at least this many files.'**
  String get docadminMinAttachmentsHint;

  /// No description provided for @docadminTerminal.
  ///
  /// In en, this message translates to:
  /// **'When the cycle ends'**
  String get docadminTerminal;

  /// No description provided for @docadminTerminalApproved.
  ///
  /// In en, this message translates to:
  /// **'Document is approved'**
  String get docadminTerminalApproved;

  /// No description provided for @docadminTerminalPurchasing.
  ///
  /// In en, this message translates to:
  /// **'Goes to purchasing'**
  String get docadminTerminalPurchasing;

  /// No description provided for @docadminStage.
  ///
  /// In en, this message translates to:
  /// **'Stage {n}'**
  String docadminStage(String n);

  /// No description provided for @docadminRole.
  ///
  /// In en, this message translates to:
  /// **'Role at this stage'**
  String get docadminRole;

  /// No description provided for @docadminAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get docadminAction;

  /// No description provided for @docadminApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get docadminApprove;

  /// No description provided for @docadminReceiveApprove.
  ///
  /// In en, this message translates to:
  /// **'Receive, then approve'**
  String get docadminReceiveApprove;

  /// No description provided for @docadminAddStage.
  ///
  /// In en, this message translates to:
  /// **'Add stage'**
  String get docadminAddStage;

  /// No description provided for @docadminAddField.
  ///
  /// In en, this message translates to:
  /// **'Add field'**
  String get docadminAddField;

  /// No description provided for @docadminFieldKey.
  ///
  /// In en, this message translates to:
  /// **'Key'**
  String get docadminFieldKey;

  /// No description provided for @docadminLabelEn.
  ///
  /// In en, this message translates to:
  /// **'Label (English)'**
  String get docadminLabelEn;

  /// No description provided for @docadminLabelAr.
  ///
  /// In en, this message translates to:
  /// **'Label (Arabic)'**
  String get docadminLabelAr;

  /// No description provided for @docadminFieldType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get docadminFieldType;

  /// No description provided for @docadminRequired.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get docadminRequired;

  /// No description provided for @docadminOptions.
  ///
  /// In en, this message translates to:
  /// **'Options, comma separated'**
  String get docadminOptions;

  /// No description provided for @docadminTypeText.
  ///
  /// In en, this message translates to:
  /// **'Short text'**
  String get docadminTypeText;

  /// No description provided for @docadminTypeLongtext.
  ///
  /// In en, this message translates to:
  /// **'Long text'**
  String get docadminTypeLongtext;

  /// No description provided for @docadminTypeNumber.
  ///
  /// In en, this message translates to:
  /// **'Number'**
  String get docadminTypeNumber;

  /// No description provided for @docadminTypeDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get docadminTypeDate;

  /// No description provided for @docadminTypeSelect.
  ///
  /// In en, this message translates to:
  /// **'Choice'**
  String get docadminTypeSelect;

  /// No description provided for @docadminUp.
  ///
  /// In en, this message translates to:
  /// **'Move up'**
  String get docadminUp;

  /// No description provided for @docadminDown.
  ///
  /// In en, this message translates to:
  /// **'Move down'**
  String get docadminDown;

  /// No description provided for @docadminRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get docadminRemove;

  /// No description provided for @docadminSave.
  ///
  /// In en, this message translates to:
  /// **'Save changes'**
  String get docadminSave;

  /// No description provided for @docadminCreate.
  ///
  /// In en, this message translates to:
  /// **'Create document type'**
  String get docadminCreate;

  /// No description provided for @docadminBack.
  ///
  /// In en, this message translates to:
  /// **'Back to document types'**
  String get docadminBack;

  /// No description provided for @docadminSaved.
  ///
  /// In en, this message translates to:
  /// **'Document type saved'**
  String get docadminSaved;

  /// No description provided for @docadminCreated.
  ///
  /// In en, this message translates to:
  /// **'Document type created'**
  String get docadminCreated;

  /// No description provided for @docadminNewCycleNote.
  ///
  /// In en, this message translates to:
  /// **'Changing the approval cycle applies to new documents. {count} documents already in review keep the cycle they started with.'**
  String docadminNewCycleNote(String count);

  /// No description provided for @docadminNoFields.
  ///
  /// In en, this message translates to:
  /// **'No extra fields. Every document still has a summary and amount.'**
  String get docadminNoFields;

  /// No description provided for @docadminAt.
  ///
  /// In en, this message translates to:
  /// **'at least {count}'**
  String docadminAt(String count);

  /// No description provided for @docadminAttachmentsNeeded.
  ///
  /// In en, this message translates to:
  /// **'Attach at least {count} file(s) before you submit.'**
  String docadminAttachmentsNeeded(String count);

  /// No description provided for @docadminNeedsAttachments.
  ///
  /// In en, this message translates to:
  /// **'This type needs {count} attachment(s). Save the draft, attach the files on the document page, then submit.'**
  String docadminNeedsAttachments(String count);

  /// No description provided for @docadminEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get docadminEdit;

  /// No description provided for @docadminStepsCountZero.
  ///
  /// In en, this message translates to:
  /// **'{count} stages'**
  String docadminStepsCountZero(String count);

  /// No description provided for @docadminStepsCountOne.
  ///
  /// In en, this message translates to:
  /// **'{count} stage'**
  String docadminStepsCountOne(String count);

  /// No description provided for @docadminStepsCountTwo.
  ///
  /// In en, this message translates to:
  /// **'{count} stages'**
  String docadminStepsCountTwo(String count);

  /// No description provided for @docadminStepsCountFew.
  ///
  /// In en, this message translates to:
  /// **'{count} stages'**
  String docadminStepsCountFew(String count);

  /// No description provided for @docadminStepsCountMany.
  ///
  /// In en, this message translates to:
  /// **'{count} stages'**
  String docadminStepsCountMany(String count);

  /// No description provided for @docadminStepsCountOther.
  ///
  /// In en, this message translates to:
  /// **'{count} stages'**
  String docadminStepsCountOther(String count);

  /// No description provided for @capabilitiesButton.
  ///
  /// In en, this message translates to:
  /// **'Capabilities'**
  String get capabilitiesButton;

  /// No description provided for @capabilitiesTitle.
  ///
  /// In en, this message translates to:
  /// **'Capabilities for {name}'**
  String capabilitiesTitle(String name);

  /// No description provided for @capabilitiesNote.
  ///
  /// In en, this message translates to:
  /// **'Override what this person\'s position roles allow. Default follows the roles. Only capabilities the server enforces are listed.'**
  String get capabilitiesNote;

  /// No description provided for @capabilitiesScope.
  ///
  /// In en, this message translates to:
  /// **'Apply to'**
  String get capabilitiesScope;

  /// No description provided for @capabilitiesDefault.
  ///
  /// In en, this message translates to:
  /// **'Default ({state})'**
  String capabilitiesDefault(String state);

  /// No description provided for @capabilitiesHas.
  ///
  /// In en, this message translates to:
  /// **'allowed'**
  String get capabilitiesHas;

  /// No description provided for @capabilitiesHasNot.
  ///
  /// In en, this message translates to:
  /// **'not allowed'**
  String get capabilitiesHasNot;

  /// No description provided for @capabilitiesAllow.
  ///
  /// In en, this message translates to:
  /// **'Always allow'**
  String get capabilitiesAllow;

  /// No description provided for @capabilitiesDeny.
  ///
  /// In en, this message translates to:
  /// **'Always deny'**
  String get capabilitiesDeny;

  /// No description provided for @capabilitiesAreaDocuments.
  ///
  /// In en, this message translates to:
  /// **'Document work'**
  String get capabilitiesAreaDocuments;

  /// No description provided for @capabilitiesAreaFiles.
  ///
  /// In en, this message translates to:
  /// **'Files'**
  String get capabilitiesAreaFiles;

  /// No description provided for @capabilitiesAreaVisibility.
  ///
  /// In en, this message translates to:
  /// **'Visibility'**
  String get capabilitiesAreaVisibility;

  /// No description provided for @capabilitiesAreaReports.
  ///
  /// In en, this message translates to:
  /// **'Reports'**
  String get capabilitiesAreaReports;

  /// No description provided for @capabilitiesAreaCommunication.
  ///
  /// In en, this message translates to:
  /// **'Communication'**
  String get capabilitiesAreaCommunication;

  /// No description provided for @capabilitiesAreaAdmin.
  ///
  /// In en, this message translates to:
  /// **'Administration'**
  String get capabilitiesAreaAdmin;

  /// No description provided for @capabilitiesAreaArchive.
  ///
  /// In en, this message translates to:
  /// **'Archive'**
  String get capabilitiesAreaArchive;

  /// No description provided for @capabilitiesAreaTracking.
  ///
  /// In en, this message translates to:
  /// **'Paper tracking'**
  String get capabilitiesAreaTracking;

  /// No description provided for @capabilitiesAreaApprovals.
  ///
  /// In en, this message translates to:
  /// **'Approvals'**
  String get capabilitiesAreaApprovals;

  /// No description provided for @capabilitiesAreaUsers.
  ///
  /// In en, this message translates to:
  /// **'Accounts'**
  String get capabilitiesAreaUsers;

  /// No description provided for @capabilitiesAreaSecurity.
  ///
  /// In en, this message translates to:
  /// **'Security'**
  String get capabilitiesAreaSecurity;

  /// No description provided for @capabilitiesAreaDelegations.
  ///
  /// In en, this message translates to:
  /// **'Delegations'**
  String get capabilitiesAreaDelegations;

  /// No description provided for @capabilitiesNameDocumentsPay.
  ///
  /// In en, this message translates to:
  /// **'Record payment'**
  String get capabilitiesNameDocumentsPay;

  /// No description provided for @capabilitiesNameDocumentsPurchase.
  ///
  /// In en, this message translates to:
  /// **'Close purchase requisitions'**
  String get capabilitiesNameDocumentsPurchase;

  /// No description provided for @capabilitiesNameDocumentsCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel documents in review'**
  String get capabilitiesNameDocumentsCancel;

  /// No description provided for @capabilitiesNameDocumentsExportPdf.
  ///
  /// In en, this message translates to:
  /// **'Download document PDF'**
  String get capabilitiesNameDocumentsExportPdf;

  /// No description provided for @capabilitiesNameFilesUpload.
  ///
  /// In en, this message translates to:
  /// **'Attach files'**
  String get capabilitiesNameFilesUpload;

  /// No description provided for @capabilitiesNameFilesDownload.
  ///
  /// In en, this message translates to:
  /// **'Open and download files'**
  String get capabilitiesNameFilesDownload;

  /// No description provided for @capabilitiesNameReportsDashboards.
  ///
  /// In en, this message translates to:
  /// **'Open dashboards'**
  String get capabilitiesNameReportsDashboards;

  /// No description provided for @capabilitiesNameReportsExport.
  ///
  /// In en, this message translates to:
  /// **'Export data (CSV)'**
  String get capabilitiesNameReportsExport;

  /// No description provided for @capabilitiesNameVisibilityOtherFactories.
  ///
  /// In en, this message translates to:
  /// **'See other factories'**
  String get capabilitiesNameVisibilityOtherFactories;

  /// No description provided for @capabilitiesNameCommunicationModerate.
  ///
  /// In en, this message translates to:
  /// **'Hide chat messages'**
  String get capabilitiesNameCommunicationModerate;

  /// No description provided for @capabilitiesNameCommunicationChat.
  ///
  /// In en, this message translates to:
  /// **'Write in document chats'**
  String get capabilitiesNameCommunicationChat;

  /// No description provided for @capabilitiesNameCommunicationDm.
  ///
  /// In en, this message translates to:
  /// **'Send direct messages'**
  String get capabilitiesNameCommunicationDm;

  /// No description provided for @capabilitiesNameCommunicationDmAnyone.
  ///
  /// In en, this message translates to:
  /// **'Message anyone in scope, not only managers'**
  String get capabilitiesNameCommunicationDmAnyone;

  /// No description provided for @capabilitiesNameCommunicationDmCrossSite.
  ///
  /// In en, this message translates to:
  /// **'Message people in other factories'**
  String get capabilitiesNameCommunicationDmCrossSite;

  /// No description provided for @capabilitiesNameAdminAccess.
  ///
  /// In en, this message translates to:
  /// **'Grant document types and factories'**
  String get capabilitiesNameAdminAccess;

  /// No description provided for @capabilitiesNameAdminUserRoles.
  ///
  /// In en, this message translates to:
  /// **'Manage accounts and roles'**
  String get capabilitiesNameAdminUserRoles;

  /// No description provided for @capabilitiesNameAdminFactories.
  ///
  /// In en, this message translates to:
  /// **'Manage factories'**
  String get capabilitiesNameAdminFactories;

  /// No description provided for @capabilitiesNameAdminDocumentTypes.
  ///
  /// In en, this message translates to:
  /// **'Manage document types'**
  String get capabilitiesNameAdminDocumentTypes;

  /// No description provided for @capabilitiesNameAdminDelegations.
  ///
  /// In en, this message translates to:
  /// **'Set up delegations for others'**
  String get capabilitiesNameAdminDelegations;

  /// No description provided for @capabilitiesNameAdminAudit.
  ///
  /// In en, this message translates to:
  /// **'Read the audit log'**
  String get capabilitiesNameAdminAudit;

  /// No description provided for @capabilitiesNameArchiveView.
  ///
  /// In en, this message translates to:
  /// **'Open the archive'**
  String get capabilitiesNameArchiveView;

  /// No description provided for @capabilitiesNameArchiveUpload.
  ///
  /// In en, this message translates to:
  /// **'Upload to the archive'**
  String get capabilitiesNameArchiveUpload;

  /// No description provided for @capabilitiesNameArchiveDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete archive records'**
  String get capabilitiesNameArchiveDelete;

  /// No description provided for @capabilitiesNameArchiveManage.
  ///
  /// In en, this message translates to:
  /// **'Set the archive rule and archive documents now'**
  String get capabilitiesNameArchiveManage;

  /// No description provided for @capabilitiesNameTrackingView.
  ///
  /// In en, this message translates to:
  /// **'See where documents are and who holds them'**
  String get capabilitiesNameTrackingView;

  /// No description provided for @capabilitiesNameArchiveCrossSearch.
  ///
  /// In en, this message translates to:
  /// **'Find archive records by linked document number or supplier'**
  String get capabilitiesNameArchiveCrossSearch;

  /// No description provided for @capabilitiesNameTrackingPaper.
  ///
  /// In en, this message translates to:
  /// **'Record who holds the paper original and where it is'**
  String get capabilitiesNameTrackingPaper;

  /// No description provided for @archiveBulk.
  ///
  /// In en, this message translates to:
  /// **'Create one record per file'**
  String get archiveBulk;

  /// No description provided for @archiveBulkHint.
  ///
  /// In en, this message translates to:
  /// **'Each file becomes its own record, titled with the file name.'**
  String get archiveBulkHint;

  /// No description provided for @archiveImportDone.
  ///
  /// In en, this message translates to:
  /// **'{count} records imported'**
  String archiveImportDone(String count);

  /// No description provided for @archiveImportSummary.
  ///
  /// In en, this message translates to:
  /// **'Imported {created}, duplicates skipped {duplicates}, failed {failed}'**
  String archiveImportSummary(String created, String duplicates, String failed);

  /// No description provided for @archiveImportDuplicate.
  ///
  /// In en, this message translates to:
  /// **'Already archived'**
  String get archiveImportDuplicate;

  /// No description provided for @save.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get save;

  /// No description provided for @reqTitle.
  ///
  /// In en, this message translates to:
  /// **'Access requests'**
  String get reqTitle;

  /// No description provided for @reqSubtitle.
  ///
  /// In en, this message translates to:
  /// **'People asking for roles, factories, document types or capabilities.'**
  String get reqSubtitle;

  /// No description provided for @reqRequest.
  ///
  /// In en, this message translates to:
  /// **'Request access'**
  String get reqRequest;

  /// No description provided for @reqRequestTitle.
  ///
  /// In en, this message translates to:
  /// **'Ask for access'**
  String get reqRequestTitle;

  /// No description provided for @reqReason.
  ///
  /// In en, this message translates to:
  /// **'Why do you need it?'**
  String get reqReason;

  /// No description provided for @reqReasonHint.
  ///
  /// In en, this message translates to:
  /// **'A short note for whoever answers.'**
  String get reqReasonHint;

  /// No description provided for @reqRoles.
  ///
  /// In en, this message translates to:
  /// **'Approval roles'**
  String get reqRoles;

  /// No description provided for @reqTypes.
  ///
  /// In en, this message translates to:
  /// **'Document types'**
  String get reqTypes;

  /// No description provided for @reqSites.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get reqSites;

  /// No description provided for @reqCaps.
  ///
  /// In en, this message translates to:
  /// **'Capabilities'**
  String get reqCaps;

  /// No description provided for @reqSend.
  ///
  /// In en, this message translates to:
  /// **'Send request'**
  String get reqSend;

  /// No description provided for @reqSent.
  ///
  /// In en, this message translates to:
  /// **'Request sent'**
  String get reqSent;

  /// No description provided for @reqPending.
  ///
  /// In en, this message translates to:
  /// **'Waiting for an answer'**
  String get reqPending;

  /// No description provided for @reqCancel.
  ///
  /// In en, this message translates to:
  /// **'Withdraw request'**
  String get reqCancel;

  /// No description provided for @reqCancelled.
  ///
  /// In en, this message translates to:
  /// **'Request withdrawn'**
  String get reqCancelled;

  /// No description provided for @reqApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve as asked'**
  String get reqApprove;

  /// No description provided for @reqEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit and approve'**
  String get reqEdit;

  /// No description provided for @reqReject.
  ///
  /// In en, this message translates to:
  /// **'Reject'**
  String get reqReject;

  /// No description provided for @reqRejectTitle.
  ///
  /// In en, this message translates to:
  /// **'Reject the request'**
  String get reqRejectTitle;

  /// No description provided for @reqNote.
  ///
  /// In en, this message translates to:
  /// **'Note to the requester (optional)'**
  String get reqNote;

  /// No description provided for @reqApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get reqApproved;

  /// No description provided for @reqRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get reqRejected;

  /// No description provided for @reqWithdrawn.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn'**
  String get reqWithdrawn;

  /// No description provided for @reqEmpty.
  ///
  /// In en, this message translates to:
  /// **'No requests yet.'**
  String get reqEmpty;

  /// No description provided for @reqHistory.
  ///
  /// In en, this message translates to:
  /// **'Earlier requests'**
  String get reqHistory;

  /// No description provided for @reqAskedFor.
  ///
  /// In en, this message translates to:
  /// **'Asked for'**
  String get reqAskedFor;

  /// No description provided for @reqCurrent.
  ///
  /// In en, this message translates to:
  /// **'Has today'**
  String get reqCurrent;

  /// No description provided for @reqNeedsTop.
  ///
  /// In en, this message translates to:
  /// **'This request includes roles or capabilities. Only the CFO, the GM or the Administrator can grant those.'**
  String get reqNeedsTop;

  /// No description provided for @reqDecidedBy.
  ///
  /// In en, this message translates to:
  /// **'Answered by {name}'**
  String reqDecidedBy(String name);

  /// No description provided for @reqNothingChosen.
  ///
  /// In en, this message translates to:
  /// **'Choose at least one role, factory, document type or capability'**
  String get reqNothingChosen;

  /// No description provided for @reqYourPending.
  ///
  /// In en, this message translates to:
  /// **'Your request is waiting for an answer'**
  String get reqYourPending;

  /// No description provided for @navAccessRequests.
  ///
  /// In en, this message translates to:
  /// **'Access requests'**
  String get navAccessRequests;

  /// No description provided for @evAccessRequestSubmitted.
  ///
  /// In en, this message translates to:
  /// **'{sender} asked for access'**
  String evAccessRequestSubmitted(String sender);

  /// No description provided for @evAccessRequestApproved.
  ///
  /// In en, this message translates to:
  /// **'Your access request was approved. {note}'**
  String evAccessRequestApproved(String note);

  /// No description provided for @evAccessRequestRejected.
  ///
  /// In en, this message translates to:
  /// **'Your access request was rejected. {note}'**
  String evAccessRequestRejected(String note);

  /// No description provided for @capabilitiesNameDocumentsCreate.
  ///
  /// In en, this message translates to:
  /// **'Create documents'**
  String get capabilitiesNameDocumentsCreate;

  /// No description provided for @capabilitiesNameDocumentsApprove.
  ///
  /// In en, this message translates to:
  /// **'Act on approval steps'**
  String get capabilitiesNameDocumentsApprove;

  /// No description provided for @capabilitiesNameVisibilityPipeline.
  ///
  /// In en, this message translates to:
  /// **'See the approval pipeline'**
  String get capabilitiesNameVisibilityPipeline;

  /// No description provided for @capabilitiesNameDepartmentsViewOwn.
  ///
  /// In en, this message translates to:
  /// **'See my own department\'s documents'**
  String get capabilitiesNameDepartmentsViewOwn;

  /// No description provided for @capabilitiesNameDepartmentsViewSpecific.
  ///
  /// In en, this message translates to:
  /// **'See chosen other departments'**
  String get capabilitiesNameDepartmentsViewSpecific;

  /// No description provided for @capabilitiesNameDepartmentsViewAll.
  ///
  /// In en, this message translates to:
  /// **'See all departments in my factories'**
  String get capabilitiesNameDepartmentsViewAll;

  /// No description provided for @capabilitiesNameReportsViewSummary.
  ///
  /// In en, this message translates to:
  /// **'Open the summary report'**
  String get capabilitiesNameReportsViewSummary;

  /// No description provided for @capabilitiesNameReportsDownloadSummary.
  ///
  /// In en, this message translates to:
  /// **'Download the summary report'**
  String get capabilitiesNameReportsDownloadSummary;

  /// No description provided for @capabilitiesNameDocumentsViewCreator.
  ///
  /// In en, this message translates to:
  /// **'See who created a document'**
  String get capabilitiesNameDocumentsViewCreator;

  /// No description provided for @capabilitiesNameDocumentsViewHandlers.
  ///
  /// In en, this message translates to:
  /// **'See who handled each step'**
  String get capabilitiesNameDocumentsViewHandlers;

  /// No description provided for @capabilitiesNameDocumentsEditAfterSubmit.
  ///
  /// In en, this message translates to:
  /// **'Edit a document while in review'**
  String get capabilitiesNameDocumentsEditAfterSubmit;

  /// No description provided for @capabilitiesNameDocumentsDeleteDraft.
  ///
  /// In en, this message translates to:
  /// **'Delete my draft documents'**
  String get capabilitiesNameDocumentsDeleteDraft;

  /// No description provided for @capabilitiesNameDocumentsCreateOnBehalf.
  ///
  /// In en, this message translates to:
  /// **'Create a document on someone\'s behalf'**
  String get capabilitiesNameDocumentsCreateOnBehalf;

  /// No description provided for @capabilitiesNameDocumentsForward.
  ///
  /// In en, this message translates to:
  /// **'Share a document with a colleague'**
  String get capabilitiesNameDocumentsForward;

  /// No description provided for @capabilitiesNameFilesDownloadBulk.
  ///
  /// In en, this message translates to:
  /// **'Download all files of a document at once'**
  String get capabilitiesNameFilesDownloadBulk;

  /// No description provided for @capabilitiesNameApprovalsReassign.
  ///
  /// In en, this message translates to:
  /// **'Hand a step to a colleague'**
  String get capabilitiesNameApprovalsReassign;

  /// No description provided for @capabilitiesNameApprovalsBulkApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve several documents at once'**
  String get capabilitiesNameApprovalsBulkApprove;

  /// No description provided for @capabilitiesNameArchiveDownload.
  ///
  /// In en, this message translates to:
  /// **'Download archive files'**
  String get capabilitiesNameArchiveDownload;

  /// No description provided for @capabilitiesNameTrackingTransfer.
  ///
  /// In en, this message translates to:
  /// **'Hand over the paper original'**
  String get capabilitiesNameTrackingTransfer;

  /// No description provided for @capabilitiesNameTrackingCrossSite.
  ///
  /// In en, this message translates to:
  /// **'Track paper in other factories'**
  String get capabilitiesNameTrackingCrossSite;

  /// No description provided for @capabilitiesNameTrackingReminders.
  ///
  /// In en, this message translates to:
  /// **'Send reminders to document holders'**
  String get capabilitiesNameTrackingReminders;

  /// No description provided for @capabilitiesNameUsersViewDirectory.
  ///
  /// In en, this message translates to:
  /// **'See the staff directory'**
  String get capabilitiesNameUsersViewDirectory;

  /// No description provided for @capabilitiesNameSitesViewDirectory.
  ///
  /// In en, this message translates to:
  /// **'See the factory list'**
  String get capabilitiesNameSitesViewDirectory;

  /// No description provided for @capabilitiesNameUsersSuspend.
  ///
  /// In en, this message translates to:
  /// **'Suspend or reactivate accounts'**
  String get capabilitiesNameUsersSuspend;

  /// No description provided for @capabilitiesNameUsersResetPassword.
  ///
  /// In en, this message translates to:
  /// **'Reset someone\'s password'**
  String get capabilitiesNameUsersResetPassword;

  /// No description provided for @capabilitiesNameSecuritySessions.
  ///
  /// In en, this message translates to:
  /// **'End someone\'s sessions'**
  String get capabilitiesNameSecuritySessions;

  /// No description provided for @capabilitiesNameSecurityResetTwoFactor.
  ///
  /// In en, this message translates to:
  /// **'Reset someone\'s two-step verification'**
  String get capabilitiesNameSecurityResetTwoFactor;

  /// No description provided for @capabilitiesNameSecurityOwnAudit.
  ///
  /// In en, this message translates to:
  /// **'Read my own audit trail'**
  String get capabilitiesNameSecurityOwnAudit;

  /// No description provided for @capabilitiesNameSecurityBreakGlass.
  ///
  /// In en, this message translates to:
  /// **'Emergency access to one document (reason required, logged)'**
  String get capabilitiesNameSecurityBreakGlass;

  /// No description provided for @capabilitiesNameCommunicationAnnounce.
  ///
  /// In en, this message translates to:
  /// **'Send announcements'**
  String get capabilitiesNameCommunicationAnnounce;

  /// No description provided for @capabilitiesNameDelegationsSelfRequest.
  ///
  /// In en, this message translates to:
  /// **'Ask for a delegation'**
  String get capabilitiesNameDelegationsSelfRequest;

  /// No description provided for @gChoose.
  ///
  /// In en, this message translates to:
  /// **'Choose a person'**
  String get gChoose;

  /// No description provided for @gPerson.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get gPerson;

  /// No description provided for @gSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get gSend;

  /// No description provided for @gNote.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get gNote;

  /// No description provided for @gDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get gDone;

  /// No description provided for @gForward.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get gForward;

  /// No description provided for @gForwardTitle.
  ///
  /// In en, this message translates to:
  /// **'Share this document'**
  String get gForwardTitle;

  /// No description provided for @gForwardBody.
  ///
  /// In en, this message translates to:
  /// **'The person can open and read this document. They get a notice. Nothing else changes.'**
  String get gForwardBody;

  /// No description provided for @gForwarded.
  ///
  /// In en, this message translates to:
  /// **'Shared'**
  String get gForwarded;

  /// No description provided for @gReassign.
  ///
  /// In en, this message translates to:
  /// **'Hand to colleague'**
  String get gReassign;

  /// No description provided for @gReassignTitle.
  ///
  /// In en, this message translates to:
  /// **'Hand this step to a colleague'**
  String get gReassignTitle;

  /// No description provided for @gReassignBody.
  ///
  /// In en, this message translates to:
  /// **'Choose someone who can act on this step. They get a notice and the move is recorded.'**
  String get gReassignBody;

  /// No description provided for @gReassigned.
  ///
  /// In en, this message translates to:
  /// **'Handed over'**
  String get gReassigned;

  /// No description provided for @gDeleteDraft.
  ///
  /// In en, this message translates to:
  /// **'Delete draft'**
  String get gDeleteDraft;

  /// No description provided for @gDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete this draft?'**
  String get gDeleteTitle;

  /// No description provided for @gDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'The draft is removed for good.'**
  String get gDeleteBody;

  /// No description provided for @gDeleted.
  ///
  /// In en, this message translates to:
  /// **'Draft deleted'**
  String get gDeleted;

  /// No description provided for @gOnBehalf.
  ///
  /// In en, this message translates to:
  /// **'Create on behalf of (optional)'**
  String get gOnBehalf;

  /// No description provided for @gGlassTitle.
  ///
  /// In en, this message translates to:
  /// **'Emergency access'**
  String get gGlassTitle;

  /// No description provided for @gGlassBody.
  ///
  /// In en, this message translates to:
  /// **'Open this document outside your normal scope. The reason is required, it is logged, and the CFO and GM are told at once.'**
  String get gGlassBody;

  /// No description provided for @gReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get gReason;

  /// No description provided for @gReasonHint.
  ///
  /// In en, this message translates to:
  /// **'At least 10 characters'**
  String get gReasonHint;

  /// No description provided for @gGlassOpen.
  ///
  /// In en, this message translates to:
  /// **'Open with emergency access'**
  String get gGlassOpen;

  /// No description provided for @gGlassOpened.
  ///
  /// In en, this message translates to:
  /// **'Emergency access logged'**
  String get gGlassOpened;

  /// No description provided for @gTransfer.
  ///
  /// In en, this message translates to:
  /// **'Hand over paper'**
  String get gTransfer;

  /// No description provided for @gTransferTitle.
  ///
  /// In en, this message translates to:
  /// **'Hand over the paper original'**
  String get gTransferTitle;

  /// No description provided for @gTransferBody.
  ///
  /// In en, this message translates to:
  /// **'The person becomes the recorded holder and gets a notice.'**
  String get gTransferBody;

  /// No description provided for @gTransferred.
  ///
  /// In en, this message translates to:
  /// **'Paper handed over'**
  String get gTransferred;

  /// No description provided for @gRemind.
  ///
  /// In en, this message translates to:
  /// **'Remind holders'**
  String get gRemind;

  /// No description provided for @gReminded.
  ///
  /// In en, this message translates to:
  /// **'Reminder sent to {count} people'**
  String gReminded(String count);

  /// No description provided for @gAnnounce.
  ///
  /// In en, this message translates to:
  /// **'Announce'**
  String get gAnnounce;

  /// No description provided for @gAnnounceTitle.
  ///
  /// In en, this message translates to:
  /// **'Send an announcement'**
  String get gAnnounceTitle;

  /// No description provided for @gAudience.
  ///
  /// In en, this message translates to:
  /// **'Audience'**
  String get gAudience;

  /// No description provided for @gAllCompany.
  ///
  /// In en, this message translates to:
  /// **'Whole company'**
  String get gAllCompany;

  /// No description provided for @gAnnounceSubject.
  ///
  /// In en, this message translates to:
  /// **'Subject'**
  String get gAnnounceSubject;

  /// No description provided for @gAnnounced.
  ///
  /// In en, this message translates to:
  /// **'Sent to {count} people'**
  String gAnnounced(String count);

  /// No description provided for @gRequestDelegation.
  ///
  /// In en, this message translates to:
  /// **'Ask for a delegation'**
  String get gRequestDelegation;

  /// No description provided for @gRequestDelegationBody.
  ///
  /// In en, this message translates to:
  /// **'The people who can set up delegations are told. Nothing is created until one of them does it.'**
  String get gRequestDelegationBody;

  /// No description provided for @gRequested.
  ///
  /// In en, this message translates to:
  /// **'Request sent'**
  String get gRequested;

  /// No description provided for @gSuspend.
  ///
  /// In en, this message translates to:
  /// **'Suspend'**
  String get gSuspend;

  /// No description provided for @gReactivate.
  ///
  /// In en, this message translates to:
  /// **'Reactivate'**
  String get gReactivate;

  /// No description provided for @gResetPassword.
  ///
  /// In en, this message translates to:
  /// **'Reset password'**
  String get gResetPassword;

  /// No description provided for @gEndSessions.
  ///
  /// In en, this message translates to:
  /// **'End sessions'**
  String get gEndSessions;

  /// No description provided for @gSuspended.
  ///
  /// In en, this message translates to:
  /// **'Suspended'**
  String get gSuspended;

  /// No description provided for @gActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get gActive;

  /// No description provided for @gConfirmSuspend.
  ///
  /// In en, this message translates to:
  /// **'Suspend {name}?'**
  String gConfirmSuspend(String name);

  /// No description provided for @gConfirmReactivate.
  ///
  /// In en, this message translates to:
  /// **'Reactivate {name}?'**
  String gConfirmReactivate(String name);

  /// No description provided for @gConfirmReset.
  ///
  /// In en, this message translates to:
  /// **'Reset password for {name}?'**
  String gConfirmReset(String name);

  /// No description provided for @gConfirmSessions.
  ///
  /// In en, this message translates to:
  /// **'End all sessions for {name}?'**
  String gConfirmSessions(String name);

  /// No description provided for @gConfirmBodySuspend.
  ///
  /// In en, this message translates to:
  /// **'They cannot sign in until you reactivate the account. Their sessions end now.'**
  String get gConfirmBodySuspend;

  /// No description provided for @gConfirmBodyReactivate.
  ///
  /// In en, this message translates to:
  /// **'They can sign in again.'**
  String get gConfirmBodyReactivate;

  /// No description provided for @gConfirmBodyReset.
  ///
  /// In en, this message translates to:
  /// **'A temporary password is shown once. Their sessions end now.'**
  String get gConfirmBodyReset;

  /// No description provided for @gConfirmBodySessions.
  ///
  /// In en, this message translates to:
  /// **'They are signed out everywhere and must sign in again.'**
  String get gConfirmBodySessions;

  /// No description provided for @gDownloadAll.
  ///
  /// In en, this message translates to:
  /// **'Download all (zip)'**
  String get gDownloadAll;

  /// No description provided for @gActivityTitle.
  ///
  /// In en, this message translates to:
  /// **'My activity'**
  String get gActivityTitle;

  /// No description provided for @gActivitySubtitle.
  ///
  /// In en, this message translates to:
  /// **'What you did in the system. Only your own actions.'**
  String get gActivitySubtitle;

  /// No description provided for @gTempPasswordTitle.
  ///
  /// In en, this message translates to:
  /// **'Temporary password'**
  String get gTempPasswordTitle;

  /// No description provided for @gTempPasswordNote.
  ///
  /// In en, this message translates to:
  /// **'Give this to the person now. It is shown only once.'**
  String get gTempPasswordNote;

  /// No description provided for @gNavActivity.
  ///
  /// In en, this message translates to:
  /// **'My activity'**
  String get gNavActivity;

  /// No description provided for @gBulkApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve selected'**
  String get gBulkApprove;

  /// No description provided for @gCapDept.
  ///
  /// In en, this message translates to:
  /// **'Department'**
  String get gCapDept;

  /// No description provided for @gCapDuration.
  ///
  /// In en, this message translates to:
  /// **'Duration'**
  String get gCapDuration;

  /// No description provided for @gDurNone.
  ///
  /// In en, this message translates to:
  /// **'No end date'**
  String get gDurNone;

  /// No description provided for @gDurDay.
  ///
  /// In en, this message translates to:
  /// **'1 day'**
  String get gDurDay;

  /// No description provided for @gDurWeek.
  ///
  /// In en, this message translates to:
  /// **'1 week'**
  String get gDurWeek;

  /// No description provided for @gDurMonth.
  ///
  /// In en, this message translates to:
  /// **'30 days'**
  String get gDurMonth;

  /// No description provided for @gAllDepts.
  ///
  /// In en, this message translates to:
  /// **'All departments'**
  String get gAllDepts;

  /// No description provided for @gNavUsersAdmin.
  ///
  /// In en, this message translates to:
  /// **'Accounts'**
  String get gNavUsersAdmin;

  /// No description provided for @gDeptPick.
  ///
  /// In en, this message translates to:
  /// **'Department (optional)'**
  String get gDeptPick;

  /// No description provided for @evDraftCreatedForYou.
  ///
  /// In en, this message translates to:
  /// **'A {type} draft was created for you'**
  String evDraftCreatedForYou(String type);

  /// No description provided for @evDocumentForwarded.
  ///
  /// In en, this message translates to:
  /// **'A {type} was shared with you'**
  String evDocumentForwarded(String type);

  /// No description provided for @evDocumentReassigned.
  ///
  /// In en, this message translates to:
  /// **'A {type} step was handed to you'**
  String evDocumentReassigned(String type);

  /// No description provided for @evBreakGlass.
  ///
  /// In en, this message translates to:
  /// **'Emergency access to a document: {reason}'**
  String evBreakGlass(String reason);

  /// No description provided for @evAnnouncement.
  ///
  /// In en, this message translates to:
  /// **'{title}'**
  String evAnnouncement(String title);

  /// No description provided for @evDelegationRequested.
  ///
  /// In en, this message translates to:
  /// **'{from} asked for a delegation: {note}'**
  String evDelegationRequested(String from, String note);

  /// No description provided for @evPaperTransferred.
  ///
  /// In en, this message translates to:
  /// **'You now hold a paper original'**
  String get evPaperTransferred;

  /// No description provided for @capabilitiesExpiry.
  ///
  /// In en, this message translates to:
  /// **'Grant lasts'**
  String get capabilitiesExpiry;

  /// No description provided for @capabilitiesDepartments.
  ///
  /// In en, this message translates to:
  /// **'Departments this person can see'**
  String get capabilitiesDepartments;

  /// No description provided for @capabilitiesReadOnly.
  ///
  /// In en, this message translates to:
  /// **'Read-only mode'**
  String get capabilitiesReadOnly;

  /// No description provided for @capabilitiesReadOnlyHint.
  ///
  /// In en, this message translates to:
  /// **'Turns every write action off for this account. Reading stays as it is.'**
  String get capabilitiesReadOnlyHint;

  /// No description provided for @capabilitiesReadOnlyOn.
  ///
  /// In en, this message translates to:
  /// **'Make read-only'**
  String get capabilitiesReadOnlyOn;

  /// No description provided for @capabilitiesReadOnlyOff.
  ///
  /// In en, this message translates to:
  /// **'Allow writing again'**
  String get capabilitiesReadOnlyOff;

  /// No description provided for @accessEdit.
  ///
  /// In en, this message translates to:
  /// **'Set access'**
  String get accessEdit;

  /// No description provided for @accessId.
  ///
  /// In en, this message translates to:
  /// **'ID'**
  String get accessId;

  /// No description provided for @accessJoined.
  ///
  /// In en, this message translates to:
  /// **'Registered'**
  String get accessJoined;

  /// No description provided for @accessRoles.
  ///
  /// In en, this message translates to:
  /// **'Approval roles (CFO, GM and Administrator)'**
  String get accessRoles;

  /// No description provided for @accessRolesLocked.
  ///
  /// In en, this message translates to:
  /// **'This account holds approval roles. Only the Administrator can change it.'**
  String get accessRolesLocked;

  /// No description provided for @accessStatus.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get accessStatus;

  /// No description provided for @accessUser.
  ///
  /// In en, this message translates to:
  /// **'User'**
  String get accessUser;

  /// No description provided for @accountLanguage.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get accountLanguage;

  /// No description provided for @accountMobile.
  ///
  /// In en, this message translates to:
  /// **'Mobile app'**
  String get accountMobile;

  /// No description provided for @accountMobileText.
  ///
  /// In en, this message translates to:
  /// **'Sign in to the Flow mobile app with this email and password. Your ID, name, photo and permissions are the same there.'**
  String get accountMobileText;

  /// No description provided for @accountNotifications.
  ///
  /// In en, this message translates to:
  /// **'Notification settings'**
  String get accountNotifications;

  /// No description provided for @accountNotificationsHint.
  ///
  /// In en, this message translates to:
  /// **'Choose which events notify you.'**
  String get accountNotificationsHint;

  /// No description provided for @accountOpenSettings.
  ///
  /// In en, this message translates to:
  /// **'Open account settings'**
  String get accountOpenSettings;

  /// No description provided for @accountOtherDevice.
  ///
  /// In en, this message translates to:
  /// **'Other device'**
  String get accountOtherDevice;

  /// No description provided for @accountPendingText.
  ///
  /// In en, this message translates to:
  /// **'Your Flow ID is {id}. Send it to the finance manager so they can give you access to the document types and factory you need.'**
  String accountPendingText(Object id);

  /// No description provided for @accountPendingTitle.
  ///
  /// In en, this message translates to:
  /// **'Your account has no permissions yet'**
  String get accountPendingTitle;

  /// No description provided for @accountPreferences.
  ///
  /// In en, this message translates to:
  /// **'Preferences'**
  String get accountPreferences;

  /// No description provided for @accountSignatureBody.
  ///
  /// In en, this message translates to:
  /// **'Draw or upload it once. Every approval you give carries it, stamped with your name and Flow ID, and it belongs to this account alone.'**
  String get accountSignatureBody;

  /// No description provided for @accountSignatureNone.
  ///
  /// In en, this message translates to:
  /// **'No signature on your account yet.'**
  String get accountSignatureNone;

  /// No description provided for @accountSignatureOnFile.
  ///
  /// In en, this message translates to:
  /// **'This is the signature your approvals carry.'**
  String get accountSignatureOnFile;

  /// No description provided for @accountSignatureRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove my signature'**
  String get accountSignatureRemove;

  /// No description provided for @accountSignatureRemoved.
  ///
  /// In en, this message translates to:
  /// **'Signature removed'**
  String get accountSignatureRemoved;

  /// No description provided for @accountSignatureSave.
  ///
  /// In en, this message translates to:
  /// **'Save my signature'**
  String get accountSignatureSave;

  /// No description provided for @accountSignatureSaved.
  ///
  /// In en, this message translates to:
  /// **'Signature saved'**
  String get accountSignatureSaved;

  /// No description provided for @accountSignatureTitle.
  ///
  /// In en, this message translates to:
  /// **'My signature'**
  String get accountSignatureTitle;

  /// No description provided for @accountSignatureActivate.
  ///
  /// In en, this message translates to:
  /// **'Use for approvals'**
  String get accountSignatureActivate;

  /// No description provided for @accountSignatureActivateOnAdd.
  ///
  /// In en, this message translates to:
  /// **'Make this my active signature'**
  String get accountSignatureActivateOnAdd;

  /// No description provided for @accountSignatureLabel.
  ///
  /// In en, this message translates to:
  /// **'Name (optional)'**
  String get accountSignatureLabel;

  /// No description provided for @accountSignatureLabelPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'e.g. Formal, Quick'**
  String get accountSignatureLabelPlaceholder;

  /// No description provided for @accountSignatureNotActive.
  ///
  /// In en, this message translates to:
  /// **'Not active'**
  String get accountSignatureNotActive;

  /// No description provided for @accountSignatureRename.
  ///
  /// In en, this message translates to:
  /// **'Rename'**
  String get accountSignatureRename;

  /// No description provided for @accountSignatureReplace.
  ///
  /// In en, this message translates to:
  /// **'Replace picture'**
  String get accountSignatureReplace;

  /// No description provided for @accountSignatureReplaceTitle.
  ///
  /// In en, this message translates to:
  /// **'Replace {label}'**
  String accountSignatureReplaceTitle(Object label);

  /// No description provided for @actionsApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get actionsApprove;

  /// No description provided for @actionsApproveBody.
  ///
  /// In en, this message translates to:
  /// **'It moves to the next stage and cannot be undone by you.'**
  String get actionsApproveBody;

  /// No description provided for @actionsApproveNeedsSignature.
  ///
  /// In en, this message translates to:
  /// **'This stage needs your signature before it can be approved.'**
  String get actionsApproveNeedsSignature;

  /// No description provided for @actionsApproveTitle.
  ///
  /// In en, this message translates to:
  /// **'Approve this document?'**
  String get actionsApproveTitle;

  /// No description provided for @actionsNotifyActionStale.
  ///
  /// In en, this message translates to:
  /// **'This paper is no longer waiting for your decision, so nothing was approved or returned.'**
  String get actionsNotifyActionStale;

  /// No description provided for @actionsCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel document'**
  String get actionsCancel;

  /// No description provided for @actionsCancelBody.
  ///
  /// In en, this message translates to:
  /// **'It stops moving through the pipeline and closes as cancelled. The creator is notified with your reason.'**
  String get actionsCancelBody;

  /// No description provided for @actionsCancelReason.
  ///
  /// In en, this message translates to:
  /// **'Reason shown to the creator'**
  String get actionsCancelReason;

  /// No description provided for @actionsCancelTitle.
  ///
  /// In en, this message translates to:
  /// **'Cancel this document?'**
  String get actionsCancelTitle;

  /// No description provided for @actionsDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get actionsDone;

  /// No description provided for @actionsDuplicate.
  ///
  /// In en, this message translates to:
  /// **'Duplicate'**
  String get actionsDuplicate;

  /// No description provided for @actionsEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get actionsEdit;

  /// No description provided for @actionsExportPdf.
  ///
  /// In en, this message translates to:
  /// **'Export PDF'**
  String get actionsExportPdf;

  /// No description provided for @actionsPay.
  ///
  /// In en, this message translates to:
  /// **'Mark paid'**
  String get actionsPay;

  /// No description provided for @actionsPayBody.
  ///
  /// In en, this message translates to:
  /// **'Record the treasury disbursement reference. This cannot be undone.'**
  String get actionsPayBody;

  /// No description provided for @actionsPayNote.
  ///
  /// In en, this message translates to:
  /// **'Note'**
  String get actionsPayNote;

  /// No description provided for @actionsPayReference.
  ///
  /// In en, this message translates to:
  /// **'Payment reference'**
  String get actionsPayReference;

  /// No description provided for @actionsPayTitle.
  ///
  /// In en, this message translates to:
  /// **'Mark as paid'**
  String get actionsPayTitle;

  /// No description provided for @actionsPurchase.
  ///
  /// In en, this message translates to:
  /// **'Mark purchased'**
  String get actionsPurchase;

  /// No description provided for @actionsPurchaseBody.
  ///
  /// In en, this message translates to:
  /// **'The requisition is bought and closed. You can add a note (supplier, reference).'**
  String get actionsPurchaseBody;

  /// No description provided for @actionsPurchaseNote.
  ///
  /// In en, this message translates to:
  /// **'Purchasing note'**
  String get actionsPurchaseNote;

  /// No description provided for @actionsPurchaseTitle.
  ///
  /// In en, this message translates to:
  /// **'Mark as purchased'**
  String get actionsPurchaseTitle;

  /// No description provided for @actionsReceive.
  ///
  /// In en, this message translates to:
  /// **'Mark as received'**
  String get actionsReceive;

  /// No description provided for @actionsRelay.
  ///
  /// In en, this message translates to:
  /// **'Relay to creator'**
  String get actionsRelay;

  /// No description provided for @actionsRelayNote.
  ///
  /// In en, this message translates to:
  /// **'Extra note for the creator'**
  String get actionsRelayNote;

  /// No description provided for @actionsRelayTitle.
  ///
  /// In en, this message translates to:
  /// **'Relay this return'**
  String get actionsRelayTitle;

  /// No description provided for @actionsReturn.
  ///
  /// In en, this message translates to:
  /// **'Return'**
  String get actionsReturn;

  /// No description provided for @actionsReturnBody.
  ///
  /// In en, this message translates to:
  /// **'Where should the paper go? Either way the reason is recorded and the person who receives it sees it.'**
  String get actionsReturnBody;

  /// No description provided for @actionsReturnComment.
  ///
  /// In en, this message translates to:
  /// **'Comment for the creator'**
  String get actionsReturnComment;

  /// No description provided for @actionsReturnHint.
  ///
  /// In en, this message translates to:
  /// **'Required. 10 to 2000 characters.'**
  String get actionsReturnHint;

  /// No description provided for @actionsReturnTitle.
  ///
  /// In en, this message translates to:
  /// **'Return this document'**
  String get actionsReturnTitle;

  /// No description provided for @actionsReturnToWriter.
  ///
  /// In en, this message translates to:
  /// **'Return to the writer'**
  String get actionsReturnToWriter;

  /// No description provided for @actionsSendToAdmin.
  ///
  /// In en, this message translates to:
  /// **'Send to admin'**
  String get actionsSendToAdmin;

  /// No description provided for @actionsSignature.
  ///
  /// In en, this message translates to:
  /// **'Your signature'**
  String get actionsSignature;

  /// No description provided for @actionsSignatureClear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get actionsSignatureClear;

  /// No description provided for @actionsSignatureDraw.
  ///
  /// In en, this message translates to:
  /// **'Draw'**
  String get actionsSignatureDraw;

  /// No description provided for @actionsSignatureHint.
  ///
  /// In en, this message translates to:
  /// **'Draw with the mouse or a finger, or upload a PNG or JPEG picture.'**
  String get actionsSignatureHint;

  /// No description provided for @actionsSignatureOnFile.
  ///
  /// In en, this message translates to:
  /// **'Your signature on file, {name} ({id}), is applied to this approval.'**
  String actionsSignatureOnFile(Object id, Object name);

  /// No description provided for @actionsSignatureSaveFirst.
  ///
  /// In en, this message translates to:
  /// **'Draw it once here: it is saved to your account and signs every approval after this one.'**
  String get actionsSignatureSaveFirst;

  /// No description provided for @actionsSignatureTooLarge.
  ///
  /// In en, this message translates to:
  /// **'That picture is too large. Use one under 500 KB.'**
  String get actionsSignatureTooLarge;

  /// No description provided for @actionsSignatureType.
  ///
  /// In en, this message translates to:
  /// **'A signature has to be a PNG or JPEG picture.'**
  String get actionsSignatureType;

  /// No description provided for @actionsSignatureUpload.
  ///
  /// In en, this message translates to:
  /// **'Upload a picture'**
  String get actionsSignatureUpload;

  /// No description provided for @actionsSubmit.
  ///
  /// In en, this message translates to:
  /// **'Submit'**
  String get actionsSubmit;

  /// No description provided for @actionsWithdraw.
  ///
  /// In en, this message translates to:
  /// **'Withdraw'**
  String get actionsWithdraw;

  /// No description provided for @actionsWithdrawBody.
  ///
  /// In en, this message translates to:
  /// **'It will be cancelled and its number, if any, is not reused.'**
  String get actionsWithdrawBody;

  /// No description provided for @actionsWithdrawTitle.
  ///
  /// In en, this message translates to:
  /// **'Withdraw this document?'**
  String get actionsWithdrawTitle;

  /// No description provided for @appCopyright.
  ///
  /// In en, this message translates to:
  /// **'© Flow 2026'**
  String get appCopyright;

  /// No description provided for @appDeskTagline.
  ///
  /// In en, this message translates to:
  /// **'Approval desk · {site}'**
  String appDeskTagline(Object site);

  /// No description provided for @appDeskTaglineAll.
  ///
  /// In en, this message translates to:
  /// **'Approval desk · All factories'**
  String get appDeskTaglineAll;

  /// No description provided for @appNote.
  ///
  /// In en, this message translates to:
  /// **'The approval desk for every factory and department.'**
  String get appNote;

  /// No description provided for @appTagline.
  ///
  /// In en, this message translates to:
  /// **'Every document, from request to approval'**
  String get appTagline;

  /// No description provided for @approvalsApproveSelected.
  ///
  /// In en, this message translates to:
  /// **'Approve selected'**
  String get approvalsApproveSelected;

  /// No description provided for @approvalsBulkBody.
  ///
  /// In en, this message translates to:
  /// **'Each document is validated on its own. Anything already actioned by someone else is skipped and reported.'**
  String get approvalsBulkBody;

  /// No description provided for @approvalsBulkDoneFew.
  ///
  /// In en, this message translates to:
  /// **'Approved {count} documents'**
  String approvalsBulkDoneFew(Object count);

  /// No description provided for @approvalsBulkDoneMany.
  ///
  /// In en, this message translates to:
  /// **'Approved {count} documents'**
  String approvalsBulkDoneMany(Object count);

  /// No description provided for @approvalsBulkDoneOne.
  ///
  /// In en, this message translates to:
  /// **'Approved {count} document'**
  String approvalsBulkDoneOne(Object count);

  /// No description provided for @approvalsBulkDoneOther.
  ///
  /// In en, this message translates to:
  /// **'Approved {count} documents'**
  String approvalsBulkDoneOther(Object count);

  /// No description provided for @approvalsBulkDoneTwo.
  ///
  /// In en, this message translates to:
  /// **'Approved {count} documents'**
  String approvalsBulkDoneTwo(Object count);

  /// No description provided for @approvalsBulkDoneZero.
  ///
  /// In en, this message translates to:
  /// **'Approved {count} documents'**
  String approvalsBulkDoneZero(Object count);

  /// No description provided for @approvalsBulkFailedFew.
  ///
  /// In en, this message translates to:
  /// **'{count} documents could not be approved (already actioned or changed)'**
  String approvalsBulkFailedFew(Object count);

  /// No description provided for @approvalsBulkFailedMany.
  ///
  /// In en, this message translates to:
  /// **'{count} documents could not be approved (already actioned or changed)'**
  String approvalsBulkFailedMany(Object count);

  /// No description provided for @approvalsBulkFailedOne.
  ///
  /// In en, this message translates to:
  /// **'{count} document could not be approved (already actioned or changed)'**
  String approvalsBulkFailedOne(Object count);

  /// No description provided for @approvalsBulkFailedOther.
  ///
  /// In en, this message translates to:
  /// **'{count} documents could not be approved (already actioned or changed)'**
  String approvalsBulkFailedOther(Object count);

  /// No description provided for @approvalsBulkFailedTwo.
  ///
  /// In en, this message translates to:
  /// **'{count} documents could not be approved (already actioned or changed)'**
  String approvalsBulkFailedTwo(Object count);

  /// No description provided for @approvalsBulkFailedZero.
  ///
  /// In en, this message translates to:
  /// **'{count} documents could not be approved (already actioned or changed)'**
  String approvalsBulkFailedZero(Object count);

  /// No description provided for @approvalsBulkSignature.
  ///
  /// In en, this message translates to:
  /// **'Each paper listed here takes your account signature when you approve it.'**
  String get approvalsBulkSignature;

  /// No description provided for @approvalsBulkTitleFew.
  ///
  /// In en, this message translates to:
  /// **'Approve {count} documents?'**
  String approvalsBulkTitleFew(Object count);

  /// No description provided for @approvalsBulkTitleMany.
  ///
  /// In en, this message translates to:
  /// **'Approve {count} documents?'**
  String approvalsBulkTitleMany(Object count);

  /// No description provided for @approvalsBulkTitleOne.
  ///
  /// In en, this message translates to:
  /// **'Approve {count} document?'**
  String approvalsBulkTitleOne(Object count);

  /// No description provided for @approvalsBulkTitleOther.
  ///
  /// In en, this message translates to:
  /// **'Approve {count} documents?'**
  String approvalsBulkTitleOther(Object count);

  /// No description provided for @approvalsBulkTitleTwo.
  ///
  /// In en, this message translates to:
  /// **'Approve {count} documents?'**
  String approvalsBulkTitleTwo(Object count);

  /// No description provided for @approvalsBulkTitleZero.
  ///
  /// In en, this message translates to:
  /// **'Approve {count} documents?'**
  String approvalsBulkTitleZero(Object count);

  /// No description provided for @approvalsClearSelection.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get approvalsClearSelection;

  /// No description provided for @approvalsDueIn.
  ///
  /// In en, this message translates to:
  /// **'Due in {age}'**
  String approvalsDueIn(Object age);

  /// No description provided for @approvalsEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing is waiting for you.'**
  String get approvalsEmpty;

  /// No description provided for @approvalsFinalNote.
  ///
  /// In en, this message translates to:
  /// **'Documents that cleared every stage land here and move on to payment.'**
  String get approvalsFinalNote;

  /// No description provided for @approvalsList.
  ///
  /// In en, this message translates to:
  /// **'List'**
  String get approvalsList;

  /// No description provided for @approvalsNoDocs.
  ///
  /// In en, this message translates to:
  /// **'No documents'**
  String get approvalsNoDocs;

  /// No description provided for @approvalsNoNumberYet.
  ///
  /// In en, this message translates to:
  /// **'No number yet'**
  String get approvalsNoNumberYet;

  /// No description provided for @approvalsOnBehalf.
  ///
  /// In en, this message translates to:
  /// **'On behalf of'**
  String get approvalsOnBehalf;

  /// No description provided for @approvalsOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get approvalsOpen;

  /// No description provided for @approvalsOverdue.
  ///
  /// In en, this message translates to:
  /// **'Overdue · {age}'**
  String approvalsOverdue(Object age);

  /// No description provided for @approvalsPastDue.
  ///
  /// In en, this message translates to:
  /// **'Past due by {age}'**
  String approvalsPastDue(Object age);

  /// No description provided for @approvalsPipeline.
  ///
  /// In en, this message translates to:
  /// **'Pipeline'**
  String get approvalsPipeline;

  /// No description provided for @approvalsReadyToPay.
  ///
  /// In en, this message translates to:
  /// **'Ready for payment'**
  String get approvalsReadyToPay;

  /// No description provided for @approvalsRelayTag.
  ///
  /// In en, this message translates to:
  /// **'Needs relay'**
  String get approvalsRelayTag;

  /// No description provided for @approvalsReturnedToRelay.
  ///
  /// In en, this message translates to:
  /// **'Returned to you to relay'**
  String get approvalsReturnedToRelay;

  /// No description provided for @approvalsReturnedToRelayNote.
  ///
  /// In en, this message translates to:
  /// **'An approver sent these back. They are waiting on you to send them on to the department that raised them.'**
  String get approvalsReturnedToRelayNote;

  /// No description provided for @approvalsSelectAll.
  ///
  /// In en, this message translates to:
  /// **'Select all on this page'**
  String get approvalsSelectAll;

  /// No description provided for @approvalsSelectRow.
  ///
  /// In en, this message translates to:
  /// **'Select document'**
  String get approvalsSelectRow;

  /// No description provided for @approvalsSelectedFew.
  ///
  /// In en, this message translates to:
  /// **'{count} selected'**
  String approvalsSelectedFew(Object count);

  /// No description provided for @approvalsSelectedMany.
  ///
  /// In en, this message translates to:
  /// **'{count} selected'**
  String approvalsSelectedMany(Object count);

  /// No description provided for @approvalsSelectedOne.
  ///
  /// In en, this message translates to:
  /// **'{count} selected'**
  String approvalsSelectedOne(Object count);

  /// No description provided for @approvalsSelectedOther.
  ///
  /// In en, this message translates to:
  /// **'{count} selected'**
  String approvalsSelectedOther(Object count);

  /// No description provided for @approvalsSelectedTwo.
  ///
  /// In en, this message translates to:
  /// **'{count} selected'**
  String approvalsSelectedTwo(Object count);

  /// No description provided for @approvalsSelectedZero.
  ///
  /// In en, this message translates to:
  /// **'{count} selected'**
  String approvalsSelectedZero(Object count);

  /// No description provided for @approvalsStepOf.
  ///
  /// In en, this message translates to:
  /// **'Step {n} of {total}'**
  String approvalsStepOf(Object n, Object total);

  /// No description provided for @approvalsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Documents waiting for your decision, oldest first.'**
  String get approvalsSubtitle;

  /// No description provided for @approvalsTitle.
  ///
  /// In en, this message translates to:
  /// **'Approvals'**
  String get approvalsTitle;

  /// No description provided for @approvalsViewApproved.
  ///
  /// In en, this message translates to:
  /// **'View approved'**
  String get approvalsViewApproved;

  /// No description provided for @approvalsWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting {age}'**
  String approvalsWaiting(Object age);

  /// No description provided for @archiveAlreadyFiled.
  ///
  /// In en, this message translates to:
  /// **'This document is already in the archive'**
  String get archiveAlreadyFiled;

  /// No description provided for @archiveCreated.
  ///
  /// In en, this message translates to:
  /// **'Record added'**
  String get archiveCreated;

  /// No description provided for @archiveDay.
  ///
  /// In en, this message translates to:
  /// **'Day'**
  String get archiveDay;

  /// No description provided for @archiveDuplicate.
  ///
  /// In en, this message translates to:
  /// **'This exact file is already archived.'**
  String get archiveDuplicate;

  /// No description provided for @archiveEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Upload the old files and they become searchable here.'**
  String get archiveEmptyHint;

  /// No description provided for @archiveFileCountFew.
  ///
  /// In en, this message translates to:
  /// **'{count} files'**
  String archiveFileCountFew(Object count);

  /// No description provided for @archiveFileCountMany.
  ///
  /// In en, this message translates to:
  /// **'{count} files'**
  String archiveFileCountMany(Object count);

  /// No description provided for @archiveFileCountOne.
  ///
  /// In en, this message translates to:
  /// **'{count} file'**
  String archiveFileCountOne(Object count);

  /// No description provided for @archiveFileCountOther.
  ///
  /// In en, this message translates to:
  /// **'{count} files'**
  String archiveFileCountOther(Object count);

  /// No description provided for @archiveFileCountTwo.
  ///
  /// In en, this message translates to:
  /// **'{count} files'**
  String archiveFileCountTwo(Object count);

  /// No description provided for @archiveFileCountZero.
  ///
  /// In en, this message translates to:
  /// **'{count} files'**
  String archiveFileCountZero(Object count);

  /// No description provided for @archiveFileNow.
  ///
  /// In en, this message translates to:
  /// **'Archive now'**
  String get archiveFileNow;

  /// No description provided for @archiveFiledNow.
  ///
  /// In en, this message translates to:
  /// **'Document archived'**
  String get archiveFiledNow;

  /// No description provided for @archiveMonth.
  ///
  /// In en, this message translates to:
  /// **'Month'**
  String get archiveMonth;

  /// No description provided for @archiveOpenFiles.
  ///
  /// In en, this message translates to:
  /// **'files'**
  String get archiveOpenFiles;

  /// No description provided for @archiveRelatedRecords.
  ///
  /// In en, this message translates to:
  /// **'Related archive records'**
  String get archiveRelatedRecords;

  /// No description provided for @archiveTypePlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Type, for example CDV'**
  String get archiveTypePlaceholder;

  /// No description provided for @archiveYear.
  ///
  /// In en, this message translates to:
  /// **'Year'**
  String get archiveYear;

  /// No description provided for @archiveZipHint.
  ///
  /// In en, this message translates to:
  /// **'A zip file is imported as one record per file. Add a manifest.csv (file, title, reference, date, notes) to set details per file; otherwise the file name is the title and the date above applies.'**
  String get archiveZipHint;

  /// No description provided for @attachmentsDownload.
  ///
  /// In en, this message translates to:
  /// **'Download'**
  String get attachmentsDownload;

  /// No description provided for @attachmentsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No attachments yet. Upload receipts, quotations or specifications.'**
  String get attachmentsEmpty;

  /// No description provided for @attachmentsUpload.
  ///
  /// In en, this message translates to:
  /// **'Upload'**
  String get attachmentsUpload;

  /// No description provided for @attachmentsUploaded.
  ///
  /// In en, this message translates to:
  /// **'File uploaded'**
  String get attachmentsUploaded;

  /// No description provided for @auditColAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get auditColAction;

  /// No description provided for @auditColDetails.
  ///
  /// In en, this message translates to:
  /// **'Details'**
  String get auditColDetails;

  /// No description provided for @auditColDocument.
  ///
  /// In en, this message translates to:
  /// **'Document'**
  String get auditColDocument;

  /// No description provided for @auditColEntity.
  ///
  /// In en, this message translates to:
  /// **'Entity'**
  String get auditColEntity;

  /// No description provided for @auditColUser.
  ///
  /// In en, this message translates to:
  /// **'User'**
  String get auditColUser;

  /// No description provided for @auditColWhen.
  ///
  /// In en, this message translates to:
  /// **'When'**
  String get auditColWhen;

  /// No description provided for @auditFieldActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get auditFieldActive;

  /// No description provided for @auditFieldAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get auditFieldAmount;

  /// No description provided for @auditFieldByteSize.
  ///
  /// In en, this message translates to:
  /// **'Size (bytes)'**
  String get auditFieldByteSize;

  /// No description provided for @auditFieldCode.
  ///
  /// In en, this message translates to:
  /// **'Code'**
  String get auditFieldCode;

  /// No description provided for @auditFieldComment.
  ///
  /// In en, this message translates to:
  /// **'Comment'**
  String get auditFieldComment;

  /// No description provided for @auditFieldCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get auditFieldCurrency;

  /// No description provided for @auditFieldDelegateName.
  ///
  /// In en, this message translates to:
  /// **'Delegate'**
  String get auditFieldDelegateName;

  /// No description provided for @auditFieldDelegatorName.
  ///
  /// In en, this message translates to:
  /// **'Delegator'**
  String get auditFieldDelegatorName;

  /// No description provided for @auditFieldDocDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get auditFieldDocDate;

  /// No description provided for @auditFieldDocType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get auditFieldDocType;

  /// No description provided for @auditFieldDocumentNumber.
  ///
  /// In en, this message translates to:
  /// **'Document'**
  String get auditFieldDocumentNumber;

  /// No description provided for @auditFieldEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get auditFieldEmail;

  /// No description provided for @auditFieldEndsAt.
  ///
  /// In en, this message translates to:
  /// **'Until'**
  String get auditFieldEndsAt;

  /// No description provided for @auditFieldFields.
  ///
  /// In en, this message translates to:
  /// **'Changed fields'**
  String get auditFieldFields;

  /// No description provided for @auditFieldFileName.
  ///
  /// In en, this message translates to:
  /// **'File'**
  String get auditFieldFileName;

  /// No description provided for @auditFieldFilename.
  ///
  /// In en, this message translates to:
  /// **'File'**
  String get auditFieldFilename;

  /// No description provided for @auditFieldHolder.
  ///
  /// In en, this message translates to:
  /// **'Held by'**
  String get auditFieldHolder;

  /// No description provided for @auditFieldLocale.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get auditFieldLocale;

  /// No description provided for @auditFieldLocation.
  ///
  /// In en, this message translates to:
  /// **'Kept at'**
  String get auditFieldLocation;

  /// No description provided for @auditFieldName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get auditFieldName;

  /// No description provided for @auditFieldReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get auditFieldReason;

  /// No description provided for @auditFieldRefNo.
  ///
  /// In en, this message translates to:
  /// **'Reference'**
  String get auditFieldRefNo;

  /// No description provided for @auditFieldReference.
  ///
  /// In en, this message translates to:
  /// **'Reference'**
  String get auditFieldReference;

  /// No description provided for @auditFieldRevision.
  ///
  /// In en, this message translates to:
  /// **'Revision'**
  String get auditFieldRevision;

  /// No description provided for @auditFieldRole.
  ///
  /// In en, this message translates to:
  /// **'Role'**
  String get auditFieldRole;

  /// No description provided for @auditFieldRoles.
  ///
  /// In en, this message translates to:
  /// **'Roles'**
  String get auditFieldRoles;

  /// No description provided for @auditFieldSites.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get auditFieldSites;

  /// No description provided for @auditFieldStartsAt.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get auditFieldStartsAt;

  /// No description provided for @auditFieldStatus.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get auditFieldStatus;

  /// No description provided for @auditFieldStep.
  ///
  /// In en, this message translates to:
  /// **'Stage'**
  String get auditFieldStep;

  /// No description provided for @auditFieldSummary.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get auditFieldSummary;

  /// No description provided for @auditFieldTitle.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get auditFieldTitle;

  /// No description provided for @auditFieldTypeCode.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get auditFieldTypeCode;

  /// No description provided for @auditFieldVersion.
  ///
  /// In en, this message translates to:
  /// **'Version'**
  String get auditFieldVersion;

  /// No description provided for @auditUserFilter.
  ///
  /// In en, this message translates to:
  /// **'Filter by user (name or email)'**
  String get auditUserFilter;

  /// No description provided for @authAccessPending.
  ///
  /// In en, this message translates to:
  /// **'Access pending. Ask the finance manager or the Administrator to assign you to a factory.'**
  String get authAccessPending;

  /// No description provided for @authEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get authEmail;

  /// No description provided for @authInvalid.
  ///
  /// In en, this message translates to:
  /// **'Email or password is incorrect.'**
  String get authInvalid;

  /// No description provided for @authLocked.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Try again later.'**
  String get authLocked;

  /// No description provided for @authPassword.
  ///
  /// In en, this message translates to:
  /// **'Password'**
  String get authPassword;

  /// No description provided for @authRememberMe.
  ///
  /// In en, this message translates to:
  /// **'Remember me on this device'**
  String get authRememberMe;

  /// No description provided for @authSubmit.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get authSubmit;

  /// No description provided for @authTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in to Flow'**
  String get authTitle;

  /// No description provided for @automationCountOne.
  ///
  /// In en, this message translates to:
  /// **'{types} document types, {cycles} cycles, {links} paper raised by a stage'**
  String automationCountOne(Object cycles, Object links, Object types);

  /// No description provided for @automationCountOther.
  ///
  /// In en, this message translates to:
  /// **'{types} document types, {cycles} cycles, {links} papers raised by a stage'**
  String automationCountOther(Object cycles, Object links, Object types);

  /// No description provided for @automationCycle.
  ///
  /// In en, this message translates to:
  /// **'Cycle'**
  String get automationCycle;

  /// No description provided for @automationEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing is configured yet. Create a document type and a cycle, and they appear here.'**
  String get automationEmpty;

  /// No description provided for @automationSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Everything you built: every document type, every cycle, and every link between them. Open any card to work on it.'**
  String get automationSubtitle;

  /// No description provided for @automationTitle.
  ///
  /// In en, this message translates to:
  /// **'Automation'**
  String get automationTitle;

  /// No description provided for @automationType.
  ///
  /// In en, this message translates to:
  /// **'Document type'**
  String get automationType;

  /// No description provided for @budgetsAllocated.
  ///
  /// In en, this message translates to:
  /// **'Allocated'**
  String get budgetsAllocated;

  /// No description provided for @budgetsClearLimit.
  ///
  /// In en, this message translates to:
  /// **'Clear limit'**
  String get budgetsClearLimit;

  /// No description provided for @budgetsEdit.
  ///
  /// In en, this message translates to:
  /// **'Set allocation'**
  String get budgetsEdit;

  /// No description provided for @budgetsEditableHint.
  ///
  /// In en, this message translates to:
  /// **'Set what each department may spend per document type. Clearing an amount removes its limit.'**
  String get budgetsEditableHint;

  /// No description provided for @budgetsInvalidAmount.
  ///
  /// In en, this message translates to:
  /// **'Enter an amount of zero or more, or leave it empty for no limit.'**
  String get budgetsInvalidAmount;

  /// No description provided for @budgetsConsumed.
  ///
  /// In en, this message translates to:
  /// **'Committed'**
  String get budgetsConsumed;

  /// No description provided for @budgetsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No budget lines for this year yet'**
  String get budgetsEmpty;

  /// No description provided for @budgetsEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Set an amount on a department and type to start tracking it.'**
  String get budgetsEmptyHint;

  /// No description provided for @budgetsNextYear.
  ///
  /// In en, this message translates to:
  /// **'Next year'**
  String get budgetsNextYear;

  /// No description provided for @budgetsNotSet.
  ///
  /// In en, this message translates to:
  /// **'Not set'**
  String get budgetsNotSet;

  /// No description provided for @budgetsPreviousYear.
  ///
  /// In en, this message translates to:
  /// **'Previous year'**
  String get budgetsPreviousYear;

  /// No description provided for @budgetsRemaining.
  ///
  /// In en, this message translates to:
  /// **'Remaining'**
  String get budgetsRemaining;

  /// No description provided for @budgetsSaved.
  ///
  /// In en, this message translates to:
  /// **'Budget saved'**
  String get budgetsSaved;

  /// No description provided for @budgetsSetAllocated.
  ///
  /// In en, this message translates to:
  /// **'Allocated amount for {type}'**
  String budgetsSetAllocated(Object type);

  /// No description provided for @budgetsSpent.
  ///
  /// In en, this message translates to:
  /// **'Paid out'**
  String get budgetsSpent;

  /// No description provided for @budgetsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'What each department may spend per document type, and what it has used.'**
  String get budgetsSubtitle;

  /// No description provided for @budgetsTitle.
  ///
  /// In en, this message translates to:
  /// **'Department budgets'**
  String get budgetsTitle;

  /// No description provided for @canvasAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get canvasAction;

  /// No description provided for @canvasAdd.
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get canvasAdd;

  /// No description provided for @canvasAddSpawn.
  ///
  /// In en, this message translates to:
  /// **'Add a paper'**
  String get canvasAddSpawn;

  /// No description provided for @canvasAttachmentHint.
  ///
  /// In en, this message translates to:
  /// **'Each file the requester adds opens another slot.'**
  String get canvasAttachmentHint;

  /// No description provided for @canvasAttachmentsLabel.
  ///
  /// In en, this message translates to:
  /// **'Attachments'**
  String get canvasAttachmentsLabel;

  /// No description provided for @canvasBranchFalse.
  ///
  /// In en, this message translates to:
  /// **'Otherwise'**
  String get canvasBranchFalse;

  /// No description provided for @canvasBranchTrue.
  ///
  /// In en, this message translates to:
  /// **'Condition met'**
  String get canvasBranchTrue;

  /// No description provided for @canvasBranchFull.
  ///
  /// In en, this message translates to:
  /// **'This stage already has both sides of its decision drawn. Remove one edge before adding another.'**
  String get canvasBranchFull;

  /// No description provided for @canvasBranchNone.
  ///
  /// In en, this message translates to:
  /// **'Nowhere'**
  String get canvasBranchNone;

  /// No description provided for @canvasCancelConnect.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get canvasCancelConnect;

  /// No description provided for @canvasCondition.
  ///
  /// In en, this message translates to:
  /// **'Branch on the paper'**
  String get canvasCondition;

  /// No description provided for @canvasConditionAdd.
  ///
  /// In en, this message translates to:
  /// **'Add a branch'**
  String get canvasConditionAdd;

  /// No description provided for @canvasConditionField.
  ///
  /// In en, this message translates to:
  /// **'Field'**
  String get canvasConditionField;

  /// No description provided for @canvasConditionFieldHint.
  ///
  /// In en, this message translates to:
  /// **'amount, or the key of one of the type’s fields'**
  String get canvasConditionFieldHint;

  /// No description provided for @canvasConditionOp.
  ///
  /// In en, this message translates to:
  /// **'Is'**
  String get canvasConditionOp;

  /// No description provided for @canvasConditionRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove the branch'**
  String get canvasConditionRemove;

  /// No description provided for @canvasConditionValue.
  ///
  /// In en, this message translates to:
  /// **'Value'**
  String get canvasConditionValue;

  /// No description provided for @canvasConnect.
  ///
  /// In en, this message translates to:
  /// **'Connect'**
  String get canvasConnect;

  /// No description provided for @canvasConnectHint.
  ///
  /// In en, this message translates to:
  /// **'Now pick the card this one leads to.'**
  String get canvasConnectHint;

  /// No description provided for @canvasCycle.
  ///
  /// In en, this message translates to:
  /// **'Approval cycle'**
  String get canvasCycle;

  /// No description provided for @canvasCycleLabel.
  ///
  /// In en, this message translates to:
  /// **'Approval cycle'**
  String get canvasCycleLabel;

  /// No description provided for @canvasCycles.
  ///
  /// In en, this message translates to:
  /// **'Approval cycles'**
  String get canvasCycles;

  /// No description provided for @canvasCyclesSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Each cycle is the paper\'s route through people. Drag the cards, connect them, and the approvals run in that order.'**
  String get canvasCyclesSubtitle;

  /// No description provided for @canvasCyclesTitle.
  ///
  /// In en, this message translates to:
  /// **'Approval cycles'**
  String get canvasCyclesTitle;

  /// No description provided for @canvasDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get canvasDelete;

  /// No description provided for @canvasDeleteEdge.
  ///
  /// In en, this message translates to:
  /// **'Delete this link'**
  String get canvasDeleteEdge;

  /// No description provided for @canvasDiscard.
  ///
  /// In en, this message translates to:
  /// **'You have unsaved changes. Discard them?'**
  String get canvasDiscard;

  /// No description provided for @canvasEmpty.
  ///
  /// In en, this message translates to:
  /// **'Add a card to start.'**
  String get canvasEmpty;

  /// No description provided for @canvasFieldCount.
  ///
  /// In en, this message translates to:
  /// **'{count} fields'**
  String canvasFieldCount(Object count);

  /// No description provided for @canvasFieldsLabel.
  ///
  /// In en, this message translates to:
  /// **'Form fields'**
  String get canvasFieldsLabel;

  /// No description provided for @canvasFit.
  ///
  /// In en, this message translates to:
  /// **'Fit'**
  String get canvasFit;

  /// No description provided for @canvasKindAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get canvasKindAction;

  /// No description provided for @canvasKindApproval.
  ///
  /// In en, this message translates to:
  /// **'Approval'**
  String get canvasKindApproval;

  /// No description provided for @canvasKindAttachment.
  ///
  /// In en, this message translates to:
  /// **'Attachments'**
  String get canvasKindAttachment;

  /// No description provided for @canvasKindCycleLink.
  ///
  /// In en, this message translates to:
  /// **'Cycle'**
  String get canvasKindCycleLink;

  /// No description provided for @canvasKindFieldGroup.
  ///
  /// In en, this message translates to:
  /// **'Fields'**
  String get canvasKindFieldGroup;

  /// No description provided for @canvasKindTrigger.
  ///
  /// In en, this message translates to:
  /// **'Trigger'**
  String get canvasKindTrigger;

  /// No description provided for @canvasLabel.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get canvasLabel;

  /// No description provided for @canvasMinCount.
  ///
  /// In en, this message translates to:
  /// **'at least {count}'**
  String canvasMinCount(Object count);

  /// No description provided for @canvasNoCycle.
  ///
  /// In en, this message translates to:
  /// **'No cycle'**
  String get canvasNoCycle;

  /// No description provided for @canvasNoOwner.
  ///
  /// In en, this message translates to:
  /// **'Nobody yet'**
  String get canvasNoOwner;

  /// No description provided for @canvasOpContains.
  ///
  /// In en, this message translates to:
  /// **'contains'**
  String get canvasOpContains;

  /// No description provided for @canvasOpEq.
  ///
  /// In en, this message translates to:
  /// **'equal to'**
  String get canvasOpEq;

  /// No description provided for @canvasOpGt.
  ///
  /// In en, this message translates to:
  /// **'greater than'**
  String get canvasOpGt;

  /// No description provided for @canvasOpGte.
  ///
  /// In en, this message translates to:
  /// **'at least'**
  String get canvasOpGte;

  /// No description provided for @canvasOpLt.
  ///
  /// In en, this message translates to:
  /// **'less than'**
  String get canvasOpLt;

  /// No description provided for @canvasOpLte.
  ///
  /// In en, this message translates to:
  /// **'at most'**
  String get canvasOpLte;

  /// No description provided for @canvasOpNeq.
  ///
  /// In en, this message translates to:
  /// **'not equal to'**
  String get canvasOpNeq;

  /// No description provided for @canvasOpen.
  ///
  /// In en, this message translates to:
  /// **'Canvas view'**
  String get canvasOpen;

  /// No description provided for @canvasOwnerRole.
  ///
  /// In en, this message translates to:
  /// **'Who handles it'**
  String get canvasOwnerRole;

  /// No description provided for @canvasRejoin.
  ///
  /// In en, this message translates to:
  /// **'Both sides meet here'**
  String get canvasRejoin;

  /// No description provided for @canvasRequired.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get canvasRequired;

  /// No description provided for @canvasReturnTo.
  ///
  /// In en, this message translates to:
  /// **'A rejection goes to'**
  String get canvasReturnTo;

  /// No description provided for @canvasSave.
  ///
  /// In en, this message translates to:
  /// **'Save canvas'**
  String get canvasSave;

  /// No description provided for @canvasSaved.
  ///
  /// In en, this message translates to:
  /// **'Canvas saved'**
  String get canvasSaved;

  /// No description provided for @canvasSavedShort.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get canvasSavedShort;

  /// No description provided for @canvasSpawnNone.
  ///
  /// In en, this message translates to:
  /// **'None'**
  String get canvasSpawnNone;

  /// No description provided for @canvasSpawnRequired.
  ///
  /// In en, this message translates to:
  /// **'Required before this paper can close'**
  String get canvasSpawnRequired;

  /// No description provided for @canvasSpawnType.
  ///
  /// In en, this message translates to:
  /// **'Document type'**
  String get canvasSpawnType;

  /// No description provided for @canvasSpawns.
  ///
  /// In en, this message translates to:
  /// **'Papers this node raises'**
  String get canvasSpawns;

  /// No description provided for @canvasStageCount.
  ///
  /// In en, this message translates to:
  /// **'{count} stages'**
  String canvasStageCount(Object count);

  /// No description provided for @canvasStageNo.
  ///
  /// In en, this message translates to:
  /// **'Stage {n}'**
  String canvasStageNo(Object n);

  /// No description provided for @canvasSuperseded.
  ///
  /// In en, this message translates to:
  /// **'Older version'**
  String get canvasSuperseded;

  /// No description provided for @canvasTidy.
  ///
  /// In en, this message translates to:
  /// **'Tidy'**
  String get canvasTidy;

  /// No description provided for @canvasTriggerLabel.
  ///
  /// In en, this message translates to:
  /// **'Paper raised'**
  String get canvasTriggerLabel;

  /// No description provided for @canvasTypeHint.
  ///
  /// In en, this message translates to:
  /// **'Saving this canvas updates the form and the cycle the requester sees.'**
  String get canvasTypeHint;

  /// No description provided for @canvasTypeSubtitle.
  ///
  /// In en, this message translates to:
  /// **'What the document carries: its fields, its attachments and the cycle it walks.'**
  String get canvasTypeSubtitle;

  /// No description provided for @canvasTypeTitle.
  ///
  /// In en, this message translates to:
  /// **'Paper canvas'**
  String get canvasTypeTitle;

  /// No description provided for @canvasWhoPrints.
  ///
  /// In en, this message translates to:
  /// **'Who may print this paper'**
  String get canvasWhoPrints;

  /// No description provided for @canvasWhoPrintsHint.
  ///
  /// In en, this message translates to:
  /// **'Printing is granted per person on Paper permissions.'**
  String get canvasWhoPrintsHint;

  /// No description provided for @canvasZoomIn.
  ///
  /// In en, this message translates to:
  /// **'Zoom in'**
  String get canvasZoomIn;

  /// No description provided for @canvasZoomOut.
  ///
  /// In en, this message translates to:
  /// **'Zoom out'**
  String get canvasZoomOut;

  /// No description provided for @capabilitiesExpiresOn.
  ///
  /// In en, this message translates to:
  /// **'until {date}'**
  String capabilitiesExpiresOn(Object date);

  /// No description provided for @capabilitiesExpiryDay.
  ///
  /// In en, this message translates to:
  /// **'1 day'**
  String get capabilitiesExpiryDay;

  /// No description provided for @capabilitiesExpiryMonth.
  ///
  /// In en, this message translates to:
  /// **'30 days'**
  String get capabilitiesExpiryMonth;

  /// No description provided for @capabilitiesExpiryNone.
  ///
  /// In en, this message translates to:
  /// **'Until removed'**
  String get capabilitiesExpiryNone;

  /// No description provided for @capabilitiesExpiryWeek.
  ///
  /// In en, this message translates to:
  /// **'7 days'**
  String get capabilitiesExpiryWeek;

  /// No description provided for @chatEdited.
  ///
  /// In en, this message translates to:
  /// **'edited'**
  String get chatEdited;

  /// No description provided for @chatEmpty.
  ///
  /// In en, this message translates to:
  /// **'No messages yet. Start the conversation about this document.'**
  String get chatEmpty;

  /// No description provided for @chatPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Write a message'**
  String get chatPlaceholder;

  /// No description provided for @chatSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get chatSend;

  /// No description provided for @commonActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get commonActive;

  /// No description provided for @commonAdd.
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get commonAdd;

  /// No description provided for @commonAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get commonAll;

  /// No description provided for @commonAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get commonAmount;

  /// No description provided for @commonBackHome.
  ///
  /// In en, this message translates to:
  /// **'Back to home'**
  String get commonBackHome;

  /// No description provided for @commonCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get commonCancel;

  /// No description provided for @commonChoose.
  ///
  /// In en, this message translates to:
  /// **'Choose…'**
  String get commonChoose;

  /// No description provided for @commonClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get commonClose;

  /// No description provided for @commonCode.
  ///
  /// In en, this message translates to:
  /// **'Code'**
  String get commonCode;

  /// No description provided for @commonConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get commonConfirm;

  /// No description provided for @commonCreate.
  ///
  /// In en, this message translates to:
  /// **'Create'**
  String get commonCreate;

  /// No description provided for @commonCreator.
  ///
  /// In en, this message translates to:
  /// **'Created by'**
  String get commonCreator;

  /// No description provided for @commonCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get commonCurrency;

  /// No description provided for @commonDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get commonDelete;

  /// No description provided for @commonDraftNumber.
  ///
  /// In en, this message translates to:
  /// **'Draft'**
  String get commonDraftNumber;

  /// No description provided for @commonError.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Try again.'**
  String get commonError;

  /// No description provided for @commonFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get commonFactory;

  /// No description provided for @commonHidePassword.
  ///
  /// In en, this message translates to:
  /// **'Hide password'**
  String get commonHidePassword;

  /// No description provided for @commonHolder.
  ///
  /// In en, this message translates to:
  /// **'Waiting for'**
  String get commonHolder;

  /// No description provided for @commonInactive.
  ///
  /// In en, this message translates to:
  /// **'Inactive'**
  String get commonInactive;

  /// No description provided for @commonLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading'**
  String get commonLoading;

  /// No description provided for @commonName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get commonName;

  /// No description provided for @commonNext.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get commonNext;

  /// No description provided for @commonNo.
  ///
  /// In en, this message translates to:
  /// **'No'**
  String get commonNo;

  /// No description provided for @commonNoAccessPage.
  ///
  /// In en, this message translates to:
  /// **'You do not have access to this page.'**
  String get commonNoAccessPage;

  /// No description provided for @commonNone.
  ///
  /// In en, this message translates to:
  /// **'None'**
  String get commonNone;

  /// No description provided for @commonNumber.
  ///
  /// In en, this message translates to:
  /// **'Number'**
  String get commonNumber;

  /// No description provided for @commonRequired.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get commonRequired;

  /// No description provided for @commonOptional.
  ///
  /// In en, this message translates to:
  /// **'Optional'**
  String get commonOptional;

  /// No description provided for @commonPageSummary.
  ///
  /// In en, this message translates to:
  /// **'{from} to {to} of {total}'**
  String commonPageSummary(Object from, Object to, Object total);

  /// No description provided for @commonPrevious.
  ///
  /// In en, this message translates to:
  /// **'Previous'**
  String get commonPrevious;

  /// No description provided for @commonRetry.
  ///
  /// In en, this message translates to:
  /// **'Try again'**
  String get commonRetry;

  /// No description provided for @commonSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get commonSave;

  /// No description provided for @commonSearch.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get commonSearch;

  /// No description provided for @commonShowPassword.
  ///
  /// In en, this message translates to:
  /// **'Show password'**
  String get commonShowPassword;

  /// No description provided for @commonStatus.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get commonStatus;

  /// No description provided for @commonStep.
  ///
  /// In en, this message translates to:
  /// **'Stage {step}'**
  String commonStep(Object step);

  /// No description provided for @commonSummary.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get commonSummary;

  /// No description provided for @commonType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get commonType;

  /// No description provided for @commonUpdated.
  ///
  /// In en, this message translates to:
  /// **'Updated'**
  String get commonUpdated;

  /// No description provided for @commonVersion.
  ///
  /// In en, this message translates to:
  /// **'Version'**
  String get commonVersion;

  /// No description provided for @commonYes.
  ///
  /// In en, this message translates to:
  /// **'Yes'**
  String get commonYes;

  /// No description provided for @configTransferAccountsBody.
  ///
  /// In en, this message translates to:
  /// **'A configuration file carries no passwords, so these accounts were created disabled. Set a password for each of them, then enable the account.'**
  String get configTransferAccountsBody;

  /// No description provided for @configTransferAccountsTitle.
  ///
  /// In en, this message translates to:
  /// **'Accounts created without a password'**
  String get configTransferAccountsTitle;

  /// No description provided for @configTransferActor.
  ///
  /// In en, this message translates to:
  /// **'By'**
  String get configTransferActor;

  /// No description provided for @configTransferApplied.
  ///
  /// In en, this message translates to:
  /// **'Configuration imported'**
  String get configTransferApplied;

  /// No description provided for @configTransferAppliedBody.
  ///
  /// In en, this message translates to:
  /// **'The import has been applied and recorded in the audit log.'**
  String get configTransferAppliedBody;

  /// No description provided for @configTransferAppliedTitle.
  ///
  /// In en, this message translates to:
  /// **'What this import changed'**
  String get configTransferAppliedTitle;

  /// No description provided for @configTransferApplyAction.
  ///
  /// In en, this message translates to:
  /// **'Apply this import'**
  String get configTransferApplyAction;

  /// No description provided for @configTransferApplying.
  ///
  /// In en, this message translates to:
  /// **'Applying…'**
  String get configTransferApplying;

  /// No description provided for @configTransferChecking.
  ///
  /// In en, this message translates to:
  /// **'Checking the file…'**
  String get configTransferChecking;

  /// No description provided for @configTransferChecksum.
  ///
  /// In en, this message translates to:
  /// **'File checksum'**
  String get configTransferChecksum;

  /// No description provided for @configTransferChooseFile.
  ///
  /// In en, this message translates to:
  /// **'Configuration file'**
  String get configTransferChooseFile;

  /// No description provided for @configTransferChosen.
  ///
  /// In en, this message translates to:
  /// **'Chosen file: {name}'**
  String configTransferChosen(Object name);

  /// No description provided for @configTransferCreated.
  ///
  /// In en, this message translates to:
  /// **'Created'**
  String get configTransferCreated;

  /// No description provided for @configTransferEntitiesAccess.
  ///
  /// In en, this message translates to:
  /// **'Grants and permissions'**
  String get configTransferEntitiesAccess;

  /// No description provided for @configTransferEntitiesArchivePolicy.
  ///
  /// In en, this message translates to:
  /// **'Archive policy'**
  String get configTransferEntitiesArchivePolicy;

  /// No description provided for @configTransferEntitiesAutomation.
  ///
  /// In en, this message translates to:
  /// **'Automations'**
  String get configTransferEntitiesAutomation;

  /// No description provided for @configTransferEntitiesEtaTaxCode.
  ///
  /// In en, this message translates to:
  /// **'ETA tax codes'**
  String get configTransferEntitiesEtaTaxCode;

  /// No description provided for @configTransferEntitiesAccount.
  ///
  /// In en, this message translates to:
  /// **'Accounts'**
  String get configTransferEntitiesAccount;

  /// No description provided for @configTransferEntitiesBudget.
  ///
  /// In en, this message translates to:
  /// **'Budgets'**
  String get configTransferEntitiesBudget;

  /// No description provided for @configTransferEntitiesCycle.
  ///
  /// In en, this message translates to:
  /// **'Cycles'**
  String get configTransferEntitiesCycle;

  /// No description provided for @configTransferEntitiesDepartment.
  ///
  /// In en, this message translates to:
  /// **'Departments'**
  String get configTransferEntitiesDepartment;

  /// No description provided for @configTransferEntitiesDocumentType.
  ///
  /// In en, this message translates to:
  /// **'Document types'**
  String get configTransferEntitiesDocumentType;

  /// No description provided for @configTransferEntitiesFactory.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get configTransferEntitiesFactory;

  /// No description provided for @configTransferEntitiesRole.
  ///
  /// In en, this message translates to:
  /// **'Role definitions'**
  String get configTransferEntitiesRole;

  /// No description provided for @configTransferEntitiesPaperPermission.
  ///
  /// In en, this message translates to:
  /// **'Paper permissions'**
  String get configTransferEntitiesPaperPermission;

  /// No description provided for @configTransferEntitiesDelegation.
  ///
  /// In en, this message translates to:
  /// **'Delegations'**
  String get configTransferEntitiesDelegation;

  /// No description provided for @configTransferEntitiesAccessRule.
  ///
  /// In en, this message translates to:
  /// **'Access rules'**
  String get configTransferEntitiesAccessRule;

  /// No description provided for @configTransferEntitiesRecurringPaper.
  ///
  /// In en, this message translates to:
  /// **'Recurring papers'**
  String get configTransferEntitiesRecurringPaper;

  /// No description provided for @configTransferEntitiesSavedFilter.
  ///
  /// In en, this message translates to:
  /// **'Saved filters'**
  String get configTransferEntitiesSavedFilter;

  /// No description provided for @configTransferEntity.
  ///
  /// In en, this message translates to:
  /// **'Setting'**
  String get configTransferEntity;

  /// No description provided for @configTransferExportAction.
  ///
  /// In en, this message translates to:
  /// **'Export configuration'**
  String get configTransferExportAction;

  /// No description provided for @configTransferExportBody.
  ///
  /// In en, this message translates to:
  /// **'Downloads one JSON file with every setting: factories, departments and their managers, cycles and their stages, document types with their fields and status lists, active accounts with their roles, factories, document types and permissions, the department budgets, the ETA tax codes, the role definitions with their capability bundles, the paper permissions each person holds, the live delegations, the manual access rules, the recurring papers, the saved filters, the outbound destinations (they land pending approval), the separation-of-duties rules and the notification quiet hours and mutes. It carries no passwords and no documents.'**
  String get configTransferExportBody;

  /// No description provided for @configTransferExportTitle.
  ///
  /// In en, this message translates to:
  /// **'Export'**
  String get configTransferExportTitle;

  /// No description provided for @canvasKindSign.
  ///
  /// In en, this message translates to:
  /// **'Signature'**
  String get canvasKindSign;

  /// No description provided for @canvasKindReview.
  ///
  /// In en, this message translates to:
  /// **'Review'**
  String get canvasKindReview;

  /// No description provided for @canvasOutcomeTrue.
  ///
  /// In en, this message translates to:
  /// **'If approved, goes to'**
  String get canvasOutcomeTrue;

  /// No description provided for @canvasOutcomeFalse.
  ///
  /// In en, this message translates to:
  /// **'If returned, goes to'**
  String get canvasOutcomeFalse;

  /// No description provided for @canvasPaper.
  ///
  /// In en, this message translates to:
  /// **'The paper this card raises'**
  String get canvasPaper;

  /// No description provided for @canvasChoosePaper.
  ///
  /// In en, this message translates to:
  /// **'Choose a paper'**
  String get canvasChoosePaper;

  /// No description provided for @canvasNoPapers.
  ///
  /// In en, this message translates to:
  /// **'You have not made a paper type yet, so there is nothing to raise.'**
  String get canvasNoPapers;

  /// No description provided for @canvasKindPaper.
  ///
  /// In en, this message translates to:
  /// **'Paper'**
  String get canvasKindPaper;

  /// No description provided for @canvasPaperUnusedSide.
  ///
  /// In en, this message translates to:
  /// **'This card came from a call-paper card: only the approved side is used, and the other line is left as it was drawn.'**
  String get canvasPaperUnusedSide;

  /// No description provided for @configTransferExported.
  ///
  /// In en, this message translates to:
  /// **'Configuration exported'**
  String get configTransferExported;

  /// No description provided for @configTransferExporting.
  ///
  /// In en, this message translates to:
  /// **'Exporting…'**
  String get configTransferExporting;

  /// No description provided for @configTransferHistoryEmpty.
  ///
  /// In en, this message translates to:
  /// **'No configuration file has been moved yet.'**
  String get configTransferHistoryEmpty;

  /// No description provided for @configTransferHistoryTitle.
  ///
  /// In en, this message translates to:
  /// **'Recent transfers'**
  String get configTransferHistoryTitle;

  /// No description provided for @configTransferImportBody.
  ///
  /// In en, this message translates to:
  /// **'Choose a configuration file. It is checked first: nothing is written until you confirm the change set it shows.'**
  String get configTransferImportBody;

  /// No description provided for @configTransferImportTitle.
  ///
  /// In en, this message translates to:
  /// **'Import'**
  String get configTransferImportTitle;

  /// No description provided for @configTransferKind.
  ///
  /// In en, this message translates to:
  /// **'Direction'**
  String get configTransferKind;

  /// No description provided for @configTransferKindsExport.
  ///
  /// In en, this message translates to:
  /// **'Export'**
  String get configTransferKindsExport;

  /// No description provided for @configTransferKindsImport.
  ///
  /// In en, this message translates to:
  /// **'Import'**
  String get configTransferKindsImport;

  /// No description provided for @configTransferNotJson.
  ///
  /// In en, this message translates to:
  /// **'That file is not JSON.'**
  String get configTransferNotJson;

  /// No description provided for @configTransferPreviewBody.
  ///
  /// In en, this message translates to:
  /// **'Nothing has been written yet. This is the change set the import would apply.'**
  String get configTransferPreviewBody;

  /// No description provided for @configTransferPreviewTitle.
  ///
  /// In en, this message translates to:
  /// **'What this import would change'**
  String get configTransferPreviewTitle;

  /// No description provided for @configTransferShowAll.
  ///
  /// In en, this message translates to:
  /// **'Show all ({count})'**
  String configTransferShowAll(Object count);

  /// No description provided for @configTransferShowLess.
  ///
  /// In en, this message translates to:
  /// **'Show fewer'**
  String get configTransferShowLess;

  /// No description provided for @configTransferSkipped.
  ///
  /// In en, this message translates to:
  /// **'Skipped'**
  String get configTransferSkipped;

  /// No description provided for @configTransferStatusesApplied.
  ///
  /// In en, this message translates to:
  /// **'Applied'**
  String get configTransferStatusesApplied;

  /// No description provided for @configTransferStatusesFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get configTransferStatusesFailed;

  /// No description provided for @configTransferStatusesPreview.
  ///
  /// In en, this message translates to:
  /// **'Preview'**
  String get configTransferStatusesPreview;

  /// No description provided for @configTransferSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Move the whole configuration, from document types and cycles to accounts, factories and budgets, as one file.'**
  String get configTransferSubtitle;

  /// No description provided for @configTransferTitle.
  ///
  /// In en, this message translates to:
  /// **'Configuration import and export'**
  String get configTransferTitle;

  /// No description provided for @configTransferUnchanged.
  ///
  /// In en, this message translates to:
  /// **'Unchanged'**
  String get configTransferUnchanged;

  /// No description provided for @configTransferUpdated.
  ///
  /// In en, this message translates to:
  /// **'Updated'**
  String get configTransferUpdated;

  /// No description provided for @configTransferWarningsTitle.
  ///
  /// In en, this message translates to:
  /// **'What was skipped, and why'**
  String get configTransferWarningsTitle;

  /// No description provided for @configTransferWhen.
  ///
  /// In en, this message translates to:
  /// **'When'**
  String get configTransferWhen;

  /// No description provided for @dashboardAvgByStage.
  ///
  /// In en, this message translates to:
  /// **'Avg approval time by stage'**
  String get dashboardAvgByStage;

  /// No description provided for @dashboardByDepartment.
  ///
  /// In en, this message translates to:
  /// **'By department'**
  String get dashboardByDepartment;

  /// No description provided for @dashboardByMonth.
  ///
  /// In en, this message translates to:
  /// **'Submitted per month'**
  String get dashboardByMonth;

  /// No description provided for @dashboardByType.
  ///
  /// In en, this message translates to:
  /// **'By document type'**
  String get dashboardByType;

  /// No description provided for @dashboardEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing to show yet.'**
  String get dashboardEmpty;

  /// No description provided for @dashboardExport.
  ///
  /// In en, this message translates to:
  /// **'Export'**
  String get dashboardExport;

  /// No description provided for @dashboardHoursValue.
  ///
  /// In en, this message translates to:
  /// **'{hours}h'**
  String dashboardHoursValue(Object hours);

  /// No description provided for @dashboardKpiAvgDecision.
  ///
  /// In en, this message translates to:
  /// **'Avg decision time'**
  String get dashboardKpiAvgDecision;

  /// No description provided for @dashboardKpiAvgDecisionNote.
  ///
  /// In en, this message translates to:
  /// **'per step, decided steps'**
  String get dashboardKpiAvgDecisionNote;

  /// No description provided for @dashboardKpiPending.
  ///
  /// In en, this message translates to:
  /// **'Waiting for a decision'**
  String get dashboardKpiPending;

  /// No description provided for @dashboardKpiPendingNote.
  ///
  /// In en, this message translates to:
  /// **'across all stages'**
  String get dashboardKpiPendingNote;

  /// No description provided for @dashboardKpiReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned rate'**
  String get dashboardKpiReturned;

  /// No description provided for @dashboardKpiReturnedNote.
  ///
  /// In en, this message translates to:
  /// **'of submitted documents'**
  String get dashboardKpiReturnedNote;

  /// No description provided for @dashboardKpiSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Submitted'**
  String get dashboardKpiSubmitted;

  /// No description provided for @dashboardKpiSubmittedNote.
  ///
  /// In en, this message translates to:
  /// **'last 6 months'**
  String get dashboardKpiSubmittedNote;

  /// No description provided for @dashboardKpiTotal.
  ///
  /// In en, this message translates to:
  /// **'Total documents'**
  String get dashboardKpiTotal;

  /// No description provided for @dashboardKpiTotalNote.
  ///
  /// In en, this message translates to:
  /// **'across your scope'**
  String get dashboardKpiTotalNote;

  /// No description provided for @dashboardLessThanHour.
  ///
  /// In en, this message translates to:
  /// **'<1h'**
  String get dashboardLessThanHour;

  /// No description provided for @dashboardMeasureAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get dashboardMeasureAmount;

  /// No description provided for @dashboardMeasureCount.
  ///
  /// In en, this message translates to:
  /// **'Count'**
  String get dashboardMeasureCount;

  /// No description provided for @dashboardPendingByStage.
  ///
  /// In en, this message translates to:
  /// **'Pending by stage'**
  String get dashboardPendingByStage;

  /// No description provided for @dashboardReturnedNote.
  ///
  /// In en, this message translates to:
  /// **'{returned} of {submitted} submitted documents were returned at least once.'**
  String dashboardReturnedNote(Object returned, Object submitted);

  /// No description provided for @dashboardReturnedRate.
  ///
  /// In en, this message translates to:
  /// **'Returned rate'**
  String get dashboardReturnedRate;

  /// No description provided for @dashboardStage.
  ///
  /// In en, this message translates to:
  /// **'Stage'**
  String get dashboardStage;

  /// No description provided for @dashboardSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Documents across your scope, aggregated every five minutes.'**
  String get dashboardSubtitle;

  /// No description provided for @delegationEmpty.
  ///
  /// In en, this message translates to:
  /// **'No delegations yet. Create one when a manager will be away.'**
  String get delegationEmpty;

  /// No description provided for @delegationWindow.
  ///
  /// In en, this message translates to:
  /// **'Period'**
  String get delegationWindow;

  /// No description provided for @detailActingOnBehalf.
  ///
  /// In en, this message translates to:
  /// **'Acting on behalf of {name}'**
  String detailActingOnBehalf(Object name);

  /// No description provided for @detailColumnsAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get detailColumnsAction;

  /// No description provided for @detailColumnsBy.
  ///
  /// In en, this message translates to:
  /// **'By'**
  String get detailColumnsBy;

  /// No description provided for @detailColumnsComment.
  ///
  /// In en, this message translates to:
  /// **'Comment'**
  String get detailColumnsComment;

  /// No description provided for @detailColumnsDecision.
  ///
  /// In en, this message translates to:
  /// **'Decision'**
  String get detailColumnsDecision;

  /// No description provided for @detailColumnsReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get detailColumnsReason;

  /// No description provided for @detailColumnsSignature.
  ///
  /// In en, this message translates to:
  /// **'Signature'**
  String get detailColumnsSignature;

  /// No description provided for @detailColumnsStage.
  ///
  /// In en, this message translates to:
  /// **'Stage'**
  String get detailColumnsStage;

  /// No description provided for @detailColumnsWhen.
  ///
  /// In en, this message translates to:
  /// **'When'**
  String get detailColumnsWhen;

  /// No description provided for @detailCreatedAt.
  ///
  /// In en, this message translates to:
  /// **'Created'**
  String get detailCreatedAt;

  /// No description provided for @detailCreatedBy.
  ///
  /// In en, this message translates to:
  /// **'Created by {name}'**
  String detailCreatedBy(Object name);

  /// No description provided for @detailDecisionApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get detailDecisionApproved;

  /// No description provided for @detailDecisionReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get detailDecisionReturned;

  /// No description provided for @detailHandoverEmpty.
  ///
  /// In en, this message translates to:
  /// **'No movements yet.'**
  String get detailHandoverEmpty;

  /// No description provided for @detailInStage.
  ///
  /// In en, this message translates to:
  /// **'At stage {step}: {role}'**
  String detailInStage(Object role, Object step);

  /// No description provided for @detailKindApprove.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get detailKindApprove;

  /// No description provided for @detailKindCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get detailKindCancel;

  /// No description provided for @detailKindPay.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get detailKindPay;

  /// No description provided for @detailKindPurchase.
  ///
  /// In en, this message translates to:
  /// **'Purchased'**
  String get detailKindPurchase;

  /// No description provided for @detailKindReceive.
  ///
  /// In en, this message translates to:
  /// **'Received'**
  String get detailKindReceive;

  /// No description provided for @detailKindRelay.
  ///
  /// In en, this message translates to:
  /// **'Relayed to creator'**
  String get detailKindRelay;

  /// No description provided for @detailKindReturn.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get detailKindReturn;

  /// No description provided for @detailKindSubmit.
  ///
  /// In en, this message translates to:
  /// **'Submitted'**
  String get detailKindSubmit;

  /// No description provided for @detailKindWithdraw.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn'**
  String get detailKindWithdraw;

  /// No description provided for @detailNameSep.
  ///
  /// In en, this message translates to:
  /// **', '**
  String get detailNameSep;

  /// No description provided for @detailNoHolder.
  ///
  /// In en, this message translates to:
  /// **'No one currently holds this role'**
  String get detailNoHolder;

  /// No description provided for @detailNotSigned.
  ///
  /// In en, this message translates to:
  /// **'No signature'**
  String get detailNotSigned;

  /// No description provided for @detailOnBehalfOf.
  ///
  /// In en, this message translates to:
  /// **'on behalf of {name}'**
  String detailOnBehalfOf(Object name);

  /// No description provided for @detailOverview.
  ///
  /// In en, this message translates to:
  /// **'Overview'**
  String get detailOverview;

  /// No description provided for @detailPaidAt.
  ///
  /// In en, this message translates to:
  /// **'Paid at'**
  String get detailPaidAt;

  /// No description provided for @detailPaidBy.
  ///
  /// In en, this message translates to:
  /// **'Paid by'**
  String get detailPaidBy;

  /// No description provided for @detailPendingDecision.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get detailPendingDecision;

  /// No description provided for @detailReturnDueAt.
  ///
  /// In en, this message translates to:
  /// **'Fix it and send it back by {date}.'**
  String detailReturnDueAt(Object date);

  /// No description provided for @detailReturnOverdue.
  ///
  /// In en, this message translates to:
  /// **'This paper was due back {hours} hours ago and is still with you.'**
  String detailReturnOverdue(Object hours);

  /// No description provided for @detailReturnedBanner.
  ///
  /// In en, this message translates to:
  /// **'Returned with this comment'**
  String get detailReturnedBanner;

  /// No description provided for @detailRevision.
  ///
  /// In en, this message translates to:
  /// **'Version {revision}'**
  String detailRevision(Object revision);

  /// No description provided for @detailSignature.
  ///
  /// In en, this message translates to:
  /// **'Signature'**
  String get detailSignature;

  /// No description provided for @detailStage.
  ///
  /// In en, this message translates to:
  /// **'Stage'**
  String get detailStage;

  /// No description provided for @detailStageDueAt.
  ///
  /// In en, this message translates to:
  /// **'Due {date}'**
  String detailStageDueAt(Object date);

  /// No description provided for @detailStageOverdue.
  ///
  /// In en, this message translates to:
  /// **'Past its date by {hours} hours'**
  String detailStageOverdue(Object hours);

  /// No description provided for @detailStatusList.
  ///
  /// In en, this message translates to:
  /// **'Where this paper stands'**
  String get detailStatusList;

  /// No description provided for @detailStatusNow.
  ///
  /// In en, this message translates to:
  /// **'Status now'**
  String get detailStatusNow;

  /// No description provided for @detailTabsAttachments.
  ///
  /// In en, this message translates to:
  /// **'Attachments'**
  String get detailTabsAttachments;

  /// No description provided for @detailTabsChat.
  ///
  /// In en, this message translates to:
  /// **'Chat'**
  String get detailTabsChat;

  /// No description provided for @detailTabsDetails.
  ///
  /// In en, this message translates to:
  /// **'Details'**
  String get detailTabsDetails;

  /// No description provided for @detailTabsFlow.
  ///
  /// In en, this message translates to:
  /// **'Flow'**
  String get detailTabsFlow;

  /// No description provided for @detailTabsHandover.
  ///
  /// In en, this message translates to:
  /// **'Handover'**
  String get detailTabsHandover;

  /// No description provided for @detailTabsTimeline.
  ///
  /// In en, this message translates to:
  /// **'Timeline'**
  String get detailTabsTimeline;

  /// No description provided for @detailTimelineEmpty.
  ///
  /// In en, this message translates to:
  /// **'No decisions yet.'**
  String get detailTimelineEmpty;

  /// No description provided for @detailWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting'**
  String get detailWaiting;

  /// No description provided for @detailWaitingFor.
  ///
  /// In en, this message translates to:
  /// **'Waiting for {names}'**
  String detailWaitingFor(Object names);

  /// No description provided for @detailWaitingRelay.
  ///
  /// In en, this message translates to:
  /// **'Waiting for Accounts Admin to relay this return to the creator.'**
  String get detailWaitingRelay;

  /// No description provided for @detailWithPeople.
  ///
  /// In en, this message translates to:
  /// **'With: {names}'**
  String detailWithPeople(Object names);

  /// No description provided for @docTypesCDV.
  ///
  /// In en, this message translates to:
  /// **'Cash Disbursement Voucher'**
  String get docTypesCDV;

  /// No description provided for @docTypesPCV.
  ///
  /// In en, this message translates to:
  /// **'Petty Cash Voucher'**
  String get docTypesPCV;

  /// No description provided for @docTypesPR.
  ///
  /// In en, this message translates to:
  /// **'Purchase Requisition'**
  String get docTypesPR;

  /// No description provided for @docadminAllowSelfPayment.
  ///
  /// In en, this message translates to:
  /// **'May the approver also pay?'**
  String get docadminAllowSelfPayment;

  /// No description provided for @docadminAllowSelfPaymentHint.
  ///
  /// In en, this message translates to:
  /// **'When off, someone who approved a stage cannot record the payment of the same document. The CFO, the GM or the Administrator sets this per document type.'**
  String get docadminAllowSelfPaymentHint;

  /// No description provided for @docadminAttachmentsNeededOne.
  ///
  /// In en, this message translates to:
  /// **'Attach at least {count} file before you submit.'**
  String docadminAttachmentsNeededOne(Object count);

  /// No description provided for @docadminAttachmentsNeededOther.
  ///
  /// In en, this message translates to:
  /// **'Attach at least {count} files before you submit.'**
  String docadminAttachmentsNeededOther(Object count);

  /// No description provided for @docadminDemo.
  ///
  /// In en, this message translates to:
  /// **'Demo, not a real form'**
  String get docadminDemo;

  /// No description provided for @docadminNeedsAttachmentsOne.
  ///
  /// In en, this message translates to:
  /// **'This type needs {count} attachment. Save the draft, attach the file on the document page, then submit.'**
  String docadminNeedsAttachmentsOne(Object count);

  /// No description provided for @docadminNeedsAttachmentsOther.
  ///
  /// In en, this message translates to:
  /// **'This type needs {count} attachments. Save the draft, attach the files on the document page, then submit.'**
  String docadminNeedsAttachmentsOther(Object count);

  /// No description provided for @docadminRequiresSignature.
  ///
  /// In en, this message translates to:
  /// **'Every approval needs a signature'**
  String get docadminRequiresSignature;

  /// No description provided for @docadminRequiresSignatureHint.
  ///
  /// In en, this message translates to:
  /// **'When on, every stage of the cycle asks its approver for a signature.'**
  String get docadminRequiresSignatureHint;

  /// No description provided for @docadminReturnAccountsAdmin.
  ///
  /// In en, this message translates to:
  /// **'Accounts Admin, then the writer'**
  String get docadminReturnAccountsAdmin;

  /// No description provided for @docadminReturnCreator.
  ///
  /// In en, this message translates to:
  /// **'The person who wrote it'**
  String get docadminReturnCreator;

  /// No description provided for @docadminReturnTo.
  ///
  /// In en, this message translates to:
  /// **'A return goes to'**
  String get docadminReturnTo;

  /// No description provided for @docadminStageSignature.
  ///
  /// In en, this message translates to:
  /// **'Signature needed'**
  String get docadminStageSignature;

  /// No description provided for @docadminStatusOrder.
  ///
  /// In en, this message translates to:
  /// **'Order'**
  String get docadminStatusOrder;

  /// No description provided for @docadminStatuses.
  ///
  /// In en, this message translates to:
  /// **'Status list everyone sees'**
  String get docadminStatuses;

  /// No description provided for @docadminStatusesHint.
  ///
  /// In en, this message translates to:
  /// **'Rename the statuses and put them in the order people read them. Every status stays in the list.'**
  String get docadminStatusesHint;

  /// No description provided for @documentsAllTitle.
  ///
  /// In en, this message translates to:
  /// **'All Documents'**
  String get documentsAllTitle;

  /// No description provided for @documentsChooseFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get documentsChooseFactory;

  /// No description provided for @documentsChooseType.
  ///
  /// In en, this message translates to:
  /// **'Document type'**
  String get documentsChooseType;

  /// No description provided for @documentsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No documents match these filters.'**
  String get documentsEmpty;

  /// No description provided for @documentsEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Create a document or change the filters.'**
  String get documentsEmptyHint;

  /// No description provided for @documentsFilterDeleted.
  ///
  /// In en, this message translates to:
  /// **'Filter deleted'**
  String get documentsFilterDeleted;

  /// No description provided for @documentsFilterName.
  ///
  /// In en, this message translates to:
  /// **'Filter name'**
  String get documentsFilterName;

  /// No description provided for @documentsFilterSaved.
  ///
  /// In en, this message translates to:
  /// **'Filter saved'**
  String get documentsFilterSaved;

  /// No description provided for @documentsFormCode.
  ///
  /// In en, this message translates to:
  /// **'Form {code}'**
  String documentsFormCode(Object code);

  /// No description provided for @documentsMineTitle.
  ///
  /// In en, this message translates to:
  /// **'My Documents'**
  String get documentsMineTitle;

  /// No description provided for @documentsNewTitle.
  ///
  /// In en, this message translates to:
  /// **'New Document'**
  String get documentsNewTitle;

  /// No description provided for @documentsNoTypes.
  ///
  /// In en, this message translates to:
  /// **'Your roles cannot create documents.'**
  String get documentsNoTypes;

  /// No description provided for @documentsSaveAndSubmit.
  ///
  /// In en, this message translates to:
  /// **'Save and submit'**
  String get documentsSaveAndSubmit;

  /// No description provided for @documentsSaveDraft.
  ///
  /// In en, this message translates to:
  /// **'Save draft'**
  String get documentsSaveDraft;

  /// No description provided for @documentsSaveFilter.
  ///
  /// In en, this message translates to:
  /// **'Save filter'**
  String get documentsSaveFilter;

  /// No description provided for @documentsSaveFilterTitle.
  ///
  /// In en, this message translates to:
  /// **'Save current filters'**
  String get documentsSaveFilterTitle;

  /// No description provided for @documentsSavedFilters.
  ///
  /// In en, this message translates to:
  /// **'Saved filters'**
  String get documentsSavedFilters;

  /// No description provided for @documentsSavedFiltersPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Apply a saved filter'**
  String get documentsSavedFiltersPlaceholder;

  /// No description provided for @documentsSearchPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Number or summary'**
  String get documentsSearchPlaceholder;

  /// No description provided for @documentsSortLabel.
  ///
  /// In en, this message translates to:
  /// **'Sort'**
  String get documentsSortLabel;

  /// No description provided for @documentsSortUpdated.
  ///
  /// In en, this message translates to:
  /// **'Recently updated'**
  String get documentsSortUpdated;

  /// No description provided for @documentsSortWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting longest'**
  String get documentsSortWaiting;

  /// No description provided for @errorsConflict.
  ///
  /// In en, this message translates to:
  /// **'This document changed while you were looking at it. Reloaded the latest version.'**
  String get errorsConflict;

  /// No description provided for @errorsDetailBulkNothing.
  ///
  /// In en, this message translates to:
  /// **'None of the selected papers could be approved.'**
  String get errorsDetailBulkNothing;

  /// No description provided for @errorsDetailHasParent.
  ///
  /// In en, this message translates to:
  /// **'This paper was raised by another paper and already carries its number. Withdraw it instead of deleting it.'**
  String get errorsDetailHasParent;

  /// No description provided for @errorsDetailNoApproval.
  ///
  /// In en, this message translates to:
  /// **'A cycle needs at least one approval stage.'**
  String get errorsDetailNoApproval;

  /// No description provided for @errorsDetailManagerUnset.
  ///
  /// In en, this message translates to:
  /// **'Stage {stage} would reach nobody: the creator’s department has no manager. Ask a GM or CFO to assign one.'**
  String errorsDetailManagerUnset(String stage);

  /// No description provided for @errorsDetailHolderRuleAmount.
  ///
  /// In en, this message translates to:
  /// **'Stage {stage} would reach nobody: the only holder cannot approve {amount} under the rule \"{rule}\". Ask a GM or CFO to review the rule or name another eligible holder.'**
  String errorsDetailHolderRuleAmount(String stage, String amount, String rule);

  /// No description provided for @errorsDetailHoldersRuleAmount.
  ///
  /// In en, this message translates to:
  /// **'Stage {stage} would reach nobody: none of the possible holders can approve {amount}. Blocking rules: {rule}. Ask a GM or CFO to review the rules or name another eligible holder.'**
  String errorsDetailHoldersRuleAmount(
    String stage,
    String amount,
    String rule,
  );

  /// No description provided for @errorsDetailHolderRule.
  ///
  /// In en, this message translates to:
  /// **'Stage {stage} would reach nobody: the only holder is blocked by the rule \"{rule}\". Ask a GM or CFO to review the rule or name another eligible holder.'**
  String errorsDetailHolderRule(String stage, String rule);

  /// No description provided for @errorsDetailHoldersRule.
  ///
  /// In en, this message translates to:
  /// **'Stage {stage} would reach nobody: none of the possible holders can approve this paper. Blocking rules: {rule}. Ask a GM or CFO to review the rules or name another eligible holder.'**
  String errorsDetailHoldersRule(String stage, String rule);

  /// No description provided for @errorsDetailHoldersIneligible.
  ///
  /// In en, this message translates to:
  /// **'Stage {stage} would reach nobody: none of the configured holders can approve this paper. Ask a GM or CFO to review who holds the stage.'**
  String errorsDetailHoldersIneligible(String stage);

  /// No description provided for @errorsDetailNoHolder.
  ///
  /// In en, this message translates to:
  /// **'Nobody would receive this stage. Set the department manager, or who holds the position at the factory, then send it again.'**
  String get errorsDetailNoHolder;

  /// No description provided for @errorsDetailNoType.
  ///
  /// In en, this message translates to:
  /// **'A stage is set to raise a paper but names no document type. A GM, the CFO or the Administrator can fix the cycle, then the stage moves.'**
  String get errorsDetailNoType;

  /// No description provided for @errorsDetailNotOpen.
  ///
  /// In en, this message translates to:
  /// **'This stage is no longer open on the paper, so nothing was recorded. Reload the paper and try again.'**
  String get errorsDetailNotOpen;

  /// No description provided for @errorsDetailNotYours.
  ///
  /// In en, this message translates to:
  /// **'This stage is not yours to decide: it belongs to another position on the cycle.'**
  String get errorsDetailNotYours;

  /// No description provided for @errorsDetailUnknownType.
  ///
  /// In en, this message translates to:
  /// **'A stage is set to raise a paper of a type that does not exist. A GM, the CFO or the Administrator can fix the cycle, then the stage moves.'**
  String get errorsDetailUnknownType;

  /// No description provided for @errorsFieldInvalid.
  ///
  /// In en, this message translates to:
  /// **'This value is not valid.'**
  String get errorsFieldInvalid;

  /// No description provided for @errorsFieldLength.
  ///
  /// In en, this message translates to:
  /// **'The length is out of range.'**
  String get errorsFieldLength;

  /// No description provided for @errorsFieldRequired.
  ///
  /// In en, this message translates to:
  /// **'This field is required.'**
  String get errorsFieldRequired;

  /// No description provided for @errorsForbidden.
  ///
  /// In en, this message translates to:
  /// **'You are not allowed to do that.'**
  String get errorsForbidden;

  /// No description provided for @errorsInternal.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong on our side.'**
  String get errorsInternal;

  /// No description provided for @errorsLocked.
  ///
  /// In en, this message translates to:
  /// **'Too many attempts. Try again later.'**
  String get errorsLocked;

  /// No description provided for @errorsNetwork.
  ///
  /// In en, this message translates to:
  /// **'Cannot reach the server.'**
  String get errorsNetwork;

  /// No description provided for @errorsNotFound.
  ///
  /// In en, this message translates to:
  /// **'This item was not found.'**
  String get errorsNotFound;

  /// No description provided for @errorsRateLimited.
  ///
  /// In en, this message translates to:
  /// **'Too many requests. Wait a moment.'**
  String get errorsRateLimited;

  /// No description provided for @errorsUnauthorized.
  ///
  /// In en, this message translates to:
  /// **'Your session ended. Sign in again.'**
  String get errorsUnauthorized;

  /// No description provided for @errorsUnknown.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong and the server did not say why. Nothing was saved; try again.'**
  String get errorsUnknown;

  /// No description provided for @errorsValidationFailed.
  ///
  /// In en, this message translates to:
  /// **'Some values were refused. Fix them and try again.'**
  String get errorsValidationFailed;

  /// No description provided for @flowAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get flowAmount;

  /// No description provided for @flowApprovedBy.
  ///
  /// In en, this message translates to:
  /// **'Approved by {name}'**
  String flowApprovedBy(Object name);

  /// No description provided for @flowApprovers.
  ///
  /// In en, this message translates to:
  /// **'Who has approved'**
  String get flowApprovers;

  /// No description provided for @flowDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get flowDate;

  /// No description provided for @flowDaysAtStage.
  ///
  /// In en, this message translates to:
  /// **'Days at this stage'**
  String get flowDaysAtStage;

  /// No description provided for @flowDaysInCycle.
  ///
  /// In en, this message translates to:
  /// **'Days in the cycle'**
  String get flowDaysInCycle;

  /// No description provided for @flowDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get flowDone;

  /// No description provided for @flowDotsLabel.
  ///
  /// In en, this message translates to:
  /// **'The path the paper has covered, stage by stage'**
  String get flowDotsLabel;

  /// No description provided for @flowEyebrow.
  ///
  /// In en, this message translates to:
  /// **'Where this paper is'**
  String get flowEyebrow;

  /// No description provided for @flowGraphLabel.
  ///
  /// In en, this message translates to:
  /// **'The stages as a network'**
  String get flowGraphLabel;

  /// No description provided for @flowMonth.
  ///
  /// In en, this message translates to:
  /// **'Month'**
  String get flowMonth;

  /// No description provided for @flowNeedsSignature.
  ///
  /// In en, this message translates to:
  /// **'Signature'**
  String get flowNeedsSignature;

  /// No description provided for @flowNoSection.
  ///
  /// In en, this message translates to:
  /// **'No section'**
  String get flowNoSection;

  /// No description provided for @flowNotReached.
  ///
  /// In en, this message translates to:
  /// **'Not reached yet'**
  String get flowNotReached;

  /// No description provided for @flowNumber.
  ///
  /// In en, this message translates to:
  /// **'Number'**
  String get flowNumber;

  /// No description provided for @flowOfTotal.
  ///
  /// In en, this message translates to:
  /// **'{done} of {total} stages'**
  String flowOfTotal(Object done, Object total);

  /// No description provided for @flowPaper.
  ///
  /// In en, this message translates to:
  /// **'Paper'**
  String get flowPaper;

  /// No description provided for @flowProjected.
  ///
  /// In en, this message translates to:
  /// **'Still to come'**
  String get flowProjected;

  /// No description provided for @flowReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get flowReturned;

  /// No description provided for @flowSection.
  ///
  /// In en, this message translates to:
  /// **'Section'**
  String get flowSection;

  /// No description provided for @flowStage.
  ///
  /// In en, this message translates to:
  /// **'Stage {n}'**
  String flowStage(Object n);

  /// No description provided for @flowStagesApproved.
  ///
  /// In en, this message translates to:
  /// **'Stages approved'**
  String get flowStagesApproved;

  /// No description provided for @flowTimelineLabel.
  ///
  /// In en, this message translates to:
  /// **'The paper walking its stages'**
  String get flowTimelineLabel;

  /// No description provided for @flowTitle.
  ///
  /// In en, this message translates to:
  /// **'The flow'**
  String get flowTitle;

  /// No description provided for @flowType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get flowType;

  /// No description provided for @flowViaAccounts.
  ///
  /// In en, this message translates to:
  /// **'Returns via Accounts'**
  String get flowViaAccounts;

  /// No description provided for @flowWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting here now'**
  String get flowWaiting;

  /// No description provided for @flowCycleTitle.
  ///
  /// In en, this message translates to:
  /// **'The cycle this paper walks'**
  String get flowCycleTitle;

  /// No description provided for @flowGraphCurrent.
  ///
  /// In en, this message translates to:
  /// **'Here now'**
  String get flowGraphCurrent;

  /// No description provided for @flowGraphCompleted.
  ///
  /// In en, this message translates to:
  /// **'Completed'**
  String get flowGraphCompleted;

  /// No description provided for @flowGraphUpcoming.
  ///
  /// In en, this message translates to:
  /// **'Still ahead'**
  String get flowGraphUpcoming;

  /// No description provided for @flowGraphNotTaken.
  ///
  /// In en, this message translates to:
  /// **'Branch not taken'**
  String get flowGraphNotTaken;

  /// No description provided for @flowGraphHint.
  ///
  /// In en, this message translates to:
  /// **'Drag to move the graph, pinch to zoom'**
  String get flowGraphHint;

  /// No description provided for @canvasFullscreen.
  ///
  /// In en, this message translates to:
  /// **'Full screen'**
  String get canvasFullscreen;

  /// No description provided for @canvasExitFullscreen.
  ///
  /// In en, this message translates to:
  /// **'Leave full screen'**
  String get canvasExitFullscreen;

  /// No description provided for @flowYear.
  ///
  /// In en, this message translates to:
  /// **'Year'**
  String get flowYear;

  /// No description provided for @formsCdvPayee.
  ///
  /// In en, this message translates to:
  /// **'Payee'**
  String get formsCdvPayee;

  /// No description provided for @formsCdvPaymentMethod.
  ///
  /// In en, this message translates to:
  /// **'Payment method'**
  String get formsCdvPaymentMethod;

  /// No description provided for @formsCdvPurpose.
  ///
  /// In en, this message translates to:
  /// **'Purpose'**
  String get formsCdvPurpose;

  /// No description provided for @formsOptionsCash.
  ///
  /// In en, this message translates to:
  /// **'Cash'**
  String get formsOptionsCash;

  /// No description provided for @formsOptionsCheque.
  ///
  /// In en, this message translates to:
  /// **'Cheque'**
  String get formsOptionsCheque;

  /// No description provided for @formsOptionsTransfer.
  ///
  /// In en, this message translates to:
  /// **'Bank transfer'**
  String get formsOptionsTransfer;

  /// No description provided for @formsPcvPayee.
  ///
  /// In en, this message translates to:
  /// **'Payee'**
  String get formsPcvPayee;

  /// No description provided for @formsPcvPurpose.
  ///
  /// In en, this message translates to:
  /// **'Purpose'**
  String get formsPcvPurpose;

  /// No description provided for @formsPrDescription.
  ///
  /// In en, this message translates to:
  /// **'What is needed'**
  String get formsPrDescription;

  /// No description provided for @formsPrJustification.
  ///
  /// In en, this message translates to:
  /// **'Justification'**
  String get formsPrJustification;

  /// No description provided for @formsPrRequiredBy.
  ///
  /// In en, this message translates to:
  /// **'Required by'**
  String get formsPrRequiredBy;

  /// No description provided for @granularActive.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get granularActive;

  /// No description provided for @granularActivitySubtitle.
  ///
  /// In en, this message translates to:
  /// **'What you did in the system. Only your own actions.'**
  String get granularActivitySubtitle;

  /// No description provided for @granularActivityTitle.
  ///
  /// In en, this message translates to:
  /// **'My activity'**
  String get granularActivityTitle;

  /// No description provided for @granularAllCompany.
  ///
  /// In en, this message translates to:
  /// **'Whole company'**
  String get granularAllCompany;

  /// No description provided for @granularAnnounce.
  ///
  /// In en, this message translates to:
  /// **'Announce'**
  String get granularAnnounce;

  /// No description provided for @granularAnnounceSubject.
  ///
  /// In en, this message translates to:
  /// **'Subject'**
  String get granularAnnounceSubject;

  /// No description provided for @granularAnnounceTitle.
  ///
  /// In en, this message translates to:
  /// **'Send an announcement'**
  String get granularAnnounceTitle;

  /// No description provided for @granularAnnounced.
  ///
  /// In en, this message translates to:
  /// **'Sent to {count} people'**
  String granularAnnounced(Object count);

  /// No description provided for @granularAudience.
  ///
  /// In en, this message translates to:
  /// **'Audience'**
  String get granularAudience;

  /// No description provided for @granularChoose.
  ///
  /// In en, this message translates to:
  /// **'Choose a person'**
  String get granularChoose;

  /// No description provided for @granularConfirmDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete {name}?'**
  String granularConfirmDelete(Object name);

  /// No description provided for @granularConfirmReactivate.
  ///
  /// In en, this message translates to:
  /// **'Reactivate {name}?'**
  String granularConfirmReactivate(Object name);

  /// No description provided for @granularConfirmReset.
  ///
  /// In en, this message translates to:
  /// **'Reset password for {name}?'**
  String granularConfirmReset(Object name);

  /// No description provided for @granularConfirmSessions.
  ///
  /// In en, this message translates to:
  /// **'End all sessions for {name}?'**
  String granularConfirmSessions(Object name);

  /// No description provided for @granularConfirmSuspend.
  ///
  /// In en, this message translates to:
  /// **'Suspend {name}?'**
  String granularConfirmSuspend(Object name);

  /// No description provided for @granularConfirmBodyDelete.
  ///
  /// In en, this message translates to:
  /// **'The account is removed for good, its sessions end now, and any claimed role is freed. This cannot be undone.'**
  String get granularConfirmBodyDelete;

  /// No description provided for @granularConfirmBodyReactivate.
  ///
  /// In en, this message translates to:
  /// **'They can sign in again.'**
  String get granularConfirmBodyReactivate;

  /// No description provided for @granularConfirmBodyReset.
  ///
  /// In en, this message translates to:
  /// **'A temporary password is shown once. Their sessions end now.'**
  String get granularConfirmBodyReset;

  /// No description provided for @granularConfirmBodySessions.
  ///
  /// In en, this message translates to:
  /// **'They are signed out everywhere and must sign in again.'**
  String get granularConfirmBodySessions;

  /// No description provided for @granularConfirmBodySuspend.
  ///
  /// In en, this message translates to:
  /// **'They cannot sign in until you reactivate the account. Their sessions end now.'**
  String get granularConfirmBodySuspend;

  /// No description provided for @granularDeleteAccount.
  ///
  /// In en, this message translates to:
  /// **'Delete account'**
  String get granularDeleteAccount;

  /// No description provided for @granularDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'The draft is removed for good.'**
  String get granularDeleteBody;

  /// No description provided for @granularDeleteDraft.
  ///
  /// In en, this message translates to:
  /// **'Delete draft'**
  String get granularDeleteDraft;

  /// No description provided for @granularDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete this draft?'**
  String get granularDeleteTitle;

  /// No description provided for @granularDeleted.
  ///
  /// In en, this message translates to:
  /// **'Draft deleted'**
  String get granularDeleted;

  /// No description provided for @granularDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get granularDone;

  /// No description provided for @granularDownloadAll.
  ///
  /// In en, this message translates to:
  /// **'Download all (zip)'**
  String get granularDownloadAll;

  /// No description provided for @granularEndSessions.
  ///
  /// In en, this message translates to:
  /// **'End sessions'**
  String get granularEndSessions;

  /// No description provided for @granularForward.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get granularForward;

  /// No description provided for @granularForwardBody.
  ///
  /// In en, this message translates to:
  /// **'The person can open and read this document. They get a notice. Nothing else changes.'**
  String get granularForwardBody;

  /// No description provided for @granularForwardTitle.
  ///
  /// In en, this message translates to:
  /// **'Share this document'**
  String get granularForwardTitle;

  /// No description provided for @granularForwarded.
  ///
  /// In en, this message translates to:
  /// **'Shared'**
  String get granularForwarded;

  /// No description provided for @granularGlassBody.
  ///
  /// In en, this message translates to:
  /// **'Open this document outside your normal scope. The reason is required, it is logged, and the CFO and GM are told at once.'**
  String get granularGlassBody;

  /// No description provided for @granularGlassOpen.
  ///
  /// In en, this message translates to:
  /// **'Open with emergency access'**
  String get granularGlassOpen;

  /// No description provided for @granularGlassOpened.
  ///
  /// In en, this message translates to:
  /// **'Emergency access logged'**
  String get granularGlassOpened;

  /// No description provided for @granularGlassTitle.
  ///
  /// In en, this message translates to:
  /// **'Emergency access'**
  String get granularGlassTitle;

  /// No description provided for @granularNote.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get granularNote;

  /// No description provided for @granularOnBehalf.
  ///
  /// In en, this message translates to:
  /// **'Create on behalf of (optional)'**
  String get granularOnBehalf;

  /// No description provided for @granularPerson.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get granularPerson;

  /// No description provided for @granularReactivate.
  ///
  /// In en, this message translates to:
  /// **'Reactivate'**
  String get granularReactivate;

  /// No description provided for @granularReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get granularReason;

  /// No description provided for @granularReasonHint.
  ///
  /// In en, this message translates to:
  /// **'At least 10 characters'**
  String get granularReasonHint;

  /// No description provided for @granularReassign.
  ///
  /// In en, this message translates to:
  /// **'Hand to colleague'**
  String get granularReassign;

  /// No description provided for @granularReassignBody.
  ///
  /// In en, this message translates to:
  /// **'Choose someone who can act on this step. They get a notice and the move is recorded.'**
  String get granularReassignBody;

  /// No description provided for @granularReassignTitle.
  ///
  /// In en, this message translates to:
  /// **'Hand this step to a colleague'**
  String get granularReassignTitle;

  /// No description provided for @granularReassigned.
  ///
  /// In en, this message translates to:
  /// **'Handed over'**
  String get granularReassigned;

  /// No description provided for @granularRemind.
  ///
  /// In en, this message translates to:
  /// **'Remind holders'**
  String get granularRemind;

  /// No description provided for @granularReminded.
  ///
  /// In en, this message translates to:
  /// **'Reminder sent to {count} people'**
  String granularReminded(Object count);

  /// No description provided for @granularRequestDelegation.
  ///
  /// In en, this message translates to:
  /// **'Ask for a delegation'**
  String get granularRequestDelegation;

  /// No description provided for @granularRequestDelegationBody.
  ///
  /// In en, this message translates to:
  /// **'The people who can set up delegations are told. Nothing is created until one of them does it.'**
  String get granularRequestDelegationBody;

  /// No description provided for @granularRequested.
  ///
  /// In en, this message translates to:
  /// **'Request sent'**
  String get granularRequested;

  /// No description provided for @granularResetPassword.
  ///
  /// In en, this message translates to:
  /// **'Reset password'**
  String get granularResetPassword;

  /// No description provided for @granularSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get granularSend;

  /// No description provided for @granularSuspend.
  ///
  /// In en, this message translates to:
  /// **'Suspend'**
  String get granularSuspend;

  /// No description provided for @granularSuspended.
  ///
  /// In en, this message translates to:
  /// **'Suspended'**
  String get granularSuspended;

  /// No description provided for @granularTempPasswordNote.
  ///
  /// In en, this message translates to:
  /// **'Give this to the person now. It is shown only once.'**
  String get granularTempPasswordNote;

  /// No description provided for @granularTempPasswordTitle.
  ///
  /// In en, this message translates to:
  /// **'Temporary password'**
  String get granularTempPasswordTitle;

  /// No description provided for @granularTransfer.
  ///
  /// In en, this message translates to:
  /// **'Hand over paper'**
  String get granularTransfer;

  /// No description provided for @granularTransferBody.
  ///
  /// In en, this message translates to:
  /// **'The person becomes the recorded holder and gets a notice.'**
  String get granularTransferBody;

  /// No description provided for @granularTransferTitle.
  ///
  /// In en, this message translates to:
  /// **'Hand over the paper original'**
  String get granularTransferTitle;

  /// No description provided for @granularTransferred.
  ///
  /// In en, this message translates to:
  /// **'Paper handed over'**
  String get granularTransferred;

  /// No description provided for @homeGreeting.
  ///
  /// In en, this message translates to:
  /// **'Hello, {name}'**
  String homeGreeting(Object name);

  /// No description provided for @homeNoSubmittedYet.
  ///
  /// In en, this message translates to:
  /// **'Nothing submitted yet, so there is no return rate to show.'**
  String get homeNoSubmittedYet;

  /// No description provided for @homeOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get homeOpen;

  /// No description provided for @inboxComposer.
  ///
  /// In en, this message translates to:
  /// **'Write a message'**
  String get inboxComposer;

  /// No description provided for @inboxEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'A conversation starts when a manager or admin messages you, or when you message your manager about a returned paper.'**
  String get inboxEmptyHint;

  /// No description provided for @inboxNew.
  ///
  /// In en, this message translates to:
  /// **'New conversation'**
  String get inboxNew;

  /// No description provided for @inboxNoMessages.
  ///
  /// In en, this message translates to:
  /// **'No messages yet'**
  String get inboxNoMessages;

  /// No description provided for @inboxPick.
  ///
  /// In en, this message translates to:
  /// **'Pick a conversation to read it.'**
  String get inboxPick;

  /// No description provided for @inboxSearch.
  ///
  /// In en, this message translates to:
  /// **'Search people or messages'**
  String get inboxSearch;

  /// No description provided for @inboxSearchPeople.
  ///
  /// In en, this message translates to:
  /// **'Search people'**
  String get inboxSearchPeople;

  /// No description provided for @inboxSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get inboxSend;

  /// No description provided for @inboxSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Direct messages with managers and admins about your documents.'**
  String get inboxSubtitle;

  /// No description provided for @inboxUnread.
  ///
  /// In en, this message translates to:
  /// **'{count} unread'**
  String inboxUnread(Object count);

  /// No description provided for @integrationsAttempt.
  ///
  /// In en, this message translates to:
  /// **'Attempt'**
  String get integrationsAttempt;

  /// No description provided for @integrationsBody.
  ///
  /// In en, this message translates to:
  /// **'Body template'**
  String get integrationsBody;

  /// No description provided for @integrationsCounts.
  ///
  /// In en, this message translates to:
  /// **'{endpoints} · {tokens} · {mappings}'**
  String integrationsCounts(Object endpoints, Object mappings, Object tokens);

  /// No description provided for @integrationsDirection.
  ///
  /// In en, this message translates to:
  /// **'Direction'**
  String get integrationsDirection;

  /// No description provided for @integrationsDirectionKindInbound.
  ///
  /// In en, this message translates to:
  /// **'Inbound'**
  String get integrationsDirectionKindInbound;

  /// No description provided for @integrationsDirectionKindOutbound.
  ///
  /// In en, this message translates to:
  /// **'Outbound'**
  String get integrationsDirectionKindOutbound;

  /// No description provided for @integrationsEndpoint.
  ///
  /// In en, this message translates to:
  /// **'Endpoint'**
  String get integrationsEndpoint;

  /// No description provided for @integrationsEndpointsOne.
  ///
  /// In en, this message translates to:
  /// **'{count} endpoint'**
  String integrationsEndpointsOne(Object count);

  /// No description provided for @integrationsEndpointsOther.
  ///
  /// In en, this message translates to:
  /// **'{count} endpoints'**
  String integrationsEndpointsOther(Object count);

  /// No description provided for @integrationsError.
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get integrationsError;

  /// No description provided for @integrationsEvent.
  ///
  /// In en, this message translates to:
  /// **'Event'**
  String get integrationsEvent;

  /// No description provided for @integrationsEventKindChangeStatus.
  ///
  /// In en, this message translates to:
  /// **'Changes a status'**
  String get integrationsEventKindChangeStatus;

  /// No description provided for @integrationsEventKindCreateDocument.
  ///
  /// In en, this message translates to:
  /// **'Creates a paper'**
  String get integrationsEventKindCreateDocument;

  /// No description provided for @integrationsEventKindStageApproved.
  ///
  /// In en, this message translates to:
  /// **'A stage was approved'**
  String get integrationsEventKindStageApproved;

  /// No description provided for @integrationsHasSecret.
  ///
  /// In en, this message translates to:
  /// **'Secret set'**
  String get integrationsHasSecret;

  /// No description provided for @integrationsInbound.
  ///
  /// In en, this message translates to:
  /// **'Inbound webhook'**
  String get integrationsInbound;

  /// No description provided for @integrationsIssueToken.
  ///
  /// In en, this message translates to:
  /// **'Issue a token'**
  String get integrationsIssueToken;

  /// No description provided for @integrationsLatency.
  ///
  /// In en, this message translates to:
  /// **'Latency'**
  String get integrationsLatency;

  /// No description provided for @integrationsList.
  ///
  /// In en, this message translates to:
  /// **'Integrations'**
  String get integrationsList;

  /// No description provided for @integrationsLog.
  ///
  /// In en, this message translates to:
  /// **'Integration log'**
  String get integrationsLog;

  /// No description provided for @integrationsLogSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Every call in both directions, with the real error. A dead call can be replayed.'**
  String get integrationsLogSubtitle;

  /// No description provided for @integrationsMappingsOne.
  ///
  /// In en, this message translates to:
  /// **'{count} mapping'**
  String integrationsMappingsOne(Object count);

  /// No description provided for @integrationsMappingsOther.
  ///
  /// In en, this message translates to:
  /// **'{count} mappings'**
  String integrationsMappingsOther(Object count);

  /// No description provided for @integrationsMethod.
  ///
  /// In en, this message translates to:
  /// **'Method'**
  String get integrationsMethod;

  /// No description provided for @integrationsNew.
  ///
  /// In en, this message translates to:
  /// **'New integration'**
  String get integrationsNew;

  /// No description provided for @integrationsNoCalls.
  ///
  /// In en, this message translates to:
  /// **'No calls yet.'**
  String get integrationsNoCalls;

  /// No description provided for @integrationsNode.
  ///
  /// In en, this message translates to:
  /// **'Stage that fires it'**
  String get integrationsNode;

  /// No description provided for @integrationsNodeAny.
  ///
  /// In en, this message translates to:
  /// **'Every stage'**
  String get integrationsNodeAny;

  /// No description provided for @integrationsNodeHint.
  ///
  /// In en, this message translates to:
  /// **'Leave empty to be told about every stage.'**
  String get integrationsNodeHint;

  /// No description provided for @integrationsNone.
  ///
  /// In en, this message translates to:
  /// **'No integrations yet.'**
  String get integrationsNone;

  /// No description provided for @integrationsOneNode.
  ///
  /// In en, this message translates to:
  /// **'One stage'**
  String get integrationsOneNode;

  /// No description provided for @integrationsOutbound.
  ///
  /// In en, this message translates to:
  /// **'Outbound calls'**
  String get integrationsOutbound;

  /// No description provided for @integrationsReplay.
  ///
  /// In en, this message translates to:
  /// **'Replay'**
  String get integrationsReplay;

  /// No description provided for @integrationsReplayed.
  ///
  /// In en, this message translates to:
  /// **'Queued again'**
  String get integrationsReplayed;

  /// No description provided for @integrationsRevoked.
  ///
  /// In en, this message translates to:
  /// **'Revoked'**
  String get integrationsRevoked;

  /// No description provided for @integrationsSecret.
  ///
  /// In en, this message translates to:
  /// **'Secret'**
  String get integrationsSecret;

  /// No description provided for @integrationsSecretHint.
  ///
  /// In en, this message translates to:
  /// **'Stored sealed, never shown again.'**
  String get integrationsSecretHint;

  /// No description provided for @integrationsStage.
  ///
  /// In en, this message translates to:
  /// **'Stage {n}'**
  String integrationsStage(Object n);

  /// No description provided for @integrationsStateKindDead.
  ///
  /// In en, this message translates to:
  /// **'Gave up'**
  String get integrationsStateKindDead;

  /// No description provided for @integrationsStateKindDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get integrationsStateKindDelivered;

  /// No description provided for @integrationsStateKindFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed, will retry'**
  String get integrationsStateKindFailed;

  /// No description provided for @integrationsStateKindPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get integrationsStateKindPending;

  /// No description provided for @integrationsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Connect Flow to the systems around it. Each one is configuration: an endpoint, a token, and what its payload becomes.'**
  String get integrationsSubtitle;

  /// No description provided for @integrationsTimeout.
  ///
  /// In en, this message translates to:
  /// **'Timeout (ms)'**
  String get integrationsTimeout;

  /// No description provided for @integrationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Integrations'**
  String get integrationsTitle;

  /// No description provided for @integrationsTokenHint.
  ///
  /// In en, this message translates to:
  /// **'The token is the credential in the webhook URL. It is shown once.'**
  String get integrationsTokenHint;

  /// No description provided for @integrationsTokenOnce.
  ///
  /// In en, this message translates to:
  /// **'Copy it now: it cannot be shown again.'**
  String get integrationsTokenOnce;

  /// No description provided for @integrationsTokensOne.
  ///
  /// In en, this message translates to:
  /// **'{count} token'**
  String integrationsTokensOne(Object count);

  /// No description provided for @integrationsTokensOther.
  ///
  /// In en, this message translates to:
  /// **'{count} tokens'**
  String integrationsTokensOther(Object count);

  /// No description provided for @integrationsUrl.
  ///
  /// In en, this message translates to:
  /// **'URL'**
  String get integrationsUrl;

  /// No description provided for @integrationsWhen.
  ///
  /// In en, this message translates to:
  /// **'When'**
  String get integrationsWhen;

  /// No description provided for @linksFrom.
  ///
  /// In en, this message translates to:
  /// **'This paper came from'**
  String get linksFrom;

  /// No description provided for @linksInformational.
  ///
  /// In en, this message translates to:
  /// **'Informational'**
  String get linksInformational;

  /// No description provided for @linksNoNumber.
  ///
  /// In en, this message translates to:
  /// **'No number yet'**
  String get linksNoNumber;

  /// No description provided for @linksProduced.
  ///
  /// In en, this message translates to:
  /// **'Papers raised from this one'**
  String get linksProduced;

  /// No description provided for @linksRequired.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get linksRequired;

  /// No description provided for @linksTitle.
  ///
  /// In en, this message translates to:
  /// **'Linked papers'**
  String get linksTitle;

  /// No description provided for @monitoringCurrencyNote.
  ///
  /// In en, this message translates to:
  /// **'Amounts are shown per currency and are never added together across currencies. A paper raised with no amount is counted in the paper count and left out of the money.'**
  String get monitoringCurrencyNote;

  /// No description provided for @monitoringDecision.
  ///
  /// In en, this message translates to:
  /// **'Average decision'**
  String get monitoringDecision;

  /// No description provided for @monitoringDecisionHint.
  ///
  /// In en, this message translates to:
  /// **'The average hours between a paper reaching this person and their decision on it.'**
  String get monitoringDecisionHint;

  /// No description provided for @monitoringDecisionHours.
  ///
  /// In en, this message translates to:
  /// **'{value} h'**
  String monitoringDecisionHours(Object value);

  /// No description provided for @monitoringDecisionMinutesFew.
  ///
  /// In en, this message translates to:
  /// **'{count} minutes'**
  String monitoringDecisionMinutesFew(Object count);

  /// No description provided for @monitoringDecisionMinutesMany.
  ///
  /// In en, this message translates to:
  /// **'{count} minutes'**
  String monitoringDecisionMinutesMany(Object count);

  /// No description provided for @monitoringDecisionMinutesOne.
  ///
  /// In en, this message translates to:
  /// **'{count} minute'**
  String monitoringDecisionMinutesOne(Object count);

  /// No description provided for @monitoringDecisionMinutesOther.
  ///
  /// In en, this message translates to:
  /// **'{count} minutes'**
  String monitoringDecisionMinutesOther(Object count);

  /// No description provided for @monitoringDecisionMinutesTwo.
  ///
  /// In en, this message translates to:
  /// **'{count} minutes'**
  String monitoringDecisionMinutesTwo(Object count);

  /// No description provided for @monitoringDecisionMinutesZero.
  ///
  /// In en, this message translates to:
  /// **'less than a minute'**
  String get monitoringDecisionMinutesZero;

  /// No description provided for @monitoringDefinitionsTitle.
  ///
  /// In en, this message translates to:
  /// **'What each column measures'**
  String get monitoringDefinitionsTitle;

  /// No description provided for @monitoringEmpty.
  ///
  /// In en, this message translates to:
  /// **'No papers for this year yet'**
  String get monitoringEmpty;

  /// No description provided for @monitoringEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Once papers are raised, each person\'s figures appear here.'**
  String get monitoringEmptyHint;

  /// No description provided for @monitoringLessThanMinute.
  ///
  /// In en, this message translates to:
  /// **'less than a minute'**
  String get monitoringLessThanMinute;

  /// No description provided for @monitoringNextYear.
  ///
  /// In en, this message translates to:
  /// **'Next year'**
  String get monitoringNextYear;

  /// No description provided for @monitoringNoAmount.
  ///
  /// In en, this message translates to:
  /// **'no amount'**
  String get monitoringNoAmount;

  /// No description provided for @monitoringNoDecision.
  ///
  /// In en, this message translates to:
  /// **'no decision yet'**
  String get monitoringNoDecision;

  /// No description provided for @monitoringOnlyActive.
  ///
  /// In en, this message translates to:
  /// **'Only people who raised a paper this year, or who are waiting on one, are listed.'**
  String get monitoringOnlyActive;

  /// No description provided for @monitoringPaid.
  ///
  /// In en, this message translates to:
  /// **'Spending'**
  String get monitoringPaid;

  /// No description provided for @monitoringPaidHint.
  ///
  /// In en, this message translates to:
  /// **'The papers this person raised that the treasury recorded as paid, so the money has left.'**
  String get monitoringPaidHint;

  /// No description provided for @monitoringPaperCountFew.
  ///
  /// In en, this message translates to:
  /// **'{count} papers'**
  String monitoringPaperCountFew(Object count);

  /// No description provided for @monitoringPaperCountMany.
  ///
  /// In en, this message translates to:
  /// **'{count} papers'**
  String monitoringPaperCountMany(Object count);

  /// No description provided for @monitoringPaperCountOne.
  ///
  /// In en, this message translates to:
  /// **'{count} paper'**
  String monitoringPaperCountOne(Object count);

  /// No description provided for @monitoringPaperCountOther.
  ///
  /// In en, this message translates to:
  /// **'{count} papers'**
  String monitoringPaperCountOther(Object count);

  /// No description provided for @monitoringPaperCountTwo.
  ///
  /// In en, this message translates to:
  /// **'{count} papers'**
  String monitoringPaperCountTwo(Object count);

  /// No description provided for @monitoringPaperCountZero.
  ///
  /// In en, this message translates to:
  /// **'no papers'**
  String get monitoringPaperCountZero;

  /// No description provided for @monitoringPerson.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get monitoringPerson;

  /// No description provided for @monitoringPreviousYear.
  ///
  /// In en, this message translates to:
  /// **'Previous year'**
  String get monitoringPreviousYear;

  /// No description provided for @monitoringPurchasing.
  ///
  /// In en, this message translates to:
  /// **'Purchasing'**
  String get monitoringPurchasing;

  /// No description provided for @monitoringPurchasingHint.
  ///
  /// In en, this message translates to:
  /// **'The papers this person raised whose cycle ends at purchasing and that reached that point or past it.'**
  String get monitoringPurchasingHint;

  /// No description provided for @monitoringRaised.
  ///
  /// In en, this message translates to:
  /// **'Papers raised'**
  String get monitoringRaised;

  /// No description provided for @monitoringRaisedHint.
  ///
  /// In en, this message translates to:
  /// **'The papers this person created that were submitted for approval. A draft is not counted yet.'**
  String get monitoringRaisedHint;

  /// No description provided for @monitoringSubtitle.
  ///
  /// In en, this message translates to:
  /// **'What each person raised, withdrew, spent and bought, read from the documents themselves.'**
  String get monitoringSubtitle;

  /// No description provided for @monitoringTitle.
  ///
  /// In en, this message translates to:
  /// **'Per-person monitoring'**
  String get monitoringTitle;

  /// No description provided for @monitoringWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting on them'**
  String get monitoringWaiting;

  /// No description provided for @monitoringWaitingHint.
  ///
  /// In en, this message translates to:
  /// **'Papers waiting for this person\'s decision right now.'**
  String get monitoringWaitingHint;

  /// No description provided for @monitoringWithdrawn.
  ///
  /// In en, this message translates to:
  /// **'Withdrawal'**
  String get monitoringWithdrawn;

  /// No description provided for @monitoringWithdrawnHint.
  ///
  /// In en, this message translates to:
  /// **'The papers this person withdrew (cancelled) before they were approved.'**
  String get monitoringWithdrawnHint;

  /// No description provided for @navAllDocuments.
  ///
  /// In en, this message translates to:
  /// **'All Documents'**
  String get navAllDocuments;

  /// No description provided for @navAutomation.
  ///
  /// In en, this message translates to:
  /// **'Automation'**
  String get navAutomation;

  /// No description provided for @navBudgets.
  ///
  /// In en, this message translates to:
  /// **'Budgets'**
  String get navBudgets;

  /// No description provided for @navCollapse.
  ///
  /// In en, this message translates to:
  /// **'Toggle navigation'**
  String get navCollapse;

  /// No description provided for @navConfigTransfer.
  ///
  /// In en, this message translates to:
  /// **'Configuration file'**
  String get navConfigTransfer;

  /// No description provided for @navCycles.
  ///
  /// In en, this message translates to:
  /// **'Approval cycles'**
  String get navCycles;

  /// No description provided for @navDashboards.
  ///
  /// In en, this message translates to:
  /// **'Dashboards'**
  String get navDashboards;

  /// No description provided for @navInbox.
  ///
  /// In en, this message translates to:
  /// **'Inbox'**
  String get navInbox;

  /// No description provided for @navIntegrations.
  ///
  /// In en, this message translates to:
  /// **'Integrations'**
  String get navIntegrations;

  /// No description provided for @navMonitoring.
  ///
  /// In en, this message translates to:
  /// **'Per-person monitoring'**
  String get navMonitoring;

  /// No description provided for @navMyActivity.
  ///
  /// In en, this message translates to:
  /// **'My activity'**
  String get navMyActivity;

  /// No description provided for @navMyDocuments.
  ///
  /// In en, this message translates to:
  /// **'My Documents'**
  String get navMyDocuments;

  /// No description provided for @navNew.
  ///
  /// In en, this message translates to:
  /// **'New'**
  String get navNew;

  /// No description provided for @navNewDocument.
  ///
  /// In en, this message translates to:
  /// **'New Document'**
  String get navNewDocument;

  /// No description provided for @navNotificationPrefs.
  ///
  /// In en, this message translates to:
  /// **'Notification preferences'**
  String get navNotificationPrefs;

  /// No description provided for @navPaperPermissions.
  ///
  /// In en, this message translates to:
  /// **'Paper permissions'**
  String get navPaperPermissions;

  /// No description provided for @navSearch.
  ///
  /// In en, this message translates to:
  /// **'Search by number or summary'**
  String get navSearch;

  /// No description provided for @notificationsEmpty.
  ///
  /// In en, this message translates to:
  /// **'You are all caught up.'**
  String get notificationsEmpty;

  /// No description provided for @notificationsEventsAccessGranted.
  ///
  /// In en, this message translates to:
  /// **'Your account access was updated. You can create: {types}'**
  String notificationsEventsAccessGranted(Object types);

  /// No description provided for @notificationsEventsAccessRequestApproved.
  ///
  /// In en, this message translates to:
  /// **'Your access request was approved. {note}'**
  String notificationsEventsAccessRequestApproved(Object note);

  /// No description provided for @notificationsEventsAccessRequestRejected.
  ///
  /// In en, this message translates to:
  /// **'Your access request was rejected. {note}'**
  String notificationsEventsAccessRequestRejected(Object note);

  /// No description provided for @notificationsEventsAccessRequestSubmitted.
  ///
  /// In en, this message translates to:
  /// **'{sender} asked for access'**
  String notificationsEventsAccessRequestSubmitted(Object sender);

  /// No description provided for @notificationsEventsAnnouncement.
  ///
  /// In en, this message translates to:
  /// **'{title}'**
  String notificationsEventsAnnouncement(Object title);

  /// No description provided for @notificationsEventsApproved.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was approved'**
  String notificationsEventsApproved(Object type);

  /// No description provided for @notificationsEventsAtPurchasing.
  ///
  /// In en, this message translates to:
  /// **'Your {type} reached Purchasing'**
  String notificationsEventsAtPurchasing(Object type);

  /// No description provided for @notificationsEventsAwaitingAction.
  ///
  /// In en, this message translates to:
  /// **'{type} is waiting for your action'**
  String notificationsEventsAwaitingAction(Object type);

  /// No description provided for @notificationsEventsBreakGlass.
  ///
  /// In en, this message translates to:
  /// **'Emergency access to a document: {reason}'**
  String notificationsEventsBreakGlass(Object reason);

  /// No description provided for @notificationsEventsCancelled.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was cancelled'**
  String notificationsEventsCancelled(Object type);

  /// No description provided for @notificationsEventsCycleCreated.
  ///
  /// In en, this message translates to:
  /// **'The approval cycle {name} was added'**
  String notificationsEventsCycleCreated(Object name);

  /// No description provided for @notificationsEventsDelegationRequested.
  ///
  /// In en, this message translates to:
  /// **'{from} asked for a delegation: {note}'**
  String notificationsEventsDelegationRequested(Object from, Object note);

  /// No description provided for @notificationsEventsDelegationStarted.
  ///
  /// In en, this message translates to:
  /// **'You were delegated approval authority until {endsAt}'**
  String notificationsEventsDelegationStarted(Object endsAt);

  /// No description provided for @notificationsEventsDmMessage.
  ///
  /// In en, this message translates to:
  /// **'{sender}: {excerpt}'**
  String notificationsEventsDmMessage(Object excerpt, Object sender);

  /// No description provided for @notificationsEventsDocumentCreated.
  ///
  /// In en, this message translates to:
  /// **'New {type} {number} started its route'**
  String notificationsEventsDocumentCreated(Object number, Object type);

  /// No description provided for @notificationsEventsDocumentForwarded.
  ///
  /// In en, this message translates to:
  /// **'A {type} was shared with you'**
  String notificationsEventsDocumentForwarded(Object type);

  /// No description provided for @notificationsEventsDocumentReassigned.
  ///
  /// In en, this message translates to:
  /// **'A {type} step was handed to you'**
  String notificationsEventsDocumentReassigned(Object type);

  /// No description provided for @notificationsEventsDraftCreatedForYou.
  ///
  /// In en, this message translates to:
  /// **'A {type} draft was created for you'**
  String notificationsEventsDraftCreatedForYou(Object type);

  /// No description provided for @notificationsEventsPaid.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was paid'**
  String notificationsEventsPaid(Object type);

  /// No description provided for @notificationsEventsPaperTransferred.
  ///
  /// In en, this message translates to:
  /// **'You now hold a paper original'**
  String get notificationsEventsPaperTransferred;

  /// No description provided for @notificationsEventsPurchased.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was purchased'**
  String notificationsEventsPurchased(Object type);

  /// No description provided for @notificationsEventsResubmitDueSoon.
  ///
  /// In en, this message translates to:
  /// **'Your returned {type} is due back on {due}'**
  String notificationsEventsResubmitDueSoon(Object due, Object type);

  /// No description provided for @notificationsEventsResubmitOverdue.
  ///
  /// In en, this message translates to:
  /// **'Your returned {type} was due back on {due} and is still with you'**
  String notificationsEventsResubmitOverdue(Object due, Object type);

  /// No description provided for @notificationsEventsReturnToRelay.
  ///
  /// In en, this message translates to:
  /// **'A returned {type} needs your relay'**
  String notificationsEventsReturnToRelay(Object type);

  /// No description provided for @notificationsEventsReturned.
  ///
  /// In en, this message translates to:
  /// **'Your {type} was returned'**
  String notificationsEventsReturned(Object type);

  /// No description provided for @notificationsEventsStepEscalated.
  ///
  /// In en, this message translates to:
  /// **'{type} has been stuck at stage {step} for {hours} hours'**
  String notificationsEventsStepEscalated(
    Object hours,
    Object step,
    Object type,
  );

  /// No description provided for @notificationsEventsStepReminder.
  ///
  /// In en, this message translates to:
  /// **'{type} has been waiting for you for {hours} hours'**
  String notificationsEventsStepReminder(Object hours, Object type);

  /// No description provided for @notificationsMarkAll.
  ///
  /// In en, this message translates to:
  /// **'Mark all as read'**
  String get notificationsMarkAll;

  /// No description provided for @notificationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get notificationsTitle;

  /// No description provided for @notifprefsEventAccessRequestApproved.
  ///
  /// In en, this message translates to:
  /// **'My access request approved'**
  String get notifprefsEventAccessRequestApproved;

  /// No description provided for @notifprefsEventAccessRequestRejected.
  ///
  /// In en, this message translates to:
  /// **'My access request rejected'**
  String get notifprefsEventAccessRequestRejected;

  /// No description provided for @notifprefsEventAccessRequestSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Access requests to answer'**
  String get notifprefsEventAccessRequestSubmitted;

  /// No description provided for @notifprefsEventCycleCreated.
  ///
  /// In en, this message translates to:
  /// **'New approval cycles'**
  String get notifprefsEventCycleCreated;

  /// No description provided for @notifprefsEventDocumentCreated.
  ///
  /// In en, this message translates to:
  /// **'New papers on my route'**
  String get notifprefsEventDocumentCreated;

  /// No description provided for @notifprefsEventResubmitDueSoon.
  ///
  /// In en, this message translates to:
  /// **'Reminder: my returned paper is due back'**
  String get notifprefsEventResubmitDueSoon;

  /// No description provided for @notifprefsEventResubmitOverdue.
  ///
  /// In en, this message translates to:
  /// **'My returned paper is past its date'**
  String get notifprefsEventResubmitOverdue;

  /// No description provided for @paperEditFor.
  ///
  /// In en, this message translates to:
  /// **'Paper rights for {name}'**
  String paperEditFor(Object name);

  /// No description provided for @paperFactories.
  ///
  /// In en, this message translates to:
  /// **'Factories'**
  String get paperFactories;

  /// No description provided for @paperHint.
  ///
  /// In en, this message translates to:
  /// **'A right belongs to the person, not to the role: one account can print in one factory and not in the other.'**
  String get paperHint;

  /// No description provided for @paperKindPapersCreate.
  ///
  /// In en, this message translates to:
  /// **'Create'**
  String get paperKindPapersCreate;

  /// No description provided for @paperKindPapersPrint.
  ///
  /// In en, this message translates to:
  /// **'Print'**
  String get paperKindPapersPrint;

  /// No description provided for @paperKindPapersReceive.
  ///
  /// In en, this message translates to:
  /// **'Receive'**
  String get paperKindPapersReceive;

  /// No description provided for @paperKindPapersSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get paperKindPapersSend;

  /// No description provided for @paperNoFactory.
  ///
  /// In en, this message translates to:
  /// **'Give the account a factory on the access screen first, then set its paper rights here.'**
  String get paperNoFactory;

  /// No description provided for @paperNoUsers.
  ///
  /// In en, this message translates to:
  /// **'No accounts yet.'**
  String get paperNoUsers;

  /// No description provided for @paperPerson.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get paperPerson;

  /// No description provided for @paperRights.
  ///
  /// In en, this message translates to:
  /// **'Rights'**
  String get paperRights;

  /// No description provided for @paperSendFrom.
  ///
  /// In en, this message translates to:
  /// **'Send from {code} to'**
  String paperSendFrom(Object code);

  /// No description provided for @paperSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Who may create, send, receive and print a paper, factory by factory. Finance manager, CFO, GM and Administrator.'**
  String get paperSubtitle;

  /// No description provided for @printAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get printAmount;

  /// No description provided for @printApprovals.
  ///
  /// In en, this message translates to:
  /// **'Approvals'**
  String get printApprovals;

  /// No description provided for @printAt.
  ///
  /// In en, this message translates to:
  /// **'At'**
  String get printAt;

  /// No description provided for @printBack.
  ///
  /// In en, this message translates to:
  /// **'Back to the paper'**
  String get printBack;

  /// No description provided for @printButton.
  ///
  /// In en, this message translates to:
  /// **'Print'**
  String get printButton;

  /// No description provided for @printCreatedAt.
  ///
  /// In en, this message translates to:
  /// **'Created'**
  String get printCreatedAt;

  /// No description provided for @printCreatedBy.
  ///
  /// In en, this message translates to:
  /// **'Created by'**
  String get printCreatedBy;

  /// No description provided for @printDecidedBy.
  ///
  /// In en, this message translates to:
  /// **'Decided by'**
  String get printDecidedBy;

  /// No description provided for @printDecision.
  ///
  /// In en, this message translates to:
  /// **'Decision'**
  String get printDecision;

  /// No description provided for @printDecisionKindApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get printDecisionKindApproved;

  /// No description provided for @printDecisionKindReceived.
  ///
  /// In en, this message translates to:
  /// **'Received'**
  String get printDecisionKindReceived;

  /// No description provided for @printDecisionKindReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get printDecisionKindReturned;

  /// No description provided for @printGenerated.
  ///
  /// In en, this message translates to:
  /// **'Generated by Flow'**
  String get printGenerated;

  /// No description provided for @printHard.
  ///
  /// In en, this message translates to:
  /// **'Print this page'**
  String get printHard;

  /// No description provided for @printHardDone.
  ///
  /// In en, this message translates to:
  /// **'Sent to the printer and recorded'**
  String get printHardDone;

  /// No description provided for @printNotAllowed.
  ///
  /// In en, this message translates to:
  /// **'Printing is not allowed for your account in this factory.'**
  String get printNotAllowed;

  /// No description provided for @printPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get printPending;

  /// No description provided for @printRecorded.
  ///
  /// In en, this message translates to:
  /// **'Every copy taken is recorded with your name.'**
  String get printRecorded;

  /// No description provided for @printRole.
  ///
  /// In en, this message translates to:
  /// **'Role'**
  String get printRole;

  /// No description provided for @printSignature.
  ///
  /// In en, this message translates to:
  /// **'Signature'**
  String get printSignature;

  /// No description provided for @printSoft.
  ///
  /// In en, this message translates to:
  /// **'Soft copy'**
  String get printSoft;

  /// No description provided for @printStage.
  ///
  /// In en, this message translates to:
  /// **'Stage'**
  String get printStage;

  /// No description provided for @printSummary.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get printSummary;

  /// No description provided for @printWhereSet.
  ///
  /// In en, this message translates to:
  /// **'Open Paper permissions'**
  String get printWhereSet;

  /// No description provided for @printWhoMayPrint.
  ///
  /// In en, this message translates to:
  /// **'Printing is granted to a person, per factory, on Paper permissions. The finance manager, the CFO, the GM and the Administrator set it there.'**
  String get printWhoMayPrint;

  /// No description provided for @receiptsBody.
  ///
  /// In en, this message translates to:
  /// **'Who opened this paper and when. The GM, the CFO and the finance team see each other’s receipts.'**
  String get receiptsBody;

  /// No description provided for @receiptsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No one in the leadership group has opened this paper yet.'**
  String get receiptsEmpty;

  /// No description provided for @receiptsFirst.
  ///
  /// In en, this message translates to:
  /// **'First opened {at}'**
  String receiptsFirst(Object at);

  /// No description provided for @receiptsLast.
  ///
  /// In en, this message translates to:
  /// **'Last opened {at}'**
  String receiptsLast(Object at);

  /// No description provided for @receiptsOpensOne.
  ///
  /// In en, this message translates to:
  /// **'Opened once'**
  String get receiptsOpensOne;

  /// No description provided for @receiptsOpensOther.
  ///
  /// In en, this message translates to:
  /// **'Opened {count} times'**
  String receiptsOpensOther(Object count);

  /// No description provided for @receiptsTitle.
  ///
  /// In en, this message translates to:
  /// **'Opened by'**
  String get receiptsTitle;

  /// No description provided for @registerActivationCode.
  ///
  /// In en, this message translates to:
  /// **'Setup code'**
  String get registerActivationCode;

  /// No description provided for @registerActivationCodeHint.
  ///
  /// In en, this message translates to:
  /// **'Shown once in the api logs on first run.'**
  String get registerActivationCodeHint;

  /// No description provided for @registerCodeWrong.
  ///
  /// In en, this message translates to:
  /// **'The setup code is missing or wrong.'**
  String get registerCodeWrong;

  /// No description provided for @registerConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm password'**
  String get registerConfirm;

  /// No description provided for @registerDepartment.
  ///
  /// In en, this message translates to:
  /// **'Department'**
  String get registerDepartment;

  /// No description provided for @registerDepartmentPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Pick your department'**
  String get registerDepartmentPlaceholder;

  /// No description provided for @registerDepartmentRequired.
  ///
  /// In en, this message translates to:
  /// **'Pick your department'**
  String get registerDepartmentRequired;

  /// No description provided for @registerExists.
  ///
  /// In en, this message translates to:
  /// **'An account with this email already exists.'**
  String get registerExists;

  /// No description provided for @registerFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get registerFactory;

  /// No description provided for @registerFactoryPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Pick the factory'**
  String get registerFactoryPlaceholder;

  /// No description provided for @registerFirstAdminNote.
  ///
  /// In en, this message translates to:
  /// **'This installation has no Administrator yet, so the role is set to Administrator. Enter the setup code the server printed on its first start.'**
  String get registerFirstAdminNote;

  /// No description provided for @registerHave.
  ///
  /// In en, this message translates to:
  /// **'Already have an account? Sign in'**
  String get registerHave;

  /// No description provided for @registerMismatch.
  ///
  /// In en, this message translates to:
  /// **'Passwords do not match.'**
  String get registerMismatch;

  /// No description provided for @registerNew.
  ///
  /// In en, this message translates to:
  /// **'New here? Create an account'**
  String get registerNew;

  /// No description provided for @registerNote.
  ///
  /// In en, this message translates to:
  /// **'A new account has no permissions. The finance manager gives you access afterwards.'**
  String get registerNote;

  /// No description provided for @registerPosition.
  ///
  /// In en, this message translates to:
  /// **'Position'**
  String get registerPosition;

  /// No description provided for @registerPositionRequired.
  ///
  /// In en, this message translates to:
  /// **'Enter your position'**
  String get registerPositionRequired;

  /// No description provided for @registerRole.
  ///
  /// In en, this message translates to:
  /// **'Role'**
  String get registerRole;

  /// No description provided for @registerRoleTaken.
  ///
  /// In en, this message translates to:
  /// **'This role was just claimed. Pick another one.'**
  String get registerRoleTaken;

  /// No description provided for @registerSubmit.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get registerSubmit;

  /// No description provided for @registerTitle.
  ///
  /// In en, this message translates to:
  /// **'Create your Flow account'**
  String get registerTitle;

  /// No description provided for @registerWeak.
  ///
  /// In en, this message translates to:
  /// **'Use at least 8 characters.'**
  String get registerWeak;

  /// No description provided for @rolesAccountant.
  ///
  /// In en, this message translates to:
  /// **'Accountant'**
  String get rolesAccountant;

  /// No description provided for @rolesAccountsAdmin.
  ///
  /// In en, this message translates to:
  /// **'Accounts Admin'**
  String get rolesAccountsAdmin;

  /// No description provided for @rolesAccountsManager.
  ///
  /// In en, this message translates to:
  /// **'Accounts Manager'**
  String get rolesAccountsManager;

  /// No description provided for @rolesAccountsSupervisor.
  ///
  /// In en, this message translates to:
  /// **'Accounts Supervisor'**
  String get rolesAccountsSupervisor;

  /// No description provided for @rolesAdministrator.
  ///
  /// In en, this message translates to:
  /// **'Administrator'**
  String get rolesAdministrator;

  /// No description provided for @rolesCfo.
  ///
  /// In en, this message translates to:
  /// **'CFO'**
  String get rolesCfo;

  /// No description provided for @rolesDeptManager.
  ///
  /// In en, this message translates to:
  /// **'Department Manager'**
  String get rolesDeptManager;

  /// No description provided for @rolesFactoryManager.
  ///
  /// In en, this message translates to:
  /// **'Factory Manager'**
  String get rolesFactoryManager;

  /// No description provided for @rolesFinanceManager.
  ///
  /// In en, this message translates to:
  /// **'Finance Manager'**
  String get rolesFinanceManager;

  /// No description provided for @rolesGm.
  ///
  /// In en, this message translates to:
  /// **'General Manager'**
  String get rolesGm;

  /// No description provided for @rolesPurchasingManager.
  ///
  /// In en, this message translates to:
  /// **'Purchasing Manager'**
  String get rolesPurchasingManager;

  /// No description provided for @rolesPurchasingOfficer.
  ///
  /// In en, this message translates to:
  /// **'Purchasing Officer'**
  String get rolesPurchasingOfficer;

  /// No description provided for @rolesStandardUser.
  ///
  /// In en, this message translates to:
  /// **'Standard User'**
  String get rolesStandardUser;

  /// No description provided for @rolesSystemAdmin.
  ///
  /// In en, this message translates to:
  /// **'System Admin'**
  String get rolesSystemAdmin;

  /// No description provided for @rolesTreasuryManager.
  ///
  /// In en, this message translates to:
  /// **'Treasury Manager'**
  String get rolesTreasuryManager;

  /// No description provided for @rolesTreasuryOfficer.
  ///
  /// In en, this message translates to:
  /// **'Treasury Officer'**
  String get rolesTreasuryOfficer;

  /// No description provided for @scopeShowingAll.
  ///
  /// In en, this message translates to:
  /// **'Showing every factory'**
  String get scopeShowingAll;

  /// No description provided for @scopeShowingFactory.
  ///
  /// In en, this message translates to:
  /// **'Showing {factory}'**
  String scopeShowingFactory(Object factory);

  /// No description provided for @settingsChooseFactory.
  ///
  /// In en, this message translates to:
  /// **'Choose a factory'**
  String get settingsChooseFactory;

  /// No description provided for @settingsCreateUserNeeds.
  ///
  /// In en, this message translates to:
  /// **'Needs a name, a valid email, a password of at least 8 characters, and at least one role.'**
  String get settingsCreateUserNeeds;

  /// No description provided for @settingsDepartmentManager.
  ///
  /// In en, this message translates to:
  /// **'Department manager'**
  String get settingsDepartmentManager;

  /// No description provided for @settingsDepartmentsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Each department has a manager, and that is who a stage of its papers reaches.'**
  String get settingsDepartmentsSubtitle;

  /// No description provided for @settingsDepartmentsTitle.
  ///
  /// In en, this message translates to:
  /// **'Departments'**
  String get settingsDepartmentsTitle;

  /// No description provided for @settingsEmail.
  ///
  /// In en, this message translates to:
  /// **'Email'**
  String get settingsEmail;

  /// No description provided for @settingsFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get settingsFactory;

  /// No description provided for @settingsNewDepartment.
  ///
  /// In en, this message translates to:
  /// **'New department'**
  String get settingsNewDepartment;

  /// No description provided for @settingsNoAccess.
  ///
  /// In en, this message translates to:
  /// **'Only the CFO or the Administrator can manage factories.'**
  String get settingsNoAccess;

  /// No description provided for @settingsNoAccessUsers.
  ///
  /// In en, this message translates to:
  /// **'Only the CFO, the GM or the Administrator can manage users and their roles.'**
  String get settingsNoAccessUsers;

  /// No description provided for @settingsNoDepartments.
  ///
  /// In en, this message translates to:
  /// **'No departments yet'**
  String get settingsNoDepartments;

  /// No description provided for @settingsNoManagerYet.
  ///
  /// In en, this message translates to:
  /// **'No manager yet'**
  String get settingsNoManagerYet;

  /// No description provided for @settingsUsersSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Choose which factories each person can work in.'**
  String get settingsUsersSubtitle;

  /// No description provided for @settingsUsersTitle.
  ///
  /// In en, this message translates to:
  /// **'Factory access'**
  String get settingsUsersTitle;

  /// No description provided for @statusAPPROVED.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get statusAPPROVED;

  /// No description provided for @statusATPURCHASING.
  ///
  /// In en, this message translates to:
  /// **'At purchasing'**
  String get statusATPURCHASING;

  /// No description provided for @statusCANCELLED.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get statusCANCELLED;

  /// No description provided for @statusDRAFT.
  ///
  /// In en, this message translates to:
  /// **'Draft'**
  String get statusDRAFT;

  /// No description provided for @statusINREVIEW.
  ///
  /// In en, this message translates to:
  /// **'In review'**
  String get statusINREVIEW;

  /// No description provided for @statusPAID.
  ///
  /// In en, this message translates to:
  /// **'Paid'**
  String get statusPAID;

  /// No description provided for @statusRETURNED.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get statusRETURNED;

  /// No description provided for @statusRETURNEDTOADMIN.
  ///
  /// In en, this message translates to:
  /// **'Returned to Accounts Admin'**
  String get statusRETURNEDTOADMIN;

  /// No description provided for @themeHint.
  ///
  /// In en, this message translates to:
  /// **'The look you see on every screen. It follows your account.'**
  String get themeHint;

  /// No description provided for @themeNameLight.
  ///
  /// In en, this message translates to:
  /// **'Studio'**
  String get themeNameLight;

  /// No description provided for @themeNameReference.
  ///
  /// In en, this message translates to:
  /// **'Paper'**
  String get themeNameReference;

  /// No description provided for @themeNoteLight.
  ///
  /// In en, this message translates to:
  /// **'The clean grey look the app started with.'**
  String get themeNoteLight;

  /// No description provided for @themeNoteReference.
  ///
  /// In en, this message translates to:
  /// **'Cream, ink and teal, with serif headings.'**
  String get themeNoteReference;

  /// No description provided for @themeSaved.
  ///
  /// In en, this message translates to:
  /// **'Theme saved'**
  String get themeSaved;

  /// No description provided for @themeTitle.
  ///
  /// In en, this message translates to:
  /// **'Theme'**
  String get themeTitle;

  /// No description provided for @topbarAllFactories.
  ///
  /// In en, this message translates to:
  /// **'All factories'**
  String get topbarAllFactories;

  /// No description provided for @topbarFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get topbarFactory;

  /// No description provided for @topbarLanguage.
  ///
  /// In en, this message translates to:
  /// **'Switch language'**
  String get topbarLanguage;

  /// No description provided for @topbarNotifications.
  ///
  /// In en, this message translates to:
  /// **'Notifications'**
  String get topbarNotifications;

  /// No description provided for @topbarSignOut.
  ///
  /// In en, this message translates to:
  /// **'Sign out'**
  String get topbarSignOut;

  /// No description provided for @trackingAfterGap.
  ///
  /// In en, this message translates to:
  /// **'after {waited}'**
  String trackingAfterGap(Object waited);

  /// No description provided for @trackingAtStage.
  ///
  /// In en, this message translates to:
  /// **'At stage {step}: {role}'**
  String trackingAtStage(Object role, Object step);

  /// No description provided for @trackingChooseFactory.
  ///
  /// In en, this message translates to:
  /// **'Choose a factory'**
  String get trackingChooseFactory;

  /// No description provided for @trackingConfirmReceipt.
  ///
  /// In en, this message translates to:
  /// **'Confirm receipt'**
  String get trackingConfirmReceipt;

  /// No description provided for @trackingDaysWaitedOne.
  ///
  /// In en, this message translates to:
  /// **'{count} day'**
  String trackingDaysWaitedOne(Object count);

  /// No description provided for @trackingDaysWaitedOther.
  ///
  /// In en, this message translates to:
  /// **'{count} days'**
  String trackingDaysWaitedOther(Object count);

  /// No description provided for @trackingFromFactory.
  ///
  /// In en, this message translates to:
  /// **'From {code}'**
  String trackingFromFactory(Object code);

  /// No description provided for @trackingHeldBy.
  ///
  /// In en, this message translates to:
  /// **'Held by {names}'**
  String trackingHeldBy(Object names);

  /// No description provided for @trackingHoursWaitedOne.
  ///
  /// In en, this message translates to:
  /// **'{count} hour'**
  String trackingHoursWaitedOne(Object count);

  /// No description provided for @trackingHoursWaitedOther.
  ///
  /// In en, this message translates to:
  /// **'{count} hours'**
  String trackingHoursWaitedOther(Object count);

  /// No description provided for @trackingInTransit.
  ///
  /// In en, this message translates to:
  /// **'On its way, not signed for yet'**
  String get trackingInTransit;

  /// No description provided for @trackingJustNow.
  ///
  /// In en, this message translates to:
  /// **'Just now'**
  String get trackingJustNow;

  /// No description provided for @trackingKindApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get trackingKindApproved;

  /// No description provided for @trackingKindArrived.
  ///
  /// In en, this message translates to:
  /// **'Reached the stage'**
  String get trackingKindArrived;

  /// No description provided for @trackingKindReceived.
  ///
  /// In en, this message translates to:
  /// **'Paper received'**
  String get trackingKindReceived;

  /// No description provided for @trackingKindRelay.
  ///
  /// In en, this message translates to:
  /// **'Relayed'**
  String get trackingKindRelay;

  /// No description provided for @trackingKindReturned.
  ///
  /// In en, this message translates to:
  /// **'Returned'**
  String get trackingKindReturned;

  /// No description provided for @trackingKindSubmit.
  ///
  /// In en, this message translates to:
  /// **'Submitted'**
  String get trackingKindSubmit;

  /// No description provided for @trackingKindWithdraw.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn'**
  String get trackingKindWithdraw;

  /// No description provided for @trackingMovementNote.
  ///
  /// In en, this message translates to:
  /// **'Note with the paper'**
  String get trackingMovementNote;

  /// No description provided for @trackingMovementReceived.
  ///
  /// In en, this message translates to:
  /// **'Receipt recorded'**
  String get trackingMovementReceived;

  /// No description provided for @trackingMovementSent.
  ///
  /// In en, this message translates to:
  /// **'The paper is on its way'**
  String get trackingMovementSent;

  /// No description provided for @trackingMovements.
  ///
  /// In en, this message translates to:
  /// **'The paper between factories'**
  String get trackingMovements;

  /// No description provided for @trackingNoMovements.
  ///
  /// In en, this message translates to:
  /// **'The paper has not left its factory yet.'**
  String get trackingNoMovements;

  /// No description provided for @trackingNobody.
  ///
  /// In en, this message translates to:
  /// **'No eligible holder found'**
  String get trackingNobody;

  /// No description provided for @trackingNumber.
  ///
  /// In en, this message translates to:
  /// **'Number'**
  String get trackingNumber;

  /// No description provided for @trackingPaperEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get trackingPaperEdit;

  /// No description provided for @trackingPaperFactory.
  ///
  /// In en, this message translates to:
  /// **'It belongs to the factory'**
  String get trackingPaperFactory;

  /// No description provided for @trackingPaperHolder.
  ///
  /// In en, this message translates to:
  /// **'Held by'**
  String get trackingPaperHolder;

  /// No description provided for @trackingPaperLocation.
  ///
  /// In en, this message translates to:
  /// **'The paper is at'**
  String get trackingPaperLocation;

  /// No description provided for @trackingPaperNone.
  ///
  /// In en, this message translates to:
  /// **'Nobody has recorded where the paper is.'**
  String get trackingPaperNone;

  /// No description provided for @trackingPaperRecord.
  ///
  /// In en, this message translates to:
  /// **'Record'**
  String get trackingPaperRecord;

  /// No description provided for @trackingPaperSaved.
  ///
  /// In en, this message translates to:
  /// **'Paper location saved'**
  String get trackingPaperSaved;

  /// No description provided for @trackingPaperTitle.
  ///
  /// In en, this message translates to:
  /// **'Where the paper is'**
  String get trackingPaperTitle;

  /// No description provided for @trackingPaperUpdated.
  ///
  /// In en, this message translates to:
  /// **'Updated by {name} · {at}'**
  String trackingPaperUpdated(Object at, Object name);

  /// No description provided for @trackingPapers.
  ///
  /// In en, this message translates to:
  /// **'Documents'**
  String get trackingPapers;

  /// No description provided for @trackingPerson.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get trackingPerson;

  /// No description provided for @trackingReceivedBy.
  ///
  /// In en, this message translates to:
  /// **'Received by {name} · {at}'**
  String trackingReceivedBy(Object at, Object name);

  /// No description provided for @trackingSendPaper.
  ///
  /// In en, this message translates to:
  /// **'Send the paper'**
  String get trackingSendPaper;

  /// No description provided for @trackingSendPaperBody.
  ///
  /// In en, this message translates to:
  /// **'The paper counts as on its way until someone at the other factory signs for it.'**
  String get trackingSendPaperBody;

  /// No description provided for @trackingSendPaperTitle.
  ///
  /// In en, this message translates to:
  /// **'Send the paper to another factory'**
  String get trackingSendPaperTitle;

  /// No description provided for @trackingSentBy.
  ///
  /// In en, this message translates to:
  /// **'Sent by {name} · {at}'**
  String trackingSentBy(Object at, Object name);

  /// No description provided for @trackingSinceFor.
  ///
  /// In en, this message translates to:
  /// **'For {waited}'**
  String trackingSinceFor(Object waited);

  /// No description provided for @trackingStage.
  ///
  /// In en, this message translates to:
  /// **'Stage'**
  String get trackingStage;

  /// No description provided for @trackingSummary.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get trackingSummary;

  /// No description provided for @trackingToFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get trackingToFactory;

  /// No description provided for @trackingTrailTitle.
  ///
  /// In en, this message translates to:
  /// **'Custody trail'**
  String get trackingTrailTitle;

  /// No description provided for @trackingWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting'**
  String get trackingWaiting;

  /// No description provided for @trackingWhereNow.
  ///
  /// In en, this message translates to:
  /// **'Where it is now'**
  String get trackingWhereNow;

  /// No description provided for @workflowsFULL9.
  ///
  /// In en, this message translates to:
  /// **'Full nine-stage approval'**
  String get workflowsFULL9;

  /// No description provided for @workflowsPR2.
  ///
  /// In en, this message translates to:
  /// **'Purchase requisition, two stages then purchasing'**
  String get workflowsPR2;

  /// No description provided for @paperEdit.
  ///
  /// In en, this message translates to:
  /// **'Set rights'**
  String get paperEdit;

  /// No description provided for @paperNone.
  ///
  /// In en, this message translates to:
  /// **'No rights'**
  String get paperNone;

  /// No description provided for @paperSaved.
  ///
  /// In en, this message translates to:
  /// **'Paper rights saved'**
  String get paperSaved;

  /// No description provided for @paperTitle.
  ///
  /// In en, this message translates to:
  /// **'Paper permissions'**
  String get paperTitle;

  /// No description provided for @attachmentsPickerUnavailable.
  ///
  /// In en, this message translates to:
  /// **'This device did not open a file picker, so the attachment cannot be chosen here. Add it from the web.'**
  String get attachmentsPickerUnavailable;

  /// No description provided for @accessTopRoleLocked.
  ///
  /// In en, this message translates to:
  /// **'Not granted here: {roles} are claimed at sign-up or given by the Administrator.'**
  String accessTopRoleLocked(Object roles);

  /// No description provided for @adminDescAccess.
  ///
  /// In en, this message translates to:
  /// **'Which papers and factories each account may use, and the department it files under.'**
  String get adminDescAccess;

  /// No description provided for @adminDescAccessRequests.
  ///
  /// In en, this message translates to:
  /// **'Requests from people who need access, waiting for someone to decide.'**
  String get adminDescAccessRequests;

  /// No description provided for @adminDescAudit.
  ///
  /// In en, this message translates to:
  /// **'Every change made in this installation, who made it and when.'**
  String get adminDescAudit;

  /// No description provided for @adminDescAutomation.
  ///
  /// In en, this message translates to:
  /// **'Workflows that act on a paper by themselves, and the record of every run.'**
  String get adminDescAutomation;

  /// No description provided for @adminDescConfigTransfer.
  ///
  /// In en, this message translates to:
  /// **'Take the whole configuration out as a file, or bring one back in.'**
  String get adminDescConfigTransfer;

  /// No description provided for @adminDescCycles.
  ///
  /// In en, this message translates to:
  /// **'The approval route for each paper: who decides at each stage, and the branches.'**
  String get adminDescCycles;

  /// No description provided for @adminDescDelegations.
  ///
  /// In en, this message translates to:
  /// **'Who acts for whom while someone is away, and for how long.'**
  String get adminDescDelegations;

  /// No description provided for @adminDescDocTypes.
  ///
  /// In en, this message translates to:
  /// **'The papers this factory runs on: their fields, attachments and who may raise them.'**
  String get adminDescDocTypes;

  /// No description provided for @adminDescFactories.
  ///
  /// In en, this message translates to:
  /// **'The factories, and the departments inside each one with their managers.'**
  String get adminDescFactories;

  /// No description provided for @adminDescIntegrations.
  ///
  /// In en, this message translates to:
  /// **'The systems outside Flow, the endpoints they call, their tokens and their call log.'**
  String get adminDescIntegrations;

  /// No description provided for @adminDescMyActivity.
  ///
  /// In en, this message translates to:
  /// **'Your own actions, in your own words, without the rest of the installation.'**
  String get adminDescMyActivity;

  /// No description provided for @adminDescPaperPermissions.
  ///
  /// In en, this message translates to:
  /// **'Who may create, send, receive and print a paper, factory by factory.'**
  String get adminDescPaperPermissions;

  /// No description provided for @adminDescUsers.
  ///
  /// In en, this message translates to:
  /// **'The people with an account here, their roles, and their sign-in state.'**
  String get adminDescUsers;

  /// No description provided for @adminSubtitle.
  ///
  /// In en, this message translates to:
  /// **'The screens that set this installation up: people and their access, factories, the papers the factory runs on, and what connects it to other systems.'**
  String get adminSubtitle;

  /// No description provided for @adminTitle.
  ///
  /// In en, this message translates to:
  /// **'Administration'**
  String get adminTitle;

  /// No description provided for @detailBranchSideFalse.
  ///
  /// In en, this message translates to:
  /// **'branch not taken'**
  String get detailBranchSideFalse;

  /// No description provided for @detailBranchSideTrue.
  ///
  /// In en, this message translates to:
  /// **'branch taken'**
  String get detailBranchSideTrue;

  /// No description provided for @navAdministration.
  ///
  /// In en, this message translates to:
  /// **'Administration'**
  String get navAdministration;

  /// No description provided for @navGroupAccount.
  ///
  /// In en, this message translates to:
  /// **'Your account'**
  String get navGroupAccount;

  /// No description provided for @navGroupAdministration.
  ///
  /// In en, this message translates to:
  /// **'Administration'**
  String get navGroupAdministration;

  /// No description provided for @navGroupInsight.
  ///
  /// In en, this message translates to:
  /// **'Insight'**
  String get navGroupInsight;

  /// No description provided for @navGroupWork.
  ///
  /// In en, this message translates to:
  /// **'Work'**
  String get navGroupWork;

  /// No description provided for @printSkipped.
  ///
  /// In en, this message translates to:
  /// **'skipped (branch)'**
  String get printSkipped;

  /// No description provided for @cycleBoardNote.
  ///
  /// In en, this message translates to:
  /// **'The cycle as it runs. Every stage, its branch and where each side leads — edit a card to change its holder, branch, quorum, raised papers and stage permissions, then save.'**
  String get cycleBoardNote;

  /// No description provided for @cycleNeedsSignature.
  ///
  /// In en, this message translates to:
  /// **'Needs a signature'**
  String get cycleNeedsSignature;

  /// No description provided for @integrationsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No connections yet.'**
  String get integrationsEmpty;

  /// No description provided for @integrationsPhoneNote.
  ///
  /// In en, this message translates to:
  /// **'The connections and what crossed them. Adding an endpoint or a mapping needs the web, so it stays there; replaying a failed call works here.'**
  String get integrationsPhoneNote;

  /// No description provided for @integrationsReceived.
  ///
  /// In en, this message translates to:
  /// **'What came back'**
  String get integrationsReceived;

  /// No description provided for @integrationsSent.
  ///
  /// In en, this message translates to:
  /// **'What it sent'**
  String get integrationsSent;

  /// No description provided for @integrationsStatePending.
  ///
  /// In en, this message translates to:
  /// **'Waiting'**
  String get integrationsStatePending;

  /// No description provided for @adminDescRules.
  ///
  /// In en, this message translates to:
  /// **'Every rule that decides who may do what, why a person was refused, and who changed a rule.'**
  String get adminDescRules;

  /// No description provided for @automationActionAssignStage.
  ///
  /// In en, this message translates to:
  /// **'Assign the stage holder'**
  String get automationActionAssignStage;

  /// No description provided for @automationActionCreatePaper.
  ///
  /// In en, this message translates to:
  /// **'Create a paper'**
  String get automationActionCreatePaper;

  /// No description provided for @automationActionDecide.
  ///
  /// In en, this message translates to:
  /// **'Approve or return'**
  String get automationActionDecide;

  /// No description provided for @automationActionNotify.
  ///
  /// In en, this message translates to:
  /// **'Notify people'**
  String get automationActionNotify;

  /// No description provided for @automationActionSetField.
  ///
  /// In en, this message translates to:
  /// **'Set a field'**
  String get automationActionSetField;

  /// No description provided for @automationActionStartWorkflow.
  ///
  /// In en, this message translates to:
  /// **'Start another workflow'**
  String get automationActionStartWorkflow;

  /// No description provided for @automationActionWebhook.
  ///
  /// In en, this message translates to:
  /// **'Call an outside system'**
  String get automationActionWebhook;

  /// No description provided for @automationAudienceCreator.
  ///
  /// In en, this message translates to:
  /// **'Whoever wrote the paper'**
  String get automationAudienceCreator;

  /// No description provided for @automationAudienceOwner.
  ///
  /// In en, this message translates to:
  /// **'Whoever is told when it fails'**
  String get automationAudienceOwner;

  /// No description provided for @automationAudienceRole.
  ///
  /// In en, this message translates to:
  /// **'A role'**
  String get automationAudienceRole;

  /// No description provided for @automationAudienceStepHolder.
  ///
  /// In en, this message translates to:
  /// **'Whoever holds the stage now'**
  String get automationAudienceStepHolder;

  /// No description provided for @automationAudienceUser.
  ///
  /// In en, this message translates to:
  /// **'One person'**
  String get automationAudienceUser;

  /// No description provided for @automationCanvasActionType.
  ///
  /// In en, this message translates to:
  /// **'What it does'**
  String get automationCanvasActionType;

  /// No description provided for @automationCanvasAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get automationCanvasAmount;

  /// No description provided for @automationCanvasApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get automationCanvasApprove;

  /// No description provided for @automationCanvasAudience.
  ///
  /// In en, this message translates to:
  /// **'Who'**
  String get automationCanvasAudience;

  /// No description provided for @automationCanvasBody.
  ///
  /// In en, this message translates to:
  /// **'Body'**
  String get automationCanvasBody;

  /// No description provided for @automationCanvasBodyAr.
  ///
  /// In en, this message translates to:
  /// **'Message in Arabic'**
  String get automationCanvasBodyAr;

  /// No description provided for @automationCanvasBodyEn.
  ///
  /// In en, this message translates to:
  /// **'Message in English'**
  String get automationCanvasBodyEn;

  /// No description provided for @automationCanvasComment.
  ///
  /// In en, this message translates to:
  /// **'Comment (needed for a return)'**
  String get automationCanvasComment;

  /// No description provided for @automationCanvasConditionOptional.
  ///
  /// In en, this message translates to:
  /// **'Optionally, only when this is true:'**
  String get automationCanvasConditionOptional;

  /// No description provided for @automationCanvasCreatedPaper.
  ///
  /// In en, this message translates to:
  /// **'The paper it created'**
  String get automationCanvasCreatedPaper;

  /// No description provided for @automationCanvasDailyAt.
  ///
  /// In en, this message translates to:
  /// **'Every day at'**
  String get automationCanvasDailyAt;

  /// No description provided for @automationCanvasDecideHint.
  ///
  /// In en, this message translates to:
  /// **'It goes through the same path a person uses: the account this workflow acts as needs the right, the decision is recorded, and the audit says it acted as the automation.'**
  String get automationCanvasDecideHint;

  /// No description provided for @automationCanvasDecision.
  ///
  /// In en, this message translates to:
  /// **'Decision'**
  String get automationCanvasDecision;

  /// No description provided for @automationCanvasDocumentType.
  ///
  /// In en, this message translates to:
  /// **'Document type'**
  String get automationCanvasDocumentType;

  /// No description provided for @setupCode.
  ///
  /// In en, this message translates to:
  /// **'Setup code'**
  String get setupCode;

  /// No description provided for @setupCodeHint.
  ///
  /// In en, this message translates to:
  /// **'The code the server printed on its first start.'**
  String get setupCodeHint;

  /// No description provided for @codeRequired.
  ///
  /// In en, this message translates to:
  /// **'Enter the setup code.'**
  String get codeRequired;

  /// No description provided for @adminDoorNote.
  ///
  /// In en, this message translates to:
  /// **'This form creates the administrator once. After that, every account is created by the administrator from inside Flow.'**
  String get adminDoorNote;

  /// No description provided for @adminExists.
  ///
  /// In en, this message translates to:
  /// **'The administrator account already exists. Ask the administrator to create an account for you.'**
  String get adminExists;

  /// No description provided for @regTitle.
  ///
  /// In en, this message translates to:
  /// **'Create the administrator account'**
  String get regTitle;

  /// No description provided for @regSubmit.
  ///
  /// In en, this message translates to:
  /// **'Create the administrator'**
  String get regSubmit;

  /// No description provided for @regNote.
  ///
  /// In en, this message translates to:
  /// **'Accounts are created by the administrator from inside Flow. This form exists once, for the account that makes the first administrator.'**
  String get regNote;

  /// No description provided for @newHere.
  ///
  /// In en, this message translates to:
  /// **'Set up this installation'**
  String get newHere;

  /// No description provided for @automationCanvasDraftOpen.
  ///
  /// In en, this message translates to:
  /// **'version {version} open as a draft'**
  String automationCanvasDraftOpen(Object version);

  /// No description provided for @automationCanvasEveryMinutes.
  ///
  /// In en, this message translates to:
  /// **'Every so many minutes'**
  String get automationCanvasEveryMinutes;

  /// No description provided for @automationCanvasField.
  ///
  /// In en, this message translates to:
  /// **'Field'**
  String get automationCanvasField;

  /// No description provided for @automationCanvasKindAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get automationCanvasKindAction;

  /// No description provided for @automationCanvasKindCondition.
  ///
  /// In en, this message translates to:
  /// **'Condition'**
  String get automationCanvasKindCondition;

  /// No description provided for @automationCanvasKindEnd.
  ///
  /// In en, this message translates to:
  /// **'End'**
  String get automationCanvasKindEnd;

  /// No description provided for @automationCanvasKindLoop.
  ///
  /// In en, this message translates to:
  /// **'Loop'**
  String get automationCanvasKindLoop;

  /// No description provided for @automationCanvasKindTrigger.
  ///
  /// In en, this message translates to:
  /// **'Trigger'**
  String get automationCanvasKindTrigger;

  /// No description provided for @automationCanvasKindWait.
  ///
  /// In en, this message translates to:
  /// **'Wait'**
  String get automationCanvasKindWait;

  /// No description provided for @automationCanvasKindHintAction.
  ///
  /// In en, this message translates to:
  /// **'One thing the run does: raise a paper, set a field, assign a stage, approve or return, call an outside system, or notify people.'**
  String get automationCanvasKindHintAction;

  /// No description provided for @automationCanvasKindHintCondition.
  ///
  /// In en, this message translates to:
  /// **'Two ways out: the side taken when it is true, and the side taken when it is not.'**
  String get automationCanvasKindHintCondition;

  /// No description provided for @automationCanvasKindHintEnd.
  ///
  /// In en, this message translates to:
  /// **'Where a path finishes.'**
  String get automationCanvasKindHintEnd;

  /// No description provided for @automationCanvasKindHintLoop.
  ///
  /// In en, this message translates to:
  /// **'Repeats the cards in its body, at most the number of times set on the card.'**
  String get automationCanvasKindHintLoop;

  /// No description provided for @automationCanvasKindHintTrigger.
  ///
  /// In en, this message translates to:
  /// **'One per workflow. It decides when a run starts.'**
  String get automationCanvasKindHintTrigger;

  /// No description provided for @automationCanvasKindHintWait.
  ///
  /// In en, this message translates to:
  /// **'The run stops here and carries on when the time comes, even across a restart.'**
  String get automationCanvasKindHintWait;

  /// No description provided for @automationCanvasLabelAr.
  ///
  /// In en, this message translates to:
  /// **'Card label in Arabic'**
  String get automationCanvasLabelAr;

  /// No description provided for @automationCanvasLabelEn.
  ///
  /// In en, this message translates to:
  /// **'Card label in English'**
  String get automationCanvasLabelEn;

  /// No description provided for @automationCanvasLoopHint.
  ///
  /// In en, this message translates to:
  /// **'The loop card is the limit. Join the last card of the body back to it, and join the loop card out for what happens after.'**
  String get automationCanvasLoopHint;

  /// No description provided for @automationCanvasLoopItems.
  ///
  /// In en, this message translates to:
  /// **'List to repeat over'**
  String get automationCanvasLoopItems;

  /// No description provided for @automationCanvasLoopItemsHint.
  ///
  /// In en, this message translates to:
  /// **'A field of the paper that holds a list, such as paper.field.lines.'**
  String get automationCanvasLoopItemsHint;

  /// No description provided for @automationCanvasLoopMax.
  ///
  /// In en, this message translates to:
  /// **'Most times it may repeat'**
  String get automationCanvasLoopMax;

  /// No description provided for @automationCanvasMethod.
  ///
  /// In en, this message translates to:
  /// **'Method'**
  String get automationCanvasMethod;

  /// No description provided for @automationCanvasMinutes.
  ///
  /// In en, this message translates to:
  /// **'Minutes'**
  String get automationCanvasMinutes;

  /// No description provided for @automationCanvasNeedsAttention.
  ///
  /// In en, this message translates to:
  /// **'Needs attention'**
  String get automationCanvasNeedsAttention;

  /// No description provided for @automationCanvasNeverPublished.
  ///
  /// In en, this message translates to:
  /// **'Never published'**
  String get automationCanvasNeverPublished;

  /// No description provided for @automationCanvasOnVersion.
  ///
  /// In en, this message translates to:
  /// **'Live on version {version}'**
  String automationCanvasOnVersion(Object version);

  /// No description provided for @automationCanvasPublish.
  ///
  /// In en, this message translates to:
  /// **'Publish'**
  String get automationCanvasPublish;

  /// No description provided for @automationCanvasPublishedVersion.
  ///
  /// In en, this message translates to:
  /// **'Published as version {version}'**
  String automationCanvasPublishedVersion(Object version);

  /// No description provided for @automationCanvasRefusals.
  ///
  /// In en, this message translates to:
  /// **'Why it cannot run yet'**
  String get automationCanvasRefusals;

  /// No description provided for @automationCanvasRefusedCount.
  ///
  /// In en, this message translates to:
  /// **'{count} refusals'**
  String automationCanvasRefusedCount(Object count);

  /// No description provided for @automationCanvasReturn.
  ///
  /// In en, this message translates to:
  /// **'Return'**
  String get automationCanvasReturn;

  /// No description provided for @automationCanvasRole.
  ///
  /// In en, this message translates to:
  /// **'Role'**
  String get automationCanvasRole;

  /// No description provided for @automationCanvasRoleHint.
  ///
  /// In en, this message translates to:
  /// **'The role whose first holder in the factory receives the stage.'**
  String get automationCanvasRoleHint;

  /// No description provided for @automationCanvasSaveDraft.
  ///
  /// In en, this message translates to:
  /// **'Save draft'**
  String get automationCanvasSaveDraft;

  /// No description provided for @automationCanvasScheduleKind.
  ///
  /// In en, this message translates to:
  /// **'How often'**
  String get automationCanvasScheduleKind;

  /// No description provided for @automationCanvasStatuses.
  ///
  /// In en, this message translates to:
  /// **'Statuses that count'**
  String get automationCanvasStatuses;

  /// No description provided for @automationCanvasStatusesHint.
  ///
  /// In en, this message translates to:
  /// **'The status codes of your document types, comma separated. Publishing refuses one that does not exist.'**
  String get automationCanvasStatusesHint;

  /// No description provided for @automationCanvasSubjectAr.
  ///
  /// In en, this message translates to:
  /// **'Subject in Arabic'**
  String get automationCanvasSubjectAr;

  /// No description provided for @automationCanvasSubjectEn.
  ///
  /// In en, this message translates to:
  /// **'Subject in English'**
  String get automationCanvasSubjectEn;

  /// No description provided for @automationCanvasSubmitIt.
  ///
  /// In en, this message translates to:
  /// **'Send it on in the same step'**
  String get automationCanvasSubmitIt;

  /// No description provided for @automationCanvasSubtitle.
  ///
  /// In en, this message translates to:
  /// **'The trigger, the conditions it checks, and what it does. Drag the cards, join them, and the arrows show which way a run travels.'**
  String get automationCanvasSubtitle;

  /// No description provided for @automationCanvasSummary.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get automationCanvasSummary;

  /// No description provided for @automationCanvasTarget.
  ///
  /// In en, this message translates to:
  /// **'Which paper'**
  String get automationCanvasTarget;

  /// No description provided for @automationCanvasTemplateHint.
  ///
  /// In en, this message translates to:
  /// **'Use «paper.amount» or «paper.field.key» to read the paper.'**
  String get automationCanvasTemplateHint;

  /// No description provided for @automationCanvasTime.
  ///
  /// In en, this message translates to:
  /// **'Time (HH:MM)'**
  String get automationCanvasTime;

  /// No description provided for @automationCanvasTimeout.
  ///
  /// In en, this message translates to:
  /// **'Timeout in milliseconds'**
  String get automationCanvasTimeout;

  /// No description provided for @automationCanvasTriggerPaper.
  ///
  /// In en, this message translates to:
  /// **'The paper that started it'**
  String get automationCanvasTriggerPaper;

  /// No description provided for @automationCanvasTriggerType.
  ///
  /// In en, this message translates to:
  /// **'What starts it'**
  String get automationCanvasTriggerType;

  /// No description provided for @automationCanvasUrl.
  ///
  /// In en, this message translates to:
  /// **'URL'**
  String get automationCanvasUrl;

  /// No description provided for @automationCanvasValue.
  ///
  /// In en, this message translates to:
  /// **'Value'**
  String get automationCanvasValue;

  /// No description provided for @automationCanvasValuesHint.
  ///
  /// In en, this message translates to:
  /// **'Values for the new paper. Anything in «braces» is read from the trigger.'**
  String get automationCanvasValuesHint;

  /// No description provided for @automationCanvasWaitAt.
  ///
  /// In en, this message translates to:
  /// **'Until (a date, or something in {braces})'**
  String automationCanvasWaitAt(Object braces);

  /// No description provided for @automationCanvasWaitDuration.
  ///
  /// In en, this message translates to:
  /// **'A length of time'**
  String get automationCanvasWaitDuration;

  /// No description provided for @automationCanvasWaitKind.
  ///
  /// In en, this message translates to:
  /// **'Wait for'**
  String get automationCanvasWaitKind;

  /// No description provided for @automationCanvasWaitSeconds.
  ///
  /// In en, this message translates to:
  /// **'Seconds'**
  String get automationCanvasWaitSeconds;

  /// No description provided for @automationCanvasWaitUntil.
  ///
  /// In en, this message translates to:
  /// **'Until a time'**
  String get automationCanvasWaitUntil;

  /// No description provided for @automationCanvasWholeWorkflow.
  ///
  /// In en, this message translates to:
  /// **'The workflow'**
  String get automationCanvasWholeWorkflow;

  /// No description provided for @automationCanvasWorkflowId.
  ///
  /// In en, this message translates to:
  /// **'Workflow id'**
  String get automationCanvasWorkflowId;

  /// No description provided for @automationCanvasWorkflowIdHint.
  ///
  /// In en, this message translates to:
  /// **'The id of another workflow this one starts.'**
  String get automationCanvasWorkflowIdHint;

  /// No description provided for @automationCompareContains.
  ///
  /// In en, this message translates to:
  /// **'contains'**
  String get automationCompareContains;

  /// No description provided for @automationCompareEmpty.
  ///
  /// In en, this message translates to:
  /// **'is empty'**
  String get automationCompareEmpty;

  /// No description provided for @automationCompareEq.
  ///
  /// In en, this message translates to:
  /// **'is'**
  String get automationCompareEq;

  /// No description provided for @automationCompareGt.
  ///
  /// In en, this message translates to:
  /// **'is more than'**
  String get automationCompareGt;

  /// No description provided for @automationCompareGte.
  ///
  /// In en, this message translates to:
  /// **'is at least'**
  String get automationCompareGte;

  /// No description provided for @automationCompareIn.
  ///
  /// In en, this message translates to:
  /// **'is one of'**
  String get automationCompareIn;

  /// No description provided for @automationCompareLt.
  ///
  /// In en, this message translates to:
  /// **'is less than'**
  String get automationCompareLt;

  /// No description provided for @automationCompareLte.
  ///
  /// In en, this message translates to:
  /// **'is at most'**
  String get automationCompareLte;

  /// No description provided for @automationCompareNeq.
  ///
  /// In en, this message translates to:
  /// **'is not'**
  String get automationCompareNeq;

  /// No description provided for @automationCompareNotEmpty.
  ///
  /// In en, this message translates to:
  /// **'is not empty'**
  String get automationCompareNotEmpty;

  /// No description provided for @automationFieldOwnField.
  ///
  /// In en, this message translates to:
  /// **'Field: {name}'**
  String automationFieldOwnField(Object name);

  /// No description provided for @automationFieldPaperAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get automationFieldPaperAmount;

  /// No description provided for @automationFieldPaperCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get automationFieldPaperCurrency;

  /// No description provided for @automationFieldPaperNumber.
  ///
  /// In en, this message translates to:
  /// **'Paper number'**
  String get automationFieldPaperNumber;

  /// No description provided for @automationFieldPaperStatus.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get automationFieldPaperStatus;

  /// No description provided for @automationFieldPaperStep.
  ///
  /// In en, this message translates to:
  /// **'Stage number'**
  String get automationFieldPaperStep;

  /// No description provided for @automationFieldPaperSummary.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get automationFieldPaperSummary;

  /// No description provided for @automationFieldPaperTypeCode.
  ///
  /// In en, this message translates to:
  /// **'Document type'**
  String get automationFieldPaperTypeCode;

  /// No description provided for @automationNodeKindAction.
  ///
  /// In en, this message translates to:
  /// **'Acts'**
  String get automationNodeKindAction;

  /// No description provided for @automationNodeKindCondition.
  ///
  /// In en, this message translates to:
  /// **'Checks'**
  String get automationNodeKindCondition;

  /// No description provided for @automationNodeKindEnd.
  ///
  /// In en, this message translates to:
  /// **'Ends'**
  String get automationNodeKindEnd;

  /// No description provided for @automationNodeKindLoop.
  ///
  /// In en, this message translates to:
  /// **'Repeats'**
  String get automationNodeKindLoop;

  /// No description provided for @automationNodeKindTrigger.
  ///
  /// In en, this message translates to:
  /// **'Starts'**
  String get automationNodeKindTrigger;

  /// No description provided for @automationNodeKindWait.
  ///
  /// In en, this message translates to:
  /// **'Waits'**
  String get automationNodeKindWait;

  /// No description provided for @automationRunStatusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get automationRunStatusCancelled;

  /// No description provided for @automationRunStatusFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get automationRunStatusFailed;

  /// No description provided for @automationRunStatusQueued.
  ///
  /// In en, this message translates to:
  /// **'Queued'**
  String get automationRunStatusQueued;

  /// No description provided for @automationRunStatusRunning.
  ///
  /// In en, this message translates to:
  /// **'Running'**
  String get automationRunStatusRunning;

  /// No description provided for @automationRunStatusSucceeded.
  ///
  /// In en, this message translates to:
  /// **'Succeeded'**
  String get automationRunStatusSucceeded;

  /// No description provided for @automationRunStatusWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting'**
  String get automationRunStatusWaiting;

  /// No description provided for @automationRunsActsAs.
  ///
  /// In en, this message translates to:
  /// **'Acts as'**
  String get automationRunsActsAs;

  /// No description provided for @automationRunsAnyStatus.
  ///
  /// In en, this message translates to:
  /// **'Any status'**
  String get automationRunsAnyStatus;

  /// No description provided for @automationRunsAnyWorkflow.
  ///
  /// In en, this message translates to:
  /// **'Any workflow'**
  String get automationRunsAnyWorkflow;

  /// No description provided for @automationRunsCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel this run'**
  String get automationRunsCancel;

  /// No description provided for @automationRunsCancelled.
  ///
  /// In en, this message translates to:
  /// **'The run was cancelled.'**
  String get automationRunsCancelled;

  /// No description provided for @automationRunsColumnsAttempt.
  ///
  /// In en, this message translates to:
  /// **'Attempt'**
  String get automationRunsColumnsAttempt;

  /// No description provided for @automationRunsColumnsBack.
  ///
  /// In en, this message translates to:
  /// **'Came back (raw)'**
  String get automationRunsColumnsBack;

  /// No description provided for @automationRunsColumnsError.
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get automationRunsColumnsError;

  /// No description provided for @automationRunsColumnsEvent.
  ///
  /// In en, this message translates to:
  /// **'Event'**
  String get automationRunsColumnsEvent;

  /// No description provided for @automationRunsColumnsKind.
  ///
  /// In en, this message translates to:
  /// **'Kind'**
  String get automationRunsColumnsKind;

  /// No description provided for @automationRunsColumnsNode.
  ///
  /// In en, this message translates to:
  /// **'Step'**
  String get automationRunsColumnsNode;

  /// No description provided for @automationRunsColumnsPaper.
  ///
  /// In en, this message translates to:
  /// **'Paper'**
  String get automationRunsColumnsPaper;

  /// No description provided for @automationRunsColumnsSent.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get automationRunsColumnsSent;

  /// No description provided for @automationRunsColumnsStarted.
  ///
  /// In en, this message translates to:
  /// **'Started'**
  String get automationRunsColumnsStarted;

  /// No description provided for @automationRunsColumnsTook.
  ///
  /// In en, this message translates to:
  /// **'Took'**
  String get automationRunsColumnsTook;

  /// No description provided for @automationRunsColumnsWhy.
  ///
  /// In en, this message translates to:
  /// **'Why'**
  String get automationRunsColumnsWhy;

  /// No description provided for @automationRunsColumnsWorkflow.
  ///
  /// In en, this message translates to:
  /// **'Workflow'**
  String get automationRunsColumnsWorkflow;

  /// No description provided for @automationRunsDetailTitle.
  ///
  /// In en, this message translates to:
  /// **'Run'**
  String get automationRunsDetailTitle;

  /// No description provided for @automationRunsDidNothing.
  ///
  /// In en, this message translates to:
  /// **'nothing sent'**
  String get automationRunsDidNothing;

  /// No description provided for @automationRunsDidRaisePaper.
  ///
  /// In en, this message translates to:
  /// **'raised a paper'**
  String get automationRunsDidRaisePaper;

  /// No description provided for @automationRunsDidStart.
  ///
  /// In en, this message translates to:
  /// **'started the run'**
  String get automationRunsDidStart;

  /// No description provided for @automationRunsDidWait.
  ///
  /// In en, this message translates to:
  /// **'waited until {until}'**
  String automationRunsDidWait(Object until);

  /// No description provided for @automationRunsDidWaitShort.
  ///
  /// In en, this message translates to:
  /// **'waited'**
  String get automationRunsDidWaitShort;

  /// No description provided for @automationRunsDraftPaper.
  ///
  /// In en, this message translates to:
  /// **'Draft paper'**
  String get automationRunsDraftPaper;

  /// No description provided for @automationRunsDurationMinutes.
  ///
  /// In en, this message translates to:
  /// **'{value} min'**
  String automationRunsDurationMinutes(Object value);

  /// No description provided for @automationRunsDurationMs.
  ///
  /// In en, this message translates to:
  /// **'{value} ms'**
  String automationRunsDurationMs(Object value);

  /// No description provided for @automationRunsDurationSeconds.
  ///
  /// In en, this message translates to:
  /// **'{value} s'**
  String automationRunsDurationSeconds(Object value);

  /// No description provided for @automationRunsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No run has happened yet.'**
  String get automationRunsEmpty;

  /// No description provided for @automationRunsLeftOut.
  ///
  /// In en, this message translates to:
  /// **'left out: {fields}'**
  String automationRunsLeftOut(Object fields);

  /// No description provided for @automationRunsLeftOutHint.
  ///
  /// In en, this message translates to:
  /// **'This field was not in the body because a rule hides it from the account the workflow acts as, or the run never held it. The step still ran.'**
  String get automationRunsLeftOutHint;

  /// No description provided for @automationRunsNoSteps.
  ///
  /// In en, this message translates to:
  /// **'No step has run yet.'**
  String get automationRunsNoSteps;

  /// No description provided for @automationRunsNodeGone.
  ///
  /// In en, this message translates to:
  /// **'A step that is no longer on the canvas'**
  String get automationRunsNodeGone;

  /// No description provided for @automationRunsOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get automationRunsOpen;

  /// No description provided for @automationRunsPapersRaised.
  ///
  /// In en, this message translates to:
  /// **'{count} papers'**
  String automationRunsPapersRaised(Object count);

  /// No description provided for @automationRunsReasonUnknown.
  ///
  /// In en, this message translates to:
  /// **'The engine did not say why.'**
  String get automationRunsReasonUnknown;

  /// No description provided for @automationRunsReplay.
  ///
  /// In en, this message translates to:
  /// **'Replay'**
  String get automationRunsReplay;

  /// No description provided for @automationRunsReplayed.
  ///
  /// In en, this message translates to:
  /// **'The step was queued again.'**
  String get automationRunsReplayed;

  /// No description provided for @automationRunsStep.
  ///
  /// In en, this message translates to:
  /// **'Step'**
  String get automationRunsStep;

  /// No description provided for @automationRunsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'What the automations actually did: every run, the step that failed and why, and what can be done about it.'**
  String get automationRunsSubtitle;

  /// No description provided for @automationRunsVerdictCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled. Nothing else will run.'**
  String get automationRunsVerdictCancelled;

  /// No description provided for @automationRunsVerdictCancelledBy.
  ///
  /// In en, this message translates to:
  /// **'Cancelled by {name}. Nothing else will run.'**
  String automationRunsVerdictCancelledBy(Object name);

  /// No description provided for @automationRunsVerdictFailed.
  ///
  /// In en, this message translates to:
  /// **'Stopped at {where}'**
  String automationRunsVerdictFailed(Object where);

  /// No description provided for @automationRunsVerdictReplay.
  ///
  /// In en, this message translates to:
  /// **'Replay that step to try again.'**
  String get automationRunsVerdictReplay;

  /// No description provided for @automationRunsVerdictRunning.
  ///
  /// In en, this message translates to:
  /// **'Running now.'**
  String get automationRunsVerdictRunning;

  /// No description provided for @automationRunsVerdictSucceeded.
  ///
  /// In en, this message translates to:
  /// **'Finished. Nothing is waiting on this run.'**
  String get automationRunsVerdictSucceeded;

  /// No description provided for @automationRunsVerdictWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting at {where}'**
  String automationRunsVerdictWaiting(Object where);

  /// No description provided for @automationRunsVerdictWaitingUntil.
  ///
  /// In en, this message translates to:
  /// **'until {until}.'**
  String automationRunsVerdictWaitingUntil(Object until);

  /// No description provided for @automationRunsWorkflowGone.
  ///
  /// In en, this message translates to:
  /// **'A workflow that is no longer there'**
  String get automationRunsWorkflowGone;

  /// No description provided for @automationStepStatusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get automationStepStatusCancelled;

  /// No description provided for @automationStepStatusDead.
  ///
  /// In en, this message translates to:
  /// **'Dead'**
  String get automationStepStatusDead;

  /// No description provided for @automationStepStatusFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get automationStepStatusFailed;

  /// No description provided for @automationStepStatusPending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get automationStepStatusPending;

  /// No description provided for @automationStepStatusRunning.
  ///
  /// In en, this message translates to:
  /// **'Running'**
  String get automationStepStatusRunning;

  /// No description provided for @automationStepStatusSkipped.
  ///
  /// In en, this message translates to:
  /// **'Skipped'**
  String get automationStepStatusSkipped;

  /// No description provided for @automationStepStatusSucceeded.
  ///
  /// In en, this message translates to:
  /// **'Succeeded'**
  String get automationStepStatusSucceeded;

  /// No description provided for @automationStepStatusWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting'**
  String get automationStepStatusWaiting;

  /// No description provided for @automationTabsBoard.
  ///
  /// In en, this message translates to:
  /// **'Board'**
  String get automationTabsBoard;

  /// No description provided for @automationTabsRuns.
  ///
  /// In en, this message translates to:
  /// **'Runs'**
  String get automationTabsRuns;

  /// No description provided for @automationTabsWorkflows.
  ///
  /// In en, this message translates to:
  /// **'Workflows'**
  String get automationTabsWorkflows;

  /// No description provided for @automationTriggerKindDeadlinePassed.
  ///
  /// In en, this message translates to:
  /// **'A deadline passes'**
  String get automationTriggerKindDeadlinePassed;

  /// No description provided for @automationTriggerKindFieldChanged.
  ///
  /// In en, this message translates to:
  /// **'A field changes'**
  String get automationTriggerKindFieldChanged;

  /// No description provided for @automationTriggerKindPaperCreated.
  ///
  /// In en, this message translates to:
  /// **'A paper is created'**
  String get automationTriggerKindPaperCreated;

  /// No description provided for @automationTriggerKindPaperStatus.
  ///
  /// In en, this message translates to:
  /// **'A paper reaches a status'**
  String get automationTriggerKindPaperStatus;

  /// No description provided for @automationTriggerKindPaperSubmitted.
  ///
  /// In en, this message translates to:
  /// **'A paper is submitted'**
  String get automationTriggerKindPaperSubmitted;

  /// No description provided for @automationTriggerKindSchedule.
  ///
  /// In en, this message translates to:
  /// **'A scheduled time'**
  String get automationTriggerKindSchedule;

  /// No description provided for @automationTriggerKindStageApproved.
  ///
  /// In en, this message translates to:
  /// **'A stage is approved'**
  String get automationTriggerKindStageApproved;

  /// No description provided for @automationTriggerKindStageReturned.
  ///
  /// In en, this message translates to:
  /// **'A stage is returned'**
  String get automationTriggerKindStageReturned;

  /// No description provided for @automationTriggerKindWebhook.
  ///
  /// In en, this message translates to:
  /// **'A webhook arrives'**
  String get automationTriggerKindWebhook;

  /// No description provided for @automationWorkflowsActingAccount.
  ///
  /// In en, this message translates to:
  /// **'Acts as'**
  String get automationWorkflowsActingAccount;

  /// No description provided for @automationWorkflowsActingHint.
  ///
  /// In en, this message translates to:
  /// **'The workflow acts as this account. Every grant, paper right and permission that account holds applies to it, and nothing more.'**
  String get automationWorkflowsActingHint;

  /// No description provided for @automationWorkflowsAllFactories.
  ///
  /// In en, this message translates to:
  /// **'All factories'**
  String get automationWorkflowsAllFactories;

  /// No description provided for @automationWorkflowsArchive.
  ///
  /// In en, this message translates to:
  /// **'Archive'**
  String get automationWorkflowsArchive;

  /// No description provided for @automationWorkflowsArchived.
  ///
  /// In en, this message translates to:
  /// **'Workflow archived'**
  String get automationWorkflowsArchived;

  /// No description provided for @automationWorkflowsCreate.
  ///
  /// In en, this message translates to:
  /// **'Create'**
  String get automationWorkflowsCreate;

  /// No description provided for @automationWorkflowsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No workflow yet'**
  String get automationWorkflowsEmpty;

  /// No description provided for @automationWorkflowsEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'A workflow starts with a trigger - a paper submitted, a stage approved, a webhook, a time - and then does something: raises a paper, sets a field, assigns a stage, approves or returns through the same path a person uses, calls an external system, or notifies people. Create one below, then build it on the canvas.'**
  String get automationWorkflowsEmptyBody;

  /// No description provided for @automationWorkflowsFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get automationWorkflowsFactory;

  /// No description provided for @automationWorkflowsFailedCount.
  ///
  /// In en, this message translates to:
  /// **'{count} failed'**
  String automationWorkflowsFailedCount(Object count);

  /// No description provided for @automationWorkflowsHealth.
  ///
  /// In en, this message translates to:
  /// **'Health'**
  String get automationWorkflowsHealth;

  /// No description provided for @automationWorkflowsHealthy.
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get automationWorkflowsHealthy;

  /// No description provided for @automationWorkflowsName.
  ///
  /// In en, this message translates to:
  /// **'Workflow'**
  String get automationWorkflowsName;

  /// No description provided for @automationWorkflowsNameAr.
  ///
  /// In en, this message translates to:
  /// **'Name in Arabic'**
  String get automationWorkflowsNameAr;

  /// No description provided for @automationWorkflowsNameEn.
  ///
  /// In en, this message translates to:
  /// **'Name in English'**
  String get automationWorkflowsNameEn;

  /// No description provided for @automationWorkflowsNeverPublished.
  ///
  /// In en, this message translates to:
  /// **'Not published'**
  String get automationWorkflowsNeverPublished;

  /// No description provided for @automationWorkflowsNew.
  ///
  /// In en, this message translates to:
  /// **'New workflow'**
  String get automationWorkflowsNew;

  /// No description provided for @automationWorkflowsOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get automationWorkflowsOpen;

  /// No description provided for @automationWorkflowsOverviewDead.
  ///
  /// In en, this message translates to:
  /// **'{count} steps gave up'**
  String automationWorkflowsOverviewDead(Object count);

  /// No description provided for @automationWorkflowsOverviewLive.
  ///
  /// In en, this message translates to:
  /// **'{count} live'**
  String automationWorkflowsOverviewLive(Object count);

  /// No description provided for @automationWorkflowsOverviewRuns.
  ///
  /// In en, this message translates to:
  /// **'{count} runs today'**
  String automationWorkflowsOverviewRuns(Object count);

  /// No description provided for @automationWorkflowsOverviewWorkflows.
  ///
  /// In en, this message translates to:
  /// **'{count} workflows'**
  String automationWorkflowsOverviewWorkflows(Object count);

  /// No description provided for @automationWorkflowsOwner.
  ///
  /// In en, this message translates to:
  /// **'Who is told when it fails'**
  String get automationWorkflowsOwner;

  /// No description provided for @automationWorkflowsPause.
  ///
  /// In en, this message translates to:
  /// **'Pause'**
  String get automationWorkflowsPause;

  /// No description provided for @automationWorkflowsPaused.
  ///
  /// In en, this message translates to:
  /// **'Workflow paused'**
  String get automationWorkflowsPaused;

  /// No description provided for @automationWorkflowsPublish.
  ///
  /// In en, this message translates to:
  /// **'Publish'**
  String get automationWorkflowsPublish;

  /// No description provided for @automationWorkflowsPublished.
  ///
  /// In en, this message translates to:
  /// **'Workflow published'**
  String get automationWorkflowsPublished;

  /// No description provided for @automationWorkflowsResume.
  ///
  /// In en, this message translates to:
  /// **'Resume'**
  String get automationWorkflowsResume;

  /// No description provided for @automationWorkflowsResumed.
  ///
  /// In en, this message translates to:
  /// **'Workflow resumed'**
  String get automationWorkflowsResumed;

  /// No description provided for @automationWorkflowsRuns24h.
  ///
  /// In en, this message translates to:
  /// **'Runs today'**
  String get automationWorkflowsRuns24h;

  /// No description provided for @automationWorkflowsStateDraft.
  ///
  /// In en, this message translates to:
  /// **'Draft'**
  String get automationWorkflowsStateDraft;

  /// No description provided for @automationWorkflowsStateLive.
  ///
  /// In en, this message translates to:
  /// **'Live'**
  String get automationWorkflowsStateLive;

  /// No description provided for @automationWorkflowsStatePaused.
  ///
  /// In en, this message translates to:
  /// **'Paused'**
  String get automationWorkflowsStatePaused;

  /// No description provided for @automationWorkflowsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'What runs by itself: one trigger, the conditions it checks, and what it does. A workflow is configuration - no code, and nothing about your document types written into it.'**
  String get automationWorkflowsSubtitle;

  /// No description provided for @automationWorkflowsTitle.
  ///
  /// In en, this message translates to:
  /// **'Workflows'**
  String get automationWorkflowsTitle;

  /// No description provided for @automationWorkflowsTrigger.
  ///
  /// In en, this message translates to:
  /// **'Trigger'**
  String get automationWorkflowsTrigger;

  /// No description provided for @automationWorkflowsVersion.
  ///
  /// In en, this message translates to:
  /// **'Version'**
  String get automationWorkflowsVersion;

  /// No description provided for @commonBack.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get commonBack;

  /// No description provided for @commonEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get commonEdit;

  /// No description provided for @detailOrAnyoneGranted.
  ///
  /// In en, this message translates to:
  /// **', or anyone granted this stage'**
  String get detailOrAnyoneGranted;

  /// No description provided for @errorsDetailAccountUnknown.
  ///
  /// In en, this message translates to:
  /// **'An account this workflow names does not exist.'**
  String get errorsDetailAccountUnknown;

  /// No description provided for @errorsDetailActingAccountNotAllowed.
  ///
  /// In en, this message translates to:
  /// **'The account this workflow acts as no longer holds what this step needs. Grant it, or point the workflow at another account.'**
  String get errorsDetailActingAccountNotAllowed;

  /// No description provided for @errorsDetailActingAccountUnavailable.
  ///
  /// In en, this message translates to:
  /// **'The account this workflow acts as is disabled, suspended, or waiting to change its password, so the step stopped.'**
  String get errorsDetailActingAccountUnavailable;

  /// No description provided for @errorsDetailActionUnknown.
  ///
  /// In en, this message translates to:
  /// **'A card is set to do something that is not configured.'**
  String get errorsDetailActionUnknown;

  /// No description provided for @errorsDetailAssignmentRefused.
  ///
  /// In en, this message translates to:
  /// **'The stage could not be assigned: the account this workflow acts as cannot hand it over, or that person cannot hold it.'**
  String get errorsDetailAssignmentRefused;

  /// No description provided for @errorsDetailAttemptExhausted.
  ///
  /// In en, this message translates to:
  /// **'Every attempt failed, so the step gave up.'**
  String get errorsDetailAttemptExhausted;

  /// No description provided for @errorsDetailAutomationReadRefused.
  ///
  /// In en, this message translates to:
  /// **'The account this workflow acts as may not read this paper through automation, so the step did not run.'**
  String get errorsDetailAutomationReadRefused;

  /// No description provided for @errorsDetailBranchIncomplete.
  ///
  /// In en, this message translates to:
  /// **'A condition needs both ways out: the side when it is true and the side when it is not.'**
  String get errorsDetailBranchIncomplete;

  /// No description provided for @errorsDetailConditionNotMet.
  ///
  /// In en, this message translates to:
  /// **'The condition was not met, so nothing was done.'**
  String get errorsDetailConditionNotMet;

  /// No description provided for @errorsDetailDefinitionInvalid.
  ///
  /// In en, this message translates to:
  /// **'This workflow is not a shape the engine can run. Check the cards and the links between them.'**
  String get errorsDetailDefinitionInvalid;

  /// No description provided for @errorsDetailEdgeInvalid.
  ///
  /// In en, this message translates to:
  /// **'A link on this workflow is not valid: it points nowhere, loops back on itself, or closes a circle.'**
  String get errorsDetailEdgeInvalid;

  /// No description provided for @errorsDetailEventWriteFailed.
  ///
  /// In en, this message translates to:
  /// **'The event this run belongs to could not be recorded, so the run was not started.'**
  String get errorsDetailEventWriteFailed;

  /// No description provided for @errorsDetailFieldUnknown.
  ///
  /// In en, this message translates to:
  /// **'A field this workflow names does not belong to the document type it uses.'**
  String get errorsDetailFieldUnknown;

  /// No description provided for @errorsDetailForbidden.
  ///
  /// In en, this message translates to:
  /// **'This right cannot be granted here: it belongs to the CFO, the GM or the Administrator, and only they can hold it.'**
  String get errorsDetailForbidden;

  /// No description provided for @errorsDetailInternalError.
  ///
  /// In en, this message translates to:
  /// **'Something failed inside the engine. The error is in the log.'**
  String get errorsDetailInternalError;

  /// No description provided for @errorsDetailLoopLimitReached.
  ///
  /// In en, this message translates to:
  /// **'The list is longer than the loop allows.'**
  String get errorsDetailLoopLimitReached;

  /// No description provided for @errorsDetailLoopNested.
  ///
  /// In en, this message translates to:
  /// **'A loop cannot sit inside another loop.'**
  String get errorsDetailLoopNested;

  /// No description provided for @errorsDetailLoopUnbounded.
  ///
  /// In en, this message translates to:
  /// **'A loop needs a body, an exit, and a way back to itself, so its number of repeats is bounded.'**
  String get errorsDetailLoopUnbounded;

  /// No description provided for @errorsDetailNodeUnknown.
  ///
  /// In en, this message translates to:
  /// **'A card on this workflow is not one the engine knows.'**
  String get errorsDetailNodeUnknown;

  /// No description provided for @errorsDetailNodeUnreachable.
  ///
  /// In en, this message translates to:
  /// **'A card cannot be reached from the trigger, so nothing will ever run it.'**
  String get errorsDetailNodeUnreachable;

  /// No description provided for @errorsDetailNotificationRefused.
  ///
  /// In en, this message translates to:
  /// **'Nobody was found to notify.'**
  String get errorsDetailNotificationRefused;

  /// No description provided for @errorsDetailOutboundHttpError.
  ///
  /// In en, this message translates to:
  /// **'The outside system answered with an error.'**
  String get errorsDetailOutboundHttpError;

  /// No description provided for @errorsDetailOutboundNetworkError.
  ///
  /// In en, this message translates to:
  /// **'The outside system could not be reached.'**
  String get errorsDetailOutboundNetworkError;

  /// No description provided for @errorsDetailOutboundTimeout.
  ///
  /// In en, this message translates to:
  /// **'The outside system did not answer in time.'**
  String get errorsDetailOutboundTimeout;

  /// No description provided for @errorsDetailPaperCreateRefused.
  ///
  /// In en, this message translates to:
  /// **'The paper could not be created: the account this workflow acts as is not allowed to raise it.'**
  String get errorsDetailPaperCreateRefused;

  /// No description provided for @errorsDetailPaperNotDecidable.
  ///
  /// In en, this message translates to:
  /// **'The paper is not at a stage that can be decided.'**
  String get errorsDetailPaperNotDecidable;

  /// No description provided for @errorsDetailPaperNotFound.
  ///
  /// In en, this message translates to:
  /// **'The paper this step works on does not exist.'**
  String get errorsDetailPaperNotFound;

  /// No description provided for @errorsDetailPayloadInvalid.
  ///
  /// In en, this message translates to:
  /// **'The payload is not what this endpoint expects.'**
  String get errorsDetailPayloadInvalid;

  /// No description provided for @errorsDetailPayloadTooLarge.
  ///
  /// In en, this message translates to:
  /// **'The payload is larger than this installation accepts.'**
  String get errorsDetailPayloadTooLarge;

  /// No description provided for @errorsDetailRateLimited.
  ///
  /// In en, this message translates to:
  /// **'Too many calls on this token; try again in a minute.'**
  String get errorsDetailRateLimited;

  /// No description provided for @errorsDetailRecursionLimit.
  ///
  /// In en, this message translates to:
  /// **'This would start too many workflows inside each other.'**
  String get errorsDetailRecursionLimit;

  /// No description provided for @errorsDetailRoleUnknown.
  ///
  /// In en, this message translates to:
  /// **'A role this workflow names does not exist.'**
  String get errorsDetailRoleUnknown;

  /// No description provided for @errorsDetailRunCancelled.
  ///
  /// In en, this message translates to:
  /// **'A person stopped this run.'**
  String get errorsDetailRunCancelled;

  /// No description provided for @errorsDetailStageUnknown.
  ///
  /// In en, this message translates to:
  /// **'A stage this workflow names does not belong to the cycle.'**
  String get errorsDetailStageUnknown;

  /// No description provided for @errorsDetailStaleLeaseRecovered.
  ///
  /// In en, this message translates to:
  /// **'The process holding this step stopped; the step was taken back and run again.'**
  String get errorsDetailStaleLeaseRecovered;

  /// No description provided for @errorsDetailStatusUnknown.
  ///
  /// In en, this message translates to:
  /// **'A status this workflow names does not belong to the document type.'**
  String get errorsDetailStatusUnknown;

  /// No description provided for @errorsDetailStepNotOpen.
  ///
  /// In en, this message translates to:
  /// **'No stage is open on the paper.'**
  String get errorsDetailStepNotOpen;

  /// No description provided for @errorsDetailTemplatePathUnknown.
  ///
  /// In en, this message translates to:
  /// **'Something in {braces} names a value that does not exist.'**
  String errorsDetailTemplatePathUnknown(Object braces);

  /// No description provided for @errorsDetailTimeoutOutOfRange.
  ///
  /// In en, this message translates to:
  /// **'The timeout is outside what the engine allows.'**
  String get errorsDetailTimeoutOutOfRange;

  /// No description provided for @errorsDetailTokenUnknown.
  ///
  /// In en, this message translates to:
  /// **'This webhook token is not one of ours.'**
  String get errorsDetailTokenUnknown;

  /// No description provided for @errorsDetailTriggerDuplicate.
  ///
  /// In en, this message translates to:
  /// **'A workflow has one trigger, not two.'**
  String get errorsDetailTriggerDuplicate;

  /// No description provided for @errorsDetailTriggerMissing.
  ///
  /// In en, this message translates to:
  /// **'A workflow needs one trigger.'**
  String get errorsDetailTriggerMissing;

  /// No description provided for @errorsDetailTriggerUnknown.
  ///
  /// In en, this message translates to:
  /// **'The trigger is missing something it needs.'**
  String get errorsDetailTriggerUnknown;

  /// No description provided for @errorsDetailTypeUnknown.
  ///
  /// In en, this message translates to:
  /// **'A document type this workflow names does not exist.'**
  String get errorsDetailTypeUnknown;

  /// No description provided for @errorsDetailUrlInvalid.
  ///
  /// In en, this message translates to:
  /// **'The address is not a valid URL.'**
  String get errorsDetailUrlInvalid;

  /// No description provided for @errorsDetailVersionNotPublished.
  ///
  /// In en, this message translates to:
  /// **'This workflow has no published version to run.'**
  String get errorsDetailVersionNotPublished;

  /// No description provided for @errorsDetailWaitTooLong.
  ///
  /// In en, this message translates to:
  /// **'The wait is longer than the engine allows.'**
  String get errorsDetailWaitTooLong;

  /// No description provided for @errorsDetailWebhookNotForThisWorkflow.
  ///
  /// In en, this message translates to:
  /// **'This webhook belongs to another workflow, so this workflow did not start.'**
  String get errorsDetailWebhookNotForThisWorkflow;

  /// No description provided for @errorsDetailWorkflowArchived.
  ///
  /// In en, this message translates to:
  /// **'This workflow is archived.'**
  String get errorsDetailWorkflowArchived;

  /// No description provided for @errorsDetailWorkflowUnknown.
  ///
  /// In en, this message translates to:
  /// **'The workflow this card starts does not exist.'**
  String get errorsDetailWorkflowUnknown;

  /// No description provided for @integrationsStateFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get integrationsStateFailed;

  /// No description provided for @integrationsStateOk.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get integrationsStateOk;

  /// No description provided for @navRules.
  ///
  /// In en, this message translates to:
  /// **'Rules'**
  String get navRules;

  /// No description provided for @rulesChoose.
  ///
  /// In en, this message translates to:
  /// **'Choose'**
  String get rulesChoose;

  /// No description provided for @rulesCodeLabel.
  ///
  /// In en, this message translates to:
  /// **'Rule code'**
  String get rulesCodeLabel;

  /// No description provided for @rulesColumnAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get rulesColumnAction;

  /// No description provided for @rulesColumnEffect.
  ///
  /// In en, this message translates to:
  /// **'Effect'**
  String get rulesColumnEffect;

  /// No description provided for @rulesColumnExpires.
  ///
  /// In en, this message translates to:
  /// **'Expires'**
  String get rulesColumnExpires;

  /// No description provided for @rulesColumnOrigin.
  ///
  /// In en, this message translates to:
  /// **'Written by'**
  String get rulesColumnOrigin;

  /// No description provided for @rulesColumnPriority.
  ///
  /// In en, this message translates to:
  /// **'Order'**
  String get rulesColumnPriority;

  /// No description provided for @rulesColumnResource.
  ///
  /// In en, this message translates to:
  /// **'On what'**
  String get rulesColumnResource;

  /// No description provided for @rulesColumnSubject.
  ///
  /// In en, this message translates to:
  /// **'Who'**
  String get rulesColumnSubject;

  /// No description provided for @rulesColumnWhen.
  ///
  /// In en, this message translates to:
  /// **'When'**
  String get rulesColumnWhen;

  /// No description provided for @rulesConditionAdd.
  ///
  /// In en, this message translates to:
  /// **'Add a condition'**
  String get rulesConditionAdd;

  /// No description provided for @rulesConditionAll.
  ///
  /// In en, this message translates to:
  /// **'all of them'**
  String get rulesConditionAll;

  /// No description provided for @rulesConditionAny.
  ///
  /// In en, this message translates to:
  /// **'any of them'**
  String get rulesConditionAny;

  /// No description provided for @rulesConditionFact.
  ///
  /// In en, this message translates to:
  /// **'What to read'**
  String get rulesConditionFact;

  /// No description provided for @rulesConditionIntro.
  ///
  /// In en, this message translates to:
  /// **'A rule without a condition applies to every paper. A condition makes it about this paper: its amount, its type, its department, its status, the stage, or the person.'**
  String get rulesConditionIntro;

  /// No description provided for @rulesConditionListHint.
  ///
  /// In en, this message translates to:
  /// **'Separate values with a comma'**
  String get rulesConditionListHint;

  /// No description provided for @rulesConditionMode.
  ///
  /// In en, this message translates to:
  /// **'Match'**
  String get rulesConditionMode;

  /// No description provided for @rulesConditionOp.
  ///
  /// In en, this message translates to:
  /// **'Compared with'**
  String get rulesConditionOp;

  /// No description provided for @rulesConditionRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get rulesConditionRemove;

  /// No description provided for @rulesConditionTitle.
  ///
  /// In en, this message translates to:
  /// **'When it applies'**
  String get rulesConditionTitle;

  /// No description provided for @rulesConditionValue.
  ///
  /// In en, this message translates to:
  /// **'Value'**
  String get rulesConditionValue;

  /// No description provided for @rulesDeleted.
  ///
  /// In en, this message translates to:
  /// **'The rule is removed'**
  String get rulesDeleted;

  /// No description provided for @rulesEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit rule'**
  String get rulesEdit;

  /// No description provided for @rulesEffectAllow.
  ///
  /// In en, this message translates to:
  /// **'Allow'**
  String get rulesEffectAllow;

  /// No description provided for @rulesEffectDeny.
  ///
  /// In en, this message translates to:
  /// **'Deny'**
  String get rulesEffectDeny;

  /// No description provided for @rulesEffectHardDeny.
  ///
  /// In en, this message translates to:
  /// **'Hard deny'**
  String get rulesEffectHardDeny;

  /// No description provided for @rulesFactNow.
  ///
  /// In en, this message translates to:
  /// **'The time now'**
  String get rulesFactNow;

  /// No description provided for @rulesFactPaperAmount.
  ///
  /// In en, this message translates to:
  /// **'The amount'**
  String get rulesFactPaperAmount;

  /// No description provided for @rulesFactPaperCreator.
  ///
  /// In en, this message translates to:
  /// **'Who created it'**
  String get rulesFactPaperCreator;

  /// No description provided for @rulesFactPaperDepartment.
  ///
  /// In en, this message translates to:
  /// **'The department of the paper'**
  String get rulesFactPaperDepartment;

  /// No description provided for @rulesFactPaperFactory.
  ///
  /// In en, this message translates to:
  /// **'The factory of the paper'**
  String get rulesFactPaperFactory;

  /// No description provided for @rulesFactPaperStatus.
  ///
  /// In en, this message translates to:
  /// **'The status'**
  String get rulesFactPaperStatus;

  /// No description provided for @rulesFactPaperStep.
  ///
  /// In en, this message translates to:
  /// **'The stage'**
  String get rulesFactPaperStep;

  /// No description provided for @rulesFactPaperType.
  ///
  /// In en, this message translates to:
  /// **'The document type'**
  String get rulesFactPaperType;

  /// No description provided for @rulesFactPersonDepartment.
  ///
  /// In en, this message translates to:
  /// **'Their department'**
  String get rulesFactPersonDepartment;

  /// No description provided for @rulesFactPersonFactory.
  ///
  /// In en, this message translates to:
  /// **'Their factory'**
  String get rulesFactPersonFactory;

  /// No description provided for @rulesFactPersonId.
  ///
  /// In en, this message translates to:
  /// **'The person'**
  String get rulesFactPersonId;

  /// No description provided for @rulesFactPersonRole.
  ///
  /// In en, this message translates to:
  /// **'Their role'**
  String get rulesFactPersonRole;

  /// No description provided for @rulesFieldAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get rulesFieldAction;

  /// No description provided for @rulesFieldDenyIsFinal.
  ///
  /// In en, this message translates to:
  /// **'A deny here cannot be overridden by any rule, at any level. It is the strongest thing you can write.'**
  String get rulesFieldDenyIsFinal;

  /// No description provided for @rulesFieldDepartment.
  ///
  /// In en, this message translates to:
  /// **'Department'**
  String get rulesFieldDepartment;

  /// No description provided for @rulesFieldEffect.
  ///
  /// In en, this message translates to:
  /// **'Allow or deny'**
  String get rulesFieldEffect;

  /// No description provided for @rulesFieldExpiry.
  ///
  /// In en, this message translates to:
  /// **'Expires at (optional)'**
  String get rulesFieldExpiry;

  /// No description provided for @rulesFieldFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get rulesFieldFactory;

  /// No description provided for @rulesFieldFieldName.
  ///
  /// In en, this message translates to:
  /// **'Field key'**
  String get rulesFieldFieldName;

  /// No description provided for @rulesFieldFrom.
  ///
  /// In en, this message translates to:
  /// **'From factory'**
  String get rulesFieldFrom;

  /// No description provided for @rulesFieldHardDeny.
  ///
  /// In en, this message translates to:
  /// **'Hard deny: nobody can be allowed around it'**
  String get rulesFieldHardDeny;

  /// No description provided for @rulesFieldHardDenyHint.
  ///
  /// In en, this message translates to:
  /// **'A hard deny is checked first. No rule on a person can override it, and the screen marks it as its own kind of row.'**
  String get rulesFieldHardDenyHint;

  /// No description provided for @rulesFieldNote.
  ///
  /// In en, this message translates to:
  /// **'Note'**
  String get rulesFieldNote;

  /// No description provided for @rulesFieldPaperId.
  ///
  /// In en, this message translates to:
  /// **'Paper id'**
  String get rulesFieldPaperId;

  /// No description provided for @rulesFieldPerson.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get rulesFieldPerson;

  /// No description provided for @rulesFieldPriority.
  ///
  /// In en, this message translates to:
  /// **'Order among equal rules'**
  String get rulesFieldPriority;

  /// No description provided for @rulesFieldResource.
  ///
  /// In en, this message translates to:
  /// **'What it covers'**
  String get rulesFieldResource;

  /// No description provided for @rulesFieldRole.
  ///
  /// In en, this message translates to:
  /// **'Role'**
  String get rulesFieldRole;

  /// No description provided for @rulesFieldSoftDeny.
  ///
  /// In en, this message translates to:
  /// **'Only stop this rule from granting anything: a more specific rule can still allow it'**
  String get rulesFieldSoftDeny;

  /// No description provided for @rulesFieldSoftDenyHint.
  ///
  /// In en, this message translates to:
  /// **'This is the soft kind of deny. It says \"this rule grants nothing\" rather than \"nobody may do this\", so a rule on one person or one stage can still allow it.'**
  String get rulesFieldSoftDenyHint;

  /// No description provided for @rulesFieldStage.
  ///
  /// In en, this message translates to:
  /// **'Stage of a cycle'**
  String get rulesFieldStage;

  /// No description provided for @rulesFieldSubject.
  ///
  /// In en, this message translates to:
  /// **'Who the rule is about'**
  String get rulesFieldSubject;

  /// No description provided for @rulesFieldTo.
  ///
  /// In en, this message translates to:
  /// **'To factory'**
  String get rulesFieldTo;

  /// No description provided for @rulesFieldType.
  ///
  /// In en, this message translates to:
  /// **'Document type'**
  String get rulesFieldType;

  /// No description provided for @rulesGeneratedShown.
  ///
  /// In en, this message translates to:
  /// **'Hide the rules the access screen writes'**
  String get rulesGeneratedShown;

  /// No description provided for @rulesGeneratedToggle.
  ///
  /// In en, this message translates to:
  /// **'Show the {count} rules the access screen writes'**
  String rulesGeneratedToggle(Object count);

  /// No description provided for @rulesHistoryBy.
  ///
  /// In en, this message translates to:
  /// **'by {name} on {when}'**
  String rulesHistoryBy(Object name, Object when);

  /// No description provided for @rulesHistoryChangedWords.
  ///
  /// In en, this message translates to:
  /// **'Changed from \"{before}\" to \"{after}\"'**
  String rulesHistoryChangedWords(Object after, Object before);

  /// No description provided for @rulesHistoryCreate.
  ///
  /// In en, this message translates to:
  /// **'Created'**
  String get rulesHistoryCreate;

  /// No description provided for @rulesHistoryCreatedWords.
  ///
  /// In en, this message translates to:
  /// **'Created: {sentence}'**
  String rulesHistoryCreatedWords(Object sentence);

  /// No description provided for @rulesHistoryDelete.
  ///
  /// In en, this message translates to:
  /// **'Removed'**
  String get rulesHistoryDelete;

  /// No description provided for @rulesHistoryEmpty.
  ///
  /// In en, this message translates to:
  /// **'No rule has been changed yet'**
  String get rulesHistoryEmpty;

  /// No description provided for @rulesHistoryIntro.
  ///
  /// In en, this message translates to:
  /// **'Every change to a rule, with who made it and when.'**
  String get rulesHistoryIntro;

  /// No description provided for @rulesHistoryRemovedWords.
  ///
  /// In en, this message translates to:
  /// **'Removed: {sentence}'**
  String rulesHistoryRemovedWords(Object sentence);

  /// No description provided for @rulesHistoryTitle.
  ///
  /// In en, this message translates to:
  /// **'Change log'**
  String get rulesHistoryTitle;

  /// No description provided for @rulesHistoryUpdate.
  ///
  /// In en, this message translates to:
  /// **'Changed'**
  String get rulesHistoryUpdate;

  /// No description provided for @rulesIntro.
  ///
  /// In en, this message translates to:
  /// **'Every check in Flow reads a rule. Nothing gets through without one.'**
  String get rulesIntro;

  /// No description provided for @rulesListTitle.
  ///
  /// In en, this message translates to:
  /// **'The rules'**
  String get rulesListTitle;

  /// No description provided for @rulesManualOnly.
  ///
  /// In en, this message translates to:
  /// **'Showing the rules written here. Nothing written by hand yet.'**
  String get rulesManualOnly;

  /// No description provided for @rulesNever.
  ///
  /// In en, this message translates to:
  /// **'Never'**
  String get rulesNever;

  /// No description provided for @rulesNew.
  ///
  /// In en, this message translates to:
  /// **'New rule'**
  String get rulesNew;

  /// No description provided for @rulesOpEq.
  ///
  /// In en, this message translates to:
  /// **'is'**
  String get rulesOpEq;

  /// No description provided for @rulesOpGt.
  ///
  /// In en, this message translates to:
  /// **'is more than'**
  String get rulesOpGt;

  /// No description provided for @rulesOpGte.
  ///
  /// In en, this message translates to:
  /// **'is at least'**
  String get rulesOpGte;

  /// No description provided for @rulesOpIn.
  ///
  /// In en, this message translates to:
  /// **'is one of'**
  String get rulesOpIn;

  /// No description provided for @rulesOpIsNull.
  ///
  /// In en, this message translates to:
  /// **'is empty'**
  String get rulesOpIsNull;

  /// No description provided for @rulesOpLt.
  ///
  /// In en, this message translates to:
  /// **'is less than'**
  String get rulesOpLt;

  /// No description provided for @rulesOpLte.
  ///
  /// In en, this message translates to:
  /// **'is at most'**
  String get rulesOpLte;

  /// No description provided for @rulesOpNeq.
  ///
  /// In en, this message translates to:
  /// **'is not'**
  String get rulesOpNeq;

  /// No description provided for @rulesOpNotIn.
  ///
  /// In en, this message translates to:
  /// **'is none of'**
  String get rulesOpNotIn;

  /// No description provided for @rulesOpNotNull.
  ///
  /// In en, this message translates to:
  /// **'is not empty'**
  String get rulesOpNotNull;

  /// No description provided for @rulesOriginGenerated.
  ///
  /// In en, this message translates to:
  /// **'The access screen'**
  String get rulesOriginGenerated;

  /// No description provided for @rulesOriginManual.
  ///
  /// In en, this message translates to:
  /// **'The rules screen'**
  String get rulesOriginManual;

  /// No description provided for @rulesResourceDepartment.
  ///
  /// In en, this message translates to:
  /// **'One department'**
  String get rulesResourceDepartment;

  /// No description provided for @rulesResourceDocumentType.
  ///
  /// In en, this message translates to:
  /// **'A document type'**
  String get rulesResourceDocumentType;

  /// No description provided for @rulesResourceFactory.
  ///
  /// In en, this message translates to:
  /// **'One factory'**
  String get rulesResourceFactory;

  /// No description provided for @rulesResourceField.
  ///
  /// In en, this message translates to:
  /// **'One field'**
  String get rulesResourceField;

  /// No description provided for @rulesResourceGlobal.
  ///
  /// In en, this message translates to:
  /// **'Everything'**
  String get rulesResourceGlobal;

  /// No description provided for @rulesResourceOwnDepartment.
  ///
  /// In en, this message translates to:
  /// **'Their own department'**
  String get rulesResourceOwnDepartment;

  /// No description provided for @rulesResourceOwnFactories.
  ///
  /// In en, this message translates to:
  /// **'Their own factories'**
  String get rulesResourceOwnFactories;

  /// No description provided for @rulesResourcePaper.
  ///
  /// In en, this message translates to:
  /// **'One paper'**
  String get rulesResourcePaper;

  /// No description provided for @rulesResourceReport.
  ///
  /// In en, this message translates to:
  /// **'A report'**
  String get rulesResourceReport;

  /// No description provided for @rulesResourceRoute.
  ///
  /// In en, this message translates to:
  /// **'A route between factories'**
  String get rulesResourceRoute;

  /// No description provided for @rulesResourceScreen.
  ///
  /// In en, this message translates to:
  /// **'A screen'**
  String get rulesResourceScreen;

  /// No description provided for @rulesResourceStep.
  ///
  /// In en, this message translates to:
  /// **'a stage of a cycle'**
  String get rulesResourceStep;

  /// No description provided for @rulesResourceWordAReport.
  ///
  /// In en, this message translates to:
  /// **'a report'**
  String get rulesResourceWordAReport;

  /// No description provided for @rulesResourceWordAScreen.
  ///
  /// In en, this message translates to:
  /// **'a screen'**
  String get rulesResourceWordAScreen;

  /// No description provided for @rulesResourceWordEverything.
  ///
  /// In en, this message translates to:
  /// **'everything'**
  String get rulesResourceWordEverything;

  /// No description provided for @rulesResourceWordOneDepartment.
  ///
  /// In en, this message translates to:
  /// **'one department'**
  String get rulesResourceWordOneDepartment;

  /// No description provided for @rulesResourceWordOneFactory.
  ///
  /// In en, this message translates to:
  /// **'one factory'**
  String get rulesResourceWordOneFactory;

  /// No description provided for @rulesResourceWordOneField.
  ///
  /// In en, this message translates to:
  /// **'the field {name}'**
  String rulesResourceWordOneField(Object name);

  /// No description provided for @rulesResourceWordOnePaper.
  ///
  /// In en, this message translates to:
  /// **'one paper'**
  String get rulesResourceWordOnePaper;

  /// No description provided for @rulesResourceWordOwnDepartment.
  ///
  /// In en, this message translates to:
  /// **'their own department'**
  String get rulesResourceWordOwnDepartment;

  /// No description provided for @rulesResourceWordOwnFactories.
  ///
  /// In en, this message translates to:
  /// **'their own factories'**
  String get rulesResourceWordOwnFactories;

  /// No description provided for @rulesResourceWordRoute.
  ///
  /// In en, this message translates to:
  /// **'the route {from} to {to}'**
  String rulesResourceWordRoute(Object from, Object to);

  /// No description provided for @rulesResourceWordStep.
  ///
  /// In en, this message translates to:
  /// **'a stage of a cycle'**
  String get rulesResourceWordStep;

  /// No description provided for @rulesResourceWordType.
  ///
  /// In en, this message translates to:
  /// **'{name}'**
  String rulesResourceWordType(Object name);

  /// No description provided for @rulesSaved.
  ///
  /// In en, this message translates to:
  /// **'The rule is saved'**
  String get rulesSaved;

  /// No description provided for @rulesSearch.
  ///
  /// In en, this message translates to:
  /// **'Find a rule'**
  String get rulesSearch;

  /// No description provided for @rulesSearchHint.
  ///
  /// In en, this message translates to:
  /// **'An action, a rule code or a note'**
  String get rulesSearchHint;

  /// No description provided for @rulesSentence.
  ///
  /// In en, this message translates to:
  /// **'{effect} {action} on {resource} for {subject}'**
  String rulesSentence(
    Object action,
    Object effect,
    Object resource,
    Object subject,
  );

  /// No description provided for @rulesSentenceWhen.
  ///
  /// In en, this message translates to:
  /// **'{sentence}, when {condition}'**
  String rulesSentenceWhen(Object condition, Object sentence);

  /// No description provided for @rulesStageNo.
  ///
  /// In en, this message translates to:
  /// **'stage {n}'**
  String rulesStageNo(Object n);

  /// No description provided for @rulesSubjectDepartment.
  ///
  /// In en, this message translates to:
  /// **'A department'**
  String get rulesSubjectDepartment;

  /// No description provided for @rulesSubjectEveryone.
  ///
  /// In en, this message translates to:
  /// **'Everyone'**
  String get rulesSubjectEveryone;

  /// No description provided for @rulesSubjectFactory.
  ///
  /// In en, this message translates to:
  /// **'A factory'**
  String get rulesSubjectFactory;

  /// No description provided for @rulesSubjectPerson.
  ///
  /// In en, this message translates to:
  /// **'One person'**
  String get rulesSubjectPerson;

  /// No description provided for @rulesSubjectRole.
  ///
  /// In en, this message translates to:
  /// **'A role'**
  String get rulesSubjectRole;

  /// No description provided for @rulesSubjectWordDepartment.
  ///
  /// In en, this message translates to:
  /// **'the department {name}'**
  String rulesSubjectWordDepartment(Object name);

  /// No description provided for @rulesSubjectWordEveryone.
  ///
  /// In en, this message translates to:
  /// **'everyone'**
  String get rulesSubjectWordEveryone;

  /// No description provided for @rulesSubjectWordFactory.
  ///
  /// In en, this message translates to:
  /// **'the factory {code}'**
  String rulesSubjectWordFactory(Object code);

  /// No description provided for @rulesSubjectWordPerson.
  ///
  /// In en, this message translates to:
  /// **'{name}'**
  String rulesSubjectWordPerson(Object name);

  /// No description provided for @rulesSubjectWordRole.
  ///
  /// In en, this message translates to:
  /// **'the role {role}'**
  String rulesSubjectWordRole(Object role);

  /// No description provided for @rulesTitle.
  ///
  /// In en, this message translates to:
  /// **'Rules and permissions'**
  String get rulesTitle;

  /// No description provided for @rulesWhoAllowed.
  ///
  /// In en, this message translates to:
  /// **'Can'**
  String get rulesWhoAllowed;

  /// No description provided for @rulesWhoAnswer.
  ///
  /// In en, this message translates to:
  /// **'Answer'**
  String get rulesWhoAnswer;

  /// No description provided for @rulesWhoIntro.
  ///
  /// In en, this message translates to:
  /// **'Every action for one person, allowed or refused, with the rule that decided.'**
  String get rulesWhoIntro;

  /// No description provided for @rulesWhoRefused.
  ///
  /// In en, this message translates to:
  /// **'Cannot'**
  String get rulesWhoRefused;

  /// No description provided for @rulesWhoTitle.
  ///
  /// In en, this message translates to:
  /// **'Who can do what'**
  String get rulesWhoTitle;

  /// No description provided for @rulesWhyAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get rulesWhyAction;

  /// No description provided for @rulesWhyAllowed.
  ///
  /// In en, this message translates to:
  /// **'Allowed'**
  String get rulesWhyAllowed;

  /// No description provided for @rulesWhyAsk.
  ///
  /// In en, this message translates to:
  /// **'Answer why'**
  String get rulesWhyAsk;

  /// No description provided for @rulesWhyDecided.
  ///
  /// In en, this message translates to:
  /// **'Decided'**
  String get rulesWhyDecided;

  /// No description provided for @rulesWhyDecidedBy.
  ///
  /// In en, this message translates to:
  /// **'Deciding rule'**
  String get rulesWhyDecidedBy;

  /// No description provided for @rulesWhyEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing to explain yet'**
  String get rulesWhyEmpty;

  /// No description provided for @rulesWhyExpired.
  ///
  /// In en, this message translates to:
  /// **'Rules that had run out: {codes}'**
  String rulesWhyExpired(Object codes);

  /// No description provided for @rulesWhyHardDenyNamed.
  ///
  /// In en, this message translates to:
  /// **'A hard deny refused this: {sentence}. No rule on the person can be allowed around it.'**
  String rulesWhyHardDenyNamed(Object sentence);

  /// No description provided for @rulesWhyHardDenySentence.
  ///
  /// In en, this message translates to:
  /// **'A hard deny refused this: {code}. No rule on the person can be allowed around it.'**
  String rulesWhyHardDenySentence(Object code);

  /// No description provided for @rulesWhyIntro.
  ///
  /// In en, this message translates to:
  /// **'Ask for one person and one paper: which rules applied, in order, and which one decided.'**
  String get rulesWhyIntro;

  /// No description provided for @rulesWhyNoRule.
  ///
  /// In en, this message translates to:
  /// **'No rule allowed it'**
  String get rulesWhyNoRule;

  /// No description provided for @rulesWhyNoRuleSentence.
  ///
  /// In en, this message translates to:
  /// **'No rule allowed this. Nothing gets through without a rule, so the answer is no.'**
  String get rulesWhyNoRuleSentence;

  /// No description provided for @rulesWhyPaper.
  ///
  /// In en, this message translates to:
  /// **'Paper id (optional)'**
  String get rulesWhyPaper;

  /// No description provided for @rulesWhyPaperHint.
  ///
  /// In en, this message translates to:
  /// **'Leave empty to ask about the whole product'**
  String get rulesWhyPaperHint;

  /// No description provided for @rulesWhyPerson.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get rulesWhyPerson;

  /// No description provided for @rulesWhyRefused.
  ///
  /// In en, this message translates to:
  /// **'Refused'**
  String get rulesWhyRefused;

  /// No description provided for @rulesWhyRuleSentence.
  ///
  /// In en, this message translates to:
  /// **'The rule that decided is {code}.'**
  String rulesWhyRuleSentence(Object code);

  /// No description provided for @rulesWhySentenceNamed.
  ///
  /// In en, this message translates to:
  /// **'The rule that decided: {sentence}'**
  String rulesWhySentenceNamed(Object sentence);

  /// No description provided for @rulesWhyTitle.
  ///
  /// In en, this message translates to:
  /// **'Why'**
  String get rulesWhyTitle;

  /// No description provided for @automationReadOnlyWorkflows.
  ///
  /// In en, this message translates to:
  /// **'Read-only on the phone: you see every workflow, its state and what it last did. Building, editing and publishing a workflow stay on the web.'**
  String get automationReadOnlyWorkflows;

  /// No description provided for @automationReadOnlyRuns.
  ///
  /// In en, this message translates to:
  /// **'Read-only on the phone: cancelling a run and replaying a step stay on the web.'**
  String get automationReadOnlyRuns;

  /// No description provided for @budgetsReadOnly.
  ///
  /// In en, this message translates to:
  /// **'Read-only for your role: what is left, what is spent and what is spoken for. Setting an allocation needs the budgets permission.'**
  String get budgetsReadOnly;

  /// No description provided for @dashboardsListOnly.
  ///
  /// In en, this message translates to:
  /// **'The same figures, charts and CSV export as the web.'**
  String get dashboardsListOnly;

  /// No description provided for @adminDescEInvoicing.
  ///
  /// In en, this message translates to:
  /// **'The factory\'s registration number, its rates, and the invoice a paper carries.'**
  String get adminDescEInvoicing;

  /// No description provided for @automationRunsVerdictWaitingNoDate.
  ///
  /// In en, this message translates to:
  /// **'Waiting at {where}.'**
  String automationRunsVerdictWaitingNoDate(Object where);

  /// No description provided for @detailFieldsNotShared.
  ///
  /// In en, this message translates to:
  /// **'Not shared with you: {fields}'**
  String detailFieldsNotShared(Object fields);

  /// No description provided for @etaAccepted.
  ///
  /// In en, this message translates to:
  /// **'Accepted for processing, document id {uuid}'**
  String etaAccepted(Object uuid);

  /// No description provided for @etaActivityCode.
  ///
  /// In en, this message translates to:
  /// **'Activity code'**
  String get etaActivityCode;

  /// No description provided for @etaActivityCodeHint.
  ///
  /// In en, this message translates to:
  /// **'Four digits, from the tax registration'**
  String get etaActivityCodeHint;

  /// No description provided for @etaAddLine.
  ///
  /// In en, this message translates to:
  /// **'Add a line'**
  String get etaAddLine;

  /// No description provided for @etaAddRate.
  ///
  /// In en, this message translates to:
  /// **'Add the rate'**
  String get etaAddRate;

  /// No description provided for @etaAttempt.
  ///
  /// In en, this message translates to:
  /// **'Attempt'**
  String get etaAttempt;

  /// No description provided for @etaAttemptsHint.
  ///
  /// In en, this message translates to:
  /// **'Every call is kept, with the Tax Authority\'s own answer. Flow never retries on its own: an identical submission inside ten minutes is treated as a duplicate.'**
  String get etaAttemptsHint;

  /// No description provided for @etaAttemptsTitle.
  ///
  /// In en, this message translates to:
  /// **'What was sent, and what came back'**
  String get etaAttemptsTitle;

  /// No description provided for @etaBackToPaper.
  ///
  /// In en, this message translates to:
  /// **'Back to the paper'**
  String get etaBackToPaper;

  /// No description provided for @etaBranchId.
  ///
  /// In en, this message translates to:
  /// **'Branch code'**
  String get etaBranchId;

  /// No description provided for @etaBranchIdHint.
  ///
  /// In en, this message translates to:
  /// **'The branch registered for this factory'**
  String get etaBranchIdHint;

  /// No description provided for @etaBridgeReady.
  ///
  /// In en, this message translates to:
  /// **'The signing bridge is configured. Signing happens on the machine that holds the token.'**
  String get etaBridgeReady;

  /// No description provided for @etaBuildingNumber.
  ///
  /// In en, this message translates to:
  /// **'Building number'**
  String get etaBuildingNumber;

  /// No description provided for @etaChooseTax.
  ///
  /// In en, this message translates to:
  /// **'Choose a rate'**
  String get etaChooseTax;

  /// No description provided for @etaClientId.
  ///
  /// In en, this message translates to:
  /// **'System client id'**
  String get etaClientId;

  /// No description provided for @etaClientIdHint.
  ///
  /// In en, this message translates to:
  /// **'The id the Tax Authority issued for this factory\'s system'**
  String get etaClientIdHint;

  /// No description provided for @etaClientSecret.
  ///
  /// In en, this message translates to:
  /// **'System client secret'**
  String get etaClientSecret;

  /// No description provided for @etaClientSecretHint.
  ///
  /// In en, this message translates to:
  /// **'Written once and never shown again'**
  String get etaClientSecretHint;

  /// No description provided for @etaClientSecretStored.
  ///
  /// In en, this message translates to:
  /// **'A secret is stored. Leave this empty to keep it, or type a new one to replace it.'**
  String get etaClientSecretStored;

  /// No description provided for @etaCode.
  ///
  /// In en, this message translates to:
  /// **'Tax code'**
  String get etaCode;

  /// No description provided for @etaDiscountRate.
  ///
  /// In en, this message translates to:
  /// **'Discount %'**
  String get etaDiscountRate;

  /// No description provided for @etaDocumentStatusAccepted.
  ///
  /// In en, this message translates to:
  /// **'Accepted for processing'**
  String get etaDocumentStatusAccepted;

  /// No description provided for @etaDocumentStatusFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get etaDocumentStatusFailed;

  /// No description provided for @etaDocumentStatusGenerated.
  ///
  /// In en, this message translates to:
  /// **'Built, not signed'**
  String get etaDocumentStatusGenerated;

  /// No description provided for @etaDocumentStatusInvalid.
  ///
  /// In en, this message translates to:
  /// **'Invalid'**
  String get etaDocumentStatusInvalid;

  /// No description provided for @etaDocumentStatusRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get etaDocumentStatusRejected;

  /// No description provided for @etaDocumentStatusSigned.
  ///
  /// In en, this message translates to:
  /// **'Signed, not sent'**
  String get etaDocumentStatusSigned;

  /// No description provided for @etaDocumentStatusSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Sent, waiting'**
  String get etaDocumentStatusSubmitted;

  /// No description provided for @etaEnvironment.
  ///
  /// In en, this message translates to:
  /// **'Environment'**
  String get etaEnvironment;

  /// No description provided for @etaEnvironmentHint.
  ///
  /// In en, this message translates to:
  /// **'Preproduction is the test portal. Nothing sent there reaches the Tax Authority.'**
  String get etaEnvironmentHint;

  /// No description provided for @etaEtaUuid.
  ///
  /// In en, this message translates to:
  /// **'ETA document id'**
  String get etaEtaUuid;

  /// No description provided for @etaFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get etaFactory;

  /// No description provided for @etaGenerate.
  ///
  /// In en, this message translates to:
  /// **'Build the invoice'**
  String get etaGenerate;

  /// No description provided for @etaGenerateHint.
  ///
  /// In en, this message translates to:
  /// **'Builds the document from this paper and the factory\'s own settings, and checks it against the Tax Authority\'s rules before anything is signed.'**
  String get etaGenerateHint;

  /// No description provided for @etaGenerated.
  ///
  /// In en, this message translates to:
  /// **'Built, total {total}. Nothing has been signed or sent.'**
  String etaGenerated(Object total);

  /// No description provided for @etaGovernate.
  ///
  /// In en, this message translates to:
  /// **'Governorate'**
  String get etaGovernate;

  /// No description provided for @etaHash.
  ///
  /// In en, this message translates to:
  /// **'Signed hash'**
  String get etaHash;

  /// No description provided for @etaHttpStatus.
  ///
  /// In en, this message translates to:
  /// **'Answer'**
  String get etaHttpStatus;

  /// No description provided for @etaIdentityTitle.
  ///
  /// In en, this message translates to:
  /// **'The factory at the Tax Authority'**
  String get etaIdentityTitle;

  /// No description provided for @etaInvoiceDate.
  ///
  /// In en, this message translates to:
  /// **'Invoice date'**
  String get etaInvoiceDate;

  /// No description provided for @etaItemCode.
  ///
  /// In en, this message translates to:
  /// **'Item code'**
  String get etaItemCode;

  /// No description provided for @etaItemType.
  ///
  /// In en, this message translates to:
  /// **'Code scheme'**
  String get etaItemType;

  /// No description provided for @etaLandmark.
  ///
  /// In en, this message translates to:
  /// **'Landmark'**
  String get etaLandmark;

  /// No description provided for @etaLegal.
  ///
  /// In en, this message translates to:
  /// **'Flow builds and signs the invoice; the Tax Authority accepts or rejects it. An accepted document is not a filed return.'**
  String get etaLegal;

  /// No description provided for @etaLineDescription.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get etaLineDescription;

  /// No description provided for @etaLinesHint.
  ///
  /// In en, this message translates to:
  /// **'The total built from these lines has to equal the paper\'s amount ({amount}). Anything else is refused, because an invoice that disagrees with its paper is a mistake.'**
  String etaLinesHint(Object amount);

  /// No description provided for @etaLinesTitle.
  ///
  /// In en, this message translates to:
  /// **'The lines, as they are on the paper'**
  String get etaLinesTitle;

  /// No description provided for @etaMessage.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get etaMessage;

  /// No description provided for @etaName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get etaName;

  /// No description provided for @etaNameAr.
  ///
  /// In en, this message translates to:
  /// **'Name in Arabic'**
  String get etaNameAr;

  /// No description provided for @etaNameEn.
  ///
  /// In en, this message translates to:
  /// **'Name in English'**
  String get etaNameEn;

  /// No description provided for @etaNoAttempts.
  ///
  /// In en, this message translates to:
  /// **'Nothing sent yet'**
  String get etaNoAttempts;

  /// No description provided for @etaNoAttemptsBody.
  ///
  /// In en, this message translates to:
  /// **'Nothing for this document has left Flow. A row appears here after it is signed and sent, with what the Tax Authority answered.'**
  String get etaNoAttemptsBody;

  /// No description provided for @etaNoBridge.
  ///
  /// In en, this message translates to:
  /// **'No signing bridge is configured on this installation, so nothing can be signed here.'**
  String get etaNoBridge;

  /// No description provided for @etaNoCredentials.
  ///
  /// In en, this message translates to:
  /// **'This factory has no Tax Authority client id and secret yet, so Flow cannot send anything from here. An administrator enters them on the E-invoicing settings screen.'**
  String get etaNoCredentials;

  /// No description provided for @etaNoDocument.
  ///
  /// In en, this message translates to:
  /// **'No document built yet'**
  String get etaNoDocument;

  /// No description provided for @etaNoDocumentBody.
  ///
  /// In en, this message translates to:
  /// **'Fill the receiver and the lines, then build the invoice to see exactly what would be signed.'**
  String get etaNoDocumentBody;

  /// No description provided for @etaNoRates.
  ///
  /// In en, this message translates to:
  /// **'No rates yet'**
  String get etaNoRates;

  /// No description provided for @etaNoRatesBody.
  ///
  /// In en, this message translates to:
  /// **'Add the tax code this factory charges, with its own rate, before an invoice can be built.'**
  String get etaNoRatesBody;

  /// No description provided for @etaNotAccepted.
  ///
  /// In en, this message translates to:
  /// **'Not accepted: {code}'**
  String etaNotAccepted(Object code);

  /// No description provided for @etaNotConfigured.
  ///
  /// In en, this message translates to:
  /// **'This factory has no e-invoice identity yet'**
  String get etaNotConfigured;

  /// No description provided for @etaNotConfiguredBody.
  ///
  /// In en, this message translates to:
  /// **'An administrator has to enter the registration number, the activity code and the address before an invoice can be built from this paper.'**
  String get etaNotConfiguredBody;

  /// No description provided for @etaNotSignedYet.
  ///
  /// In en, this message translates to:
  /// **'Built and checked, not signed: it has not been sent, and the Tax Authority has not seen it.'**
  String get etaNotSignedYet;

  /// No description provided for @etaOpenOnPaper.
  ///
  /// In en, this message translates to:
  /// **'E-invoice on this paper'**
  String get etaOpenOnPaper;

  /// No description provided for @etaOpenSettings.
  ///
  /// In en, this message translates to:
  /// **'Open the e-invoicing settings'**
  String get etaOpenSettings;

  /// No description provided for @etaOutcome.
  ///
  /// In en, this message translates to:
  /// **'Outcome'**
  String get etaOutcome;

  /// No description provided for @etaPaperTitle.
  ///
  /// In en, this message translates to:
  /// **'The e-invoice on this paper'**
  String get etaPaperTitle;

  /// No description provided for @etaPaymentTerms.
  ///
  /// In en, this message translates to:
  /// **'Payment terms'**
  String get etaPaymentTerms;

  /// No description provided for @etaPostalCode.
  ///
  /// In en, this message translates to:
  /// **'Postal code'**
  String get etaPostalCode;

  /// No description provided for @etaPreproduction.
  ///
  /// In en, this message translates to:
  /// **'Preproduction'**
  String get etaPreproduction;

  /// No description provided for @etaPreviewTitle.
  ///
  /// In en, this message translates to:
  /// **'The document, before anything is sent'**
  String get etaPreviewTitle;

  /// No description provided for @etaProduction.
  ///
  /// In en, this message translates to:
  /// **'Production'**
  String get etaProduction;

  /// No description provided for @etaQr.
  ///
  /// In en, this message translates to:
  /// **'QR'**
  String get etaQr;

  /// No description provided for @etaQrReasonAwaitingEtaUuid.
  ///
  /// In en, this message translates to:
  /// **'The QR appears after the Tax Authority accepts the document and assigns it an id.'**
  String get etaQrReasonAwaitingEtaUuid;

  /// No description provided for @etaQrReasonAwaitingLongId.
  ///
  /// In en, this message translates to:
  /// **'The Tax Authority has not returned the long id yet.'**
  String get etaQrReasonAwaitingLongId;

  /// No description provided for @etaQrReasonNoTemplate.
  ///
  /// In en, this message translates to:
  /// **'No verification link is set for this factory yet, so there is nothing for the QR to point at.'**
  String get etaQrReasonNoTemplate;

  /// No description provided for @etaQrReasonTemplateInvalid.
  ///
  /// In en, this message translates to:
  /// **'The verification link set for this factory has no document id placeholder.'**
  String get etaQrReasonTemplateInvalid;

  /// No description provided for @etaQuantity.
  ///
  /// In en, this message translates to:
  /// **'Quantity'**
  String get etaQuantity;

  /// No description provided for @etaRate.
  ///
  /// In en, this message translates to:
  /// **'Rate'**
  String get etaRate;

  /// No description provided for @etaRateHint.
  ///
  /// In en, this message translates to:
  /// **'A percentage, e.g. 14'**
  String get etaRateHint;

  /// No description provided for @etaRatesHint.
  ///
  /// In en, this message translates to:
  /// **'Every line on an invoice picks one of these. The rate comes from here, never from the paper.'**
  String get etaRatesHint;

  /// No description provided for @etaRatesTitle.
  ///
  /// In en, this message translates to:
  /// **'The rates this factory charges'**
  String get etaRatesTitle;

  /// No description provided for @etaReceiverB.
  ///
  /// In en, this message translates to:
  /// **'A business in Egypt'**
  String get etaReceiverB;

  /// No description provided for @etaReceiverF.
  ///
  /// In en, this message translates to:
  /// **'A foreign buyer'**
  String get etaReceiverF;

  /// No description provided for @etaReceiverId.
  ///
  /// In en, this message translates to:
  /// **'Receiver registration number'**
  String get etaReceiverId;

  /// No description provided for @etaReceiverIdHint.
  ///
  /// In en, this message translates to:
  /// **'Nine digits for a business, fourteen for a person'**
  String get etaReceiverIdHint;

  /// No description provided for @etaReceiverName.
  ///
  /// In en, this message translates to:
  /// **'Receiver name'**
  String get etaReceiverName;

  /// No description provided for @etaReceiverP.
  ///
  /// In en, this message translates to:
  /// **'A person'**
  String get etaReceiverP;

  /// No description provided for @etaReceiverTitle.
  ///
  /// In en, this message translates to:
  /// **'Who the paper invoices'**
  String get etaReceiverTitle;

  /// No description provided for @etaReceiverType.
  ///
  /// In en, this message translates to:
  /// **'Receiver type'**
  String get etaReceiverType;

  /// No description provided for @etaRegionCity.
  ///
  /// In en, this message translates to:
  /// **'City or region'**
  String get etaRegionCity;

  /// No description provided for @etaRegisteredName.
  ///
  /// In en, this message translates to:
  /// **'Registered name'**
  String get etaRegisteredName;

  /// No description provided for @etaRemoved.
  ///
  /// In en, this message translates to:
  /// **'Removed'**
  String get etaRemoved;

  /// No description provided for @etaRin.
  ///
  /// In en, this message translates to:
  /// **'Registration number'**
  String get etaRin;

  /// No description provided for @etaRinHint.
  ///
  /// In en, this message translates to:
  /// **'Nine digits, as registered with the Tax Authority'**
  String get etaRinHint;

  /// No description provided for @etaSaveData.
  ///
  /// In en, this message translates to:
  /// **'Save the invoice data'**
  String get etaSaveData;

  /// No description provided for @etaSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get etaSaved;

  /// No description provided for @etaSecretStored.
  ///
  /// In en, this message translates to:
  /// **'Secret stored'**
  String get etaSecretStored;

  /// No description provided for @etaSerialPattern.
  ///
  /// In en, this message translates to:
  /// **'Flow numbers a paper as {code}-TYPE-YEAR-NUMBER. The reference sent to ETA is that number, with the prefix set below in front of it.'**
  String etaSerialPattern(Object code);

  /// No description provided for @etaSerialPrefix.
  ///
  /// In en, this message translates to:
  /// **'Serial prefix'**
  String get etaSerialPrefix;

  /// No description provided for @etaSerialPrefixHint.
  ///
  /// In en, this message translates to:
  /// **'Put in front of the paper\'s number in the reference ETA keeps. Empty means the number alone.'**
  String get etaSerialPrefixHint;

  /// No description provided for @etaSettingsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'What the Egyptian Tax Authority knows about this factory, and the rates it charges. Nothing here has a default: without a registration number and a rate, no invoice can be issued.'**
  String get etaSettingsSubtitle;

  /// No description provided for @etaSettingsTitle.
  ///
  /// In en, this message translates to:
  /// **'E-invoicing'**
  String get etaSettingsTitle;

  /// No description provided for @etaSign.
  ///
  /// In en, this message translates to:
  /// **'Sign with the company\'s token'**
  String get etaSign;

  /// No description provided for @etaSigned.
  ///
  /// In en, this message translates to:
  /// **'Signed on the operator\'s machine'**
  String get etaSigned;

  /// No description provided for @etaStatus.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get etaStatus;

  /// No description provided for @etaStreet.
  ///
  /// In en, this message translates to:
  /// **'Street'**
  String get etaStreet;

  /// No description provided for @etaSubmit.
  ///
  /// In en, this message translates to:
  /// **'Send to the Tax Authority'**
  String get etaSubmit;

  /// No description provided for @etaSubtype.
  ///
  /// In en, this message translates to:
  /// **'Subtype'**
  String get etaSubtype;

  /// No description provided for @etaSubtypeHint.
  ///
  /// In en, this message translates to:
  /// **'From the Tax Authority\'s table, e.g. V009 for a general sale'**
  String get etaSubtypeHint;

  /// No description provided for @etaTaxT1.
  ///
  /// In en, this message translates to:
  /// **'Value added tax'**
  String get etaTaxT1;

  /// No description provided for @etaTaxT10.
  ///
  /// In en, this message translates to:
  /// **'Municipality fees'**
  String get etaTaxT10;

  /// No description provided for @etaTaxT11.
  ///
  /// In en, this message translates to:
  /// **'Medical insurance fee'**
  String get etaTaxT11;

  /// No description provided for @etaTaxT12.
  ///
  /// In en, this message translates to:
  /// **'Other fees'**
  String get etaTaxT12;

  /// No description provided for @etaTaxT2.
  ///
  /// In en, this message translates to:
  /// **'Table tax, percentage'**
  String get etaTaxT2;

  /// No description provided for @etaTaxT3.
  ///
  /// In en, this message translates to:
  /// **'Table tax, fixed amount'**
  String get etaTaxT3;

  /// No description provided for @etaTaxT4.
  ///
  /// In en, this message translates to:
  /// **'Withholding tax'**
  String get etaTaxT4;

  /// No description provided for @etaTaxT5.
  ///
  /// In en, this message translates to:
  /// **'Stamping tax, percentage'**
  String get etaTaxT5;

  /// No description provided for @etaTaxT6.
  ///
  /// In en, this message translates to:
  /// **'Stamping tax, fixed amount'**
  String get etaTaxT6;

  /// No description provided for @etaTaxT7.
  ///
  /// In en, this message translates to:
  /// **'Entertainment tax'**
  String get etaTaxT7;

  /// No description provided for @etaTaxT8.
  ///
  /// In en, this message translates to:
  /// **'Resource development fee'**
  String get etaTaxT8;

  /// No description provided for @etaTaxT9.
  ///
  /// In en, this message translates to:
  /// **'Service charges'**
  String get etaTaxT9;

  /// No description provided for @etaTaxLabel.
  ///
  /// In en, this message translates to:
  /// **'Rate used'**
  String get etaTaxLabel;

  /// No description provided for @etaUnitPrice.
  ///
  /// In en, this message translates to:
  /// **'Unit price'**
  String get etaUnitPrice;

  /// No description provided for @etaUnitType.
  ///
  /// In en, this message translates to:
  /// **'Unit'**
  String get etaUnitType;

  /// No description provided for @etaVerificationUrl.
  ///
  /// In en, this message translates to:
  /// **'Verification link'**
  String get etaVerificationUrl;

  /// No description provided for @etaVerificationUrlHint.
  ///
  /// In en, this message translates to:
  /// **'The address a reader reaches when scanning the QR. It must contain {uuid} and may contain {longId}.'**
  String etaVerificationUrlHint(Object longId, Object uuid);

  /// No description provided for @etaWhen.
  ///
  /// In en, this message translates to:
  /// **'When'**
  String get etaWhen;

  /// No description provided for @flowApprovedByNoDate.
  ///
  /// In en, this message translates to:
  /// **'Approved by {name}'**
  String flowApprovedByNoDate(Object name);

  /// No description provided for @integrationsCallFallback.
  ///
  /// In en, this message translates to:
  /// **'A call'**
  String get integrationsCallFallback;

  /// No description provided for @integrationsCallTitle.
  ///
  /// In en, this message translates to:
  /// **'{event}'**
  String integrationsCallTitle(Object event);

  /// No description provided for @integrationsConnect.
  ///
  /// In en, this message translates to:
  /// **'Connect'**
  String get integrationsConnect;

  /// No description provided for @integrationsConnectOwn.
  ///
  /// In en, this message translates to:
  /// **'Connect your own account'**
  String get integrationsConnectOwn;

  /// No description provided for @integrationsConnectOwnHint.
  ///
  /// In en, this message translates to:
  /// **'Add your own account at the outside system. It belongs to you, it is used only when you send a paper through it, and every use is written down with your name on it.'**
  String get integrationsConnectOwnHint;

  /// No description provided for @integrationsConnection.
  ///
  /// In en, this message translates to:
  /// **'Connection'**
  String get integrationsConnection;

  /// No description provided for @integrationsConnectionsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Your own account at each system Flow talks to. The secret is yours: nobody else uses it unless you share it or hand it on, and no one, not even an administrator, can read it.'**
  String get integrationsConnectionsSubtitle;

  /// No description provided for @integrationsConnectionsTitle.
  ///
  /// In en, this message translates to:
  /// **'My connections'**
  String get integrationsConnectionsTitle;

  /// No description provided for @integrationsCreatedFor.
  ///
  /// In en, this message translates to:
  /// **'Raised for'**
  String get integrationsCreatedFor;

  /// No description provided for @integrationsDocumentType.
  ///
  /// In en, this message translates to:
  /// **'Document type'**
  String get integrationsDocumentType;

  /// No description provided for @integrationsEventCode.
  ///
  /// In en, this message translates to:
  /// **'Event code: {code}'**
  String integrationsEventCode(Object code);

  /// No description provided for @integrationsEventKindConnectionTest.
  ///
  /// In en, this message translates to:
  /// **'The connection was tested'**
  String get integrationsEventKindConnectionTest;

  /// No description provided for @integrationsEventKindDocumentSend.
  ///
  /// In en, this message translates to:
  /// **'A paper was sent through the connection'**
  String get integrationsEventKindDocumentSend;

  /// No description provided for @integrationsEventKindSourcePull.
  ///
  /// In en, this message translates to:
  /// **'Records were read from the service'**
  String get integrationsEventKindSourcePull;

  /// No description provided for @integrationsEventKindUpdateFields.
  ///
  /// In en, this message translates to:
  /// **'Fills the paper\'s fields'**
  String get integrationsEventKindUpdateFields;

  /// No description provided for @integrationsEveryConnection.
  ///
  /// In en, this message translates to:
  /// **'Every connection in the installation'**
  String get integrationsEveryConnection;

  /// No description provided for @integrationsEveryConnectionHint.
  ///
  /// In en, this message translates to:
  /// **'You can see that a connection exists, who owns it and whether it is healthy. You cannot read or use its secret, and you cannot read a paper\'s data through it.'**
  String get integrationsEveryConnectionHint;

  /// No description provided for @integrationsFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get integrationsFactory;

  /// No description provided for @integrationsFieldMap.
  ///
  /// In en, this message translates to:
  /// **'Field map'**
  String get integrationsFieldMap;

  /// No description provided for @integrationsFieldMapHint.
  ///
  /// In en, this message translates to:
  /// **'One per line, payload token = paper field. Example: invoiceNumber = invoiceNo'**
  String get integrationsFieldMapHint;

  /// No description provided for @integrationsHealthHealthy.
  ///
  /// In en, this message translates to:
  /// **'Healthy'**
  String get integrationsHealthHealthy;

  /// No description provided for @integrationsHealthUnhealthy.
  ///
  /// In en, this message translates to:
  /// **'Not answering'**
  String get integrationsHealthUnhealthy;

  /// No description provided for @integrationsHealthUnknown.
  ///
  /// In en, this message translates to:
  /// **'Not tested'**
  String get integrationsHealthUnknown;

  /// No description provided for @integrationsIdempotencyField.
  ///
  /// In en, this message translates to:
  /// **'Idempotency field'**
  String get integrationsIdempotencyField;

  /// No description provided for @integrationsIdempotencyHint.
  ///
  /// In en, this message translates to:
  /// **'The payload field that decides whether this event was already received. The same value twice never makes a second paper.'**
  String get integrationsIdempotencyHint;

  /// No description provided for @integrationsKeyedOn.
  ///
  /// In en, this message translates to:
  /// **'keyed on {field}'**
  String integrationsKeyedOn(Object field);

  /// No description provided for @integrationsMappingBecomes.
  ///
  /// In en, this message translates to:
  /// **'The payload becomes'**
  String get integrationsMappingBecomes;

  /// No description provided for @integrationsMappingRemoved.
  ///
  /// In en, this message translates to:
  /// **'The mapping is gone'**
  String get integrationsMappingRemoved;

  /// No description provided for @integrationsMappings.
  ///
  /// In en, this message translates to:
  /// **'What an incoming payload becomes'**
  String get integrationsMappings;

  /// No description provided for @integrationsMappingsHint.
  ///
  /// In en, this message translates to:
  /// **'Every inbound payload is turned into a paper by the mapping below. Nothing about the payload\'s shape is written in code: the type, the factory, the person it is raised for and the field map are entered here.'**
  String get integrationsMappingsHint;

  /// No description provided for @integrationsMine.
  ///
  /// In en, this message translates to:
  /// **'My connections'**
  String get integrationsMine;

  /// No description provided for @integrationsMineShort.
  ///
  /// In en, this message translates to:
  /// **'Mine'**
  String get integrationsMineShort;

  /// No description provided for @integrationsNoAnswer.
  ///
  /// In en, this message translates to:
  /// **'No answer was recorded.'**
  String get integrationsNoAnswer;

  /// No description provided for @integrationsNoConnectionHint.
  ///
  /// In en, this message translates to:
  /// **'A connection is added from the account that has the right to configure integrations.'**
  String get integrationsNoConnectionHint;

  /// No description provided for @integrationsNoConnectionTitle.
  ///
  /// In en, this message translates to:
  /// **'You have no connection yet'**
  String get integrationsNoConnectionTitle;

  /// No description provided for @integrationsNoFactoriesYet.
  ///
  /// In en, this message translates to:
  /// **'No factories yet. An administrator creates them on the Factories screen, and a paper needs one.'**
  String get integrationsNoFactoriesYet;

  /// No description provided for @integrationsNoMappings.
  ///
  /// In en, this message translates to:
  /// **'No mapping yet, so an incoming payload has nothing to become.'**
  String get integrationsNoMappings;

  /// No description provided for @integrationsNoPayload.
  ///
  /// In en, this message translates to:
  /// **'No payload was recorded.'**
  String get integrationsNoPayload;

  /// No description provided for @integrationsNoSealBody.
  ///
  /// In en, this message translates to:
  /// **'There is no INTEGRATION_SECRET_KEY in the server environment, so a secret cannot be sealed and nothing that needs one can be saved. An administrator sets that key in the server environment and restarts the API; the key is never entered on this screen.'**
  String get integrationsNoSealBody;

  /// No description provided for @integrationsNoSealHint.
  ///
  /// In en, this message translates to:
  /// **'Not available until the installation has INTEGRATION_SECRET_KEY.'**
  String get integrationsNoSealHint;

  /// No description provided for @integrationsNoSealTitle.
  ///
  /// In en, this message translates to:
  /// **'This installation cannot store a secret yet'**
  String get integrationsNoSealTitle;

  /// No description provided for @integrationsNoSendable.
  ///
  /// In en, this message translates to:
  /// **'No connection of yours can send this paper yet.'**
  String get integrationsNoSendable;

  /// No description provided for @integrationsNoShares.
  ///
  /// In en, this message translates to:
  /// **'Not shared with anybody.'**
  String get integrationsNoShares;

  /// No description provided for @integrationsNoTypesYet.
  ///
  /// In en, this message translates to:
  /// **'No document types yet. An administrator creates them on the Document types screen, then a payload can become a paper of that type.'**
  String get integrationsNoTypesYet;

  /// No description provided for @integrationsOwner.
  ///
  /// In en, this message translates to:
  /// **'Owner'**
  String get integrationsOwner;

  /// No description provided for @integrationsOwnerIs.
  ///
  /// In en, this message translates to:
  /// **'Owner: {name}'**
  String integrationsOwnerIs(Object name);

  /// No description provided for @integrationsPerson.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get integrationsPerson;

  /// No description provided for @integrationsRawNote.
  ///
  /// In en, this message translates to:
  /// **'Raw, exactly as it travelled. Nothing here is translated or rewritten.'**
  String get integrationsRawNote;

  /// No description provided for @integrationsReachedAs.
  ///
  /// In en, this message translates to:
  /// **'Reached as'**
  String get integrationsReachedAs;

  /// No description provided for @integrationsReasonKindConnectionDisabled.
  ///
  /// In en, this message translates to:
  /// **'Connection turned off'**
  String get integrationsReasonKindConnectionDisabled;

  /// No description provided for @integrationsReasonKindConnectionRevoked.
  ///
  /// In en, this message translates to:
  /// **'Stopped connection'**
  String get integrationsReasonKindConnectionRevoked;

  /// No description provided for @integrationsReasonKindShareRevoked.
  ///
  /// In en, this message translates to:
  /// **'Stopped share'**
  String get integrationsReasonKindShareRevoked;

  /// No description provided for @integrationsReasonKindTokenRevoked.
  ///
  /// In en, this message translates to:
  /// **'Revoked token'**
  String get integrationsReasonKindTokenRevoked;

  /// No description provided for @integrationsRequiredFields.
  ///
  /// In en, this message translates to:
  /// **'Required fields'**
  String get integrationsRequiredFields;

  /// No description provided for @integrationsRequiredHint.
  ///
  /// In en, this message translates to:
  /// **'Comma separated. A payload missing one is refused with the field named.'**
  String get integrationsRequiredHint;

  /// No description provided for @integrationsRevokedNotice.
  ///
  /// In en, this message translates to:
  /// **'The connection is stopped'**
  String get integrationsRevokedNotice;

  /// No description provided for @integrationsRole.
  ///
  /// In en, this message translates to:
  /// **'Role'**
  String get integrationsRole;

  /// No description provided for @integrationsSend.
  ///
  /// In en, this message translates to:
  /// **'Send through a connection'**
  String get integrationsSend;

  /// No description provided for @integrationsSendBody.
  ///
  /// In en, this message translates to:
  /// **'The paper travels on that person\'s account. The call is written down with both names on it.'**
  String get integrationsSendBody;

  /// No description provided for @integrationsSendOwnedBy.
  ///
  /// In en, this message translates to:
  /// **'{name}\'s connection'**
  String integrationsSendOwnedBy(Object name);

  /// No description provided for @integrationsSendThrough.
  ///
  /// In en, this message translates to:
  /// **'Send through {name}'**
  String integrationsSendThrough(Object name);

  /// No description provided for @integrationsSendTitle.
  ///
  /// In en, this message translates to:
  /// **'Send through a connection'**
  String get integrationsSendTitle;

  /// No description provided for @integrationsShare.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get integrationsShare;

  /// No description provided for @integrationsShareRevoked.
  ///
  /// In en, this message translates to:
  /// **'The share is stopped'**
  String get integrationsShareRevoked;

  /// No description provided for @integrationsShareWith.
  ///
  /// In en, this message translates to:
  /// **'Share with'**
  String get integrationsShareWith;

  /// No description provided for @integrationsSharedBy.
  ///
  /// In en, this message translates to:
  /// **'Shared by {name}'**
  String integrationsSharedBy(Object name);

  /// No description provided for @integrationsSharedWithMe.
  ///
  /// In en, this message translates to:
  /// **'Shared with me'**
  String get integrationsSharedWithMe;

  /// No description provided for @integrationsSharedWithMeHint.
  ///
  /// In en, this message translates to:
  /// **'Somebody gave you their connection. You can use it on a paper you can open, and you see whose it is every time.'**
  String get integrationsSharedWithMeHint;

  /// No description provided for @integrationsSharing.
  ///
  /// In en, this message translates to:
  /// **'Sharing'**
  String get integrationsSharing;

  /// No description provided for @integrationsSharingHint.
  ///
  /// In en, this message translates to:
  /// **'Nobody sees this connection until you share it. A share can be taken back at any moment, and the calls waiting on it stop with it.'**
  String get integrationsSharingHint;

  /// No description provided for @integrationsStatusCode.
  ///
  /// In en, this message translates to:
  /// **'Status code'**
  String get integrationsStatusCode;

  /// No description provided for @integrationsStop.
  ///
  /// In en, this message translates to:
  /// **'Stop this connection'**
  String get integrationsStop;

  /// No description provided for @integrationsStopBody.
  ///
  /// In en, this message translates to:
  /// **'Its tokens stop working, the calls still waiting become dead letters that say why, and the papers it produced are untouched.'**
  String get integrationsStopBody;

  /// No description provided for @integrationsStopHint.
  ///
  /// In en, this message translates to:
  /// **'Stopping ends its tokens and the calls waiting on it, and takes it out of every screen. The papers it produced stay where they are.'**
  String get integrationsStopHint;

  /// No description provided for @integrationsStopSharing.
  ///
  /// In en, this message translates to:
  /// **'Stop sharing'**
  String get integrationsStopSharing;

  /// No description provided for @integrationsStopTitle.
  ///
  /// In en, this message translates to:
  /// **'Stop this connection?'**
  String get integrationsStopTitle;

  /// No description provided for @integrationsSubjectKindRole.
  ///
  /// In en, this message translates to:
  /// **'A role'**
  String get integrationsSubjectKindRole;

  /// No description provided for @integrationsSubjectKindSite.
  ///
  /// In en, this message translates to:
  /// **'A factory'**
  String get integrationsSubjectKindSite;

  /// No description provided for @integrationsSubjectKindUser.
  ///
  /// In en, this message translates to:
  /// **'A person'**
  String get integrationsSubjectKindUser;

  /// No description provided for @integrationsTest.
  ///
  /// In en, this message translates to:
  /// **'Test'**
  String get integrationsTest;

  /// No description provided for @integrationsTestFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed: {error}'**
  String integrationsTestFailed(Object error);

  /// No description provided for @integrationsTestOk.
  ///
  /// In en, this message translates to:
  /// **'Answered in {ms} ms'**
  String integrationsTestOk(Object ms);

  /// No description provided for @integrationsUsedBy.
  ///
  /// In en, this message translates to:
  /// **'Used by'**
  String get integrationsUsedBy;

  /// No description provided for @integrationsViaOwn.
  ///
  /// In en, this message translates to:
  /// **'Own connection'**
  String get integrationsViaOwn;

  /// No description provided for @integrationsViaShare.
  ///
  /// In en, this message translates to:
  /// **'Shared connection'**
  String get integrationsViaShare;

  /// No description provided for @integrationsWhatCameBack.
  ///
  /// In en, this message translates to:
  /// **'What came back'**
  String get integrationsWhatCameBack;

  /// No description provided for @integrationsWhatCameIn.
  ///
  /// In en, this message translates to:
  /// **'What came in'**
  String get integrationsWhatCameIn;

  /// No description provided for @integrationsWhatWentOut.
  ///
  /// In en, this message translates to:
  /// **'What went out'**
  String get integrationsWhatWentOut;

  /// No description provided for @navEInvoicing.
  ///
  /// In en, this message translates to:
  /// **'E-invoicing'**
  String get navEInvoicing;

  /// No description provided for @notificationsEventsAutomationRunFailed.
  ///
  /// In en, this message translates to:
  /// **'The automation {workflow} stopped before it finished'**
  String notificationsEventsAutomationRunFailed(Object workflow);

  /// No description provided for @notificationsEventsChatMessage.
  ///
  /// In en, this message translates to:
  /// **'A new message on a paper you are on'**
  String get notificationsEventsChatMessage;

  /// No description provided for @notificationsEventsPaperSpawned.
  ///
  /// In en, this message translates to:
  /// **'{type} {number} was raised from {parentNumber}'**
  String notificationsEventsPaperSpawned(
    Object number,
    Object parentNumber,
    Object type,
  );

  /// No description provided for @notificationsEventsUnknownEvent.
  ///
  /// In en, this message translates to:
  /// **'A notice about {type} {number}'**
  String notificationsEventsUnknownEvent(Object number, Object type);

  /// No description provided for @workflowsFULLN9.
  ///
  /// In en, this message translates to:
  /// **'Full nine-stage approval'**
  String get workflowsFULLN9;

  /// No description provided for @workflowsPRN2.
  ///
  /// In en, this message translates to:
  /// **'Purchase requisition, two stages then purchasing'**
  String get workflowsPRN2;

  /// No description provided for @auditActionPublish.
  ///
  /// In en, this message translates to:
  /// **'Published the workflow'**
  String get auditActionPublish;

  /// No description provided for @auditActionSaveDefinition.
  ///
  /// In en, this message translates to:
  /// **'Saved the workflow definition'**
  String get auditActionSaveDefinition;

  /// No description provided for @auditActionPause.
  ///
  /// In en, this message translates to:
  /// **'Paused the workflow'**
  String get auditActionPause;

  /// No description provided for @auditActionResume.
  ///
  /// In en, this message translates to:
  /// **'Resumed the workflow'**
  String get auditActionResume;

  /// No description provided for @auditActionArchive.
  ///
  /// In en, this message translates to:
  /// **'Archived the workflow'**
  String get auditActionArchive;

  /// No description provided for @auditActionIssueToken.
  ///
  /// In en, this message translates to:
  /// **'Issued a workflow token'**
  String get auditActionIssueToken;

  /// No description provided for @auditActionReplay.
  ///
  /// In en, this message translates to:
  /// **'Replayed the failed step'**
  String get auditActionReplay;

  /// No description provided for @auditEntityAutomationWorkflow.
  ///
  /// In en, this message translates to:
  /// **'Automation workflow'**
  String get auditEntityAutomationWorkflow;

  /// No description provided for @auditEntityAutomationRun.
  ///
  /// In en, this message translates to:
  /// **'Automation run'**
  String get auditEntityAutomationRun;

  /// No description provided for @auditEntityAutomationStep.
  ///
  /// In en, this message translates to:
  /// **'Automation step'**
  String get auditEntityAutomationStep;

  /// No description provided for @archiveDiscard.
  ///
  /// In en, this message translates to:
  /// **'Discard'**
  String get archiveDiscard;

  /// No description provided for @archiveDiscardBody.
  ///
  /// In en, this message translates to:
  /// **'What you typed will be lost.'**
  String get archiveDiscardBody;

  /// No description provided for @archiveDiscardTitle.
  ///
  /// In en, this message translates to:
  /// **'Discard this record?'**
  String get archiveDiscardTitle;

  /// No description provided for @archiveKeepEditing.
  ///
  /// In en, this message translates to:
  /// **'Keep editing'**
  String get archiveKeepEditing;

  /// No description provided for @auditActionAddEndpoint.
  ///
  /// In en, this message translates to:
  /// **'Added an endpoint'**
  String get auditActionAddEndpoint;

  /// No description provided for @auditActionAddMapping.
  ///
  /// In en, this message translates to:
  /// **'Added a mapping'**
  String get auditActionAddMapping;

  /// No description provided for @auditActionAddSource.
  ///
  /// In en, this message translates to:
  /// **'Added a source'**
  String get auditActionAddSource;

  /// No description provided for @auditActionAdminEndSessions.
  ///
  /// In en, this message translates to:
  /// **'Ended sessions'**
  String get auditActionAdminEndSessions;

  /// No description provided for @auditActionAdminResetPassword.
  ///
  /// In en, this message translates to:
  /// **'Reset a password'**
  String get auditActionAdminResetPassword;

  /// No description provided for @auditActionAnnounce.
  ///
  /// In en, this message translates to:
  /// **'Sent an announcement'**
  String get auditActionAnnounce;

  /// No description provided for @auditActionAutomationSetField.
  ///
  /// In en, this message translates to:
  /// **'Set a field by automation'**
  String get auditActionAutomationSetField;

  /// No description provided for @auditActionBreakGlass.
  ///
  /// In en, this message translates to:
  /// **'Opened an emergency access'**
  String get auditActionBreakGlass;

  /// No description provided for @auditActionConnect.
  ///
  /// In en, this message translates to:
  /// **'Connected an account'**
  String get auditActionConnect;

  /// No description provided for @auditActionDeleteDraft.
  ///
  /// In en, this message translates to:
  /// **'Deleted a draft'**
  String get auditActionDeleteDraft;

  /// No description provided for @auditActionDownloadAll.
  ///
  /// In en, this message translates to:
  /// **'Downloaded all files'**
  String get auditActionDownloadAll;

  /// No description provided for @auditActionExport.
  ///
  /// In en, this message translates to:
  /// **'Exported'**
  String get auditActionExport;

  /// No description provided for @auditActionForward.
  ///
  /// In en, this message translates to:
  /// **'Forwarded'**
  String get auditActionForward;

  /// No description provided for @auditActionGenerate.
  ///
  /// In en, this message translates to:
  /// **'Generated'**
  String get auditActionGenerate;

  /// No description provided for @auditActionImport.
  ///
  /// In en, this message translates to:
  /// **'Imported'**
  String get auditActionImport;

  /// No description provided for @auditActionManualReminder.
  ///
  /// In en, this message translates to:
  /// **'Sent a reminder'**
  String get auditActionManualReminder;

  /// No description provided for @auditActionPaperReceived.
  ///
  /// In en, this message translates to:
  /// **'Received the paper original'**
  String get auditActionPaperReceived;

  /// No description provided for @auditActionPaperSent.
  ///
  /// In en, this message translates to:
  /// **'Sent the paper original'**
  String get auditActionPaperSent;

  /// No description provided for @auditActionPaperTransfer.
  ///
  /// In en, this message translates to:
  /// **'Transferred the paper original'**
  String get auditActionPaperTransfer;

  /// No description provided for @auditActionPrinted.
  ///
  /// In en, this message translates to:
  /// **'Printed'**
  String get auditActionPrinted;

  /// No description provided for @auditActionReassign.
  ///
  /// In en, this message translates to:
  /// **'Reassigned a stage'**
  String get auditActionReassign;

  /// No description provided for @auditActionReferenceUpdated.
  ///
  /// In en, this message translates to:
  /// **'Wrote a reference field'**
  String get auditActionReferenceUpdated;

  /// No description provided for @auditActionRegisterDuplicate.
  ///
  /// In en, this message translates to:
  /// **'Registered a duplicate'**
  String get auditActionRegisterDuplicate;

  /// No description provided for @auditActionReject.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get auditActionReject;

  /// No description provided for @auditActionRemoveMapping.
  ///
  /// In en, this message translates to:
  /// **'Removed a mapping'**
  String get auditActionRemoveMapping;

  /// No description provided for @auditActionRemoveSignature.
  ///
  /// In en, this message translates to:
  /// **'Removed a signature'**
  String get auditActionRemoveSignature;

  /// No description provided for @auditActionActivateSignature.
  ///
  /// In en, this message translates to:
  /// **'Made a signature active'**
  String get auditActionActivateSignature;

  /// No description provided for @auditActionCreateSignature.
  ///
  /// In en, this message translates to:
  /// **'Added a signature'**
  String get auditActionCreateSignature;

  /// No description provided for @auditActionReplaceSignature.
  ///
  /// In en, this message translates to:
  /// **'Replaced their signature'**
  String get auditActionReplaceSignature;

  /// No description provided for @auditActionSetSignature.
  ///
  /// In en, this message translates to:
  /// **'Set their signature'**
  String get auditActionSetSignature;

  /// No description provided for @auditActionUpdateSignature.
  ///
  /// In en, this message translates to:
  /// **'Changed a signature'**
  String get auditActionUpdateSignature;

  /// No description provided for @auditActionRequest.
  ///
  /// In en, this message translates to:
  /// **'Requested access'**
  String get auditActionRequest;

  /// No description provided for @auditActionRevoke.
  ///
  /// In en, this message translates to:
  /// **'Revoked a token'**
  String get auditActionRevoke;

  /// No description provided for @auditActionRevokeShare.
  ///
  /// In en, this message translates to:
  /// **'Revoked a share'**
  String get auditActionRevokeShare;

  /// No description provided for @auditActionSetBudget.
  ///
  /// In en, this message translates to:
  /// **'Set a budget'**
  String get auditActionSetBudget;

  /// No description provided for @auditActionShare.
  ///
  /// In en, this message translates to:
  /// **'Shared'**
  String get auditActionShare;

  /// No description provided for @auditActionSign.
  ///
  /// In en, this message translates to:
  /// **'Signed'**
  String get auditActionSign;

  /// No description provided for @auditActionSpawnedFromParent.
  ///
  /// In en, this message translates to:
  /// **'Raised from a parent paper'**
  String get auditActionSpawnedFromParent;

  /// No description provided for @auditActionUse.
  ///
  /// In en, this message translates to:
  /// **'Used'**
  String get auditActionUse;

  /// No description provided for @auditActionVersion.
  ///
  /// In en, this message translates to:
  /// **'Saved a version'**
  String get auditActionVersion;

  /// No description provided for @auditEntityAccessRequest.
  ///
  /// In en, this message translates to:
  /// **'Access request'**
  String get auditEntityAccessRequest;

  /// No description provided for @auditEntityAccessRule.
  ///
  /// In en, this message translates to:
  /// **'Access rule'**
  String get auditEntityAccessRule;

  /// No description provided for @auditEntityAnnouncement.
  ///
  /// In en, this message translates to:
  /// **'Announcement'**
  String get auditEntityAnnouncement;

  /// No description provided for @auditEntityArchivePolicy.
  ///
  /// In en, this message translates to:
  /// **'Archive policy'**
  String get auditEntityArchivePolicy;

  /// No description provided for @auditEntityConfiguration.
  ///
  /// In en, this message translates to:
  /// **'Configuration'**
  String get auditEntityConfiguration;

  /// No description provided for @auditEntityDepartment.
  ///
  /// In en, this message translates to:
  /// **'Department'**
  String get auditEntityDepartment;

  /// No description provided for @auditEntityDepartmentBudget.
  ///
  /// In en, this message translates to:
  /// **'Department budget'**
  String get auditEntityDepartmentBudget;

  /// No description provided for @auditEntityDocumentInvoice.
  ///
  /// In en, this message translates to:
  /// **'Invoice'**
  String get auditEntityDocumentInvoice;

  /// No description provided for @auditEntityEtaDocument.
  ///
  /// In en, this message translates to:
  /// **'Tax Authority document'**
  String get auditEntityEtaDocument;

  /// No description provided for @auditEntityEtaIssuerProfile.
  ///
  /// In en, this message translates to:
  /// **'Tax Authority profile'**
  String get auditEntityEtaIssuerProfile;

  /// No description provided for @auditEntityEtaSubmission.
  ///
  /// In en, this message translates to:
  /// **'Tax Authority submission'**
  String get auditEntityEtaSubmission;

  /// No description provided for @auditEntityEtaTaxCode.
  ///
  /// In en, this message translates to:
  /// **'Tax code'**
  String get auditEntityEtaTaxCode;

  /// No description provided for @auditEntityIntegration.
  ///
  /// In en, this message translates to:
  /// **'Integration'**
  String get auditEntityIntegration;

  /// No description provided for @auditEntityIntegrationCall.
  ///
  /// In en, this message translates to:
  /// **'Integration call'**
  String get auditEntityIntegrationCall;

  /// No description provided for @auditEntityUserPaperPermissions.
  ///
  /// In en, this message translates to:
  /// **'Paper permissions'**
  String get auditEntityUserPaperPermissions;

  /// No description provided for @auditEntityWorkflow.
  ///
  /// In en, this message translates to:
  /// **'Cycle'**
  String get auditEntityWorkflow;

  /// No description provided for @auditEntryCountOne.
  ///
  /// In en, this message translates to:
  /// **'{n} entry'**
  String auditEntryCountOne(Object n);

  /// No description provided for @auditEntryCountOther.
  ///
  /// In en, this message translates to:
  /// **'{n} entries'**
  String auditEntryCountOther(Object n);

  /// No description provided for @auditFieldAddress.
  ///
  /// In en, this message translates to:
  /// **'Address'**
  String get auditFieldAddress;

  /// No description provided for @auditFieldAllocated.
  ///
  /// In en, this message translates to:
  /// **'Allocated'**
  String get auditFieldAllocated;

  /// No description provided for @auditFieldAllowSelfPayment.
  ///
  /// In en, this message translates to:
  /// **'Allow self payment'**
  String get auditFieldAllowSelfPayment;

  /// No description provided for @auditFieldAutoArchiveDays.
  ///
  /// In en, this message translates to:
  /// **'Auto archive days'**
  String get auditFieldAutoArchiveDays;

  /// No description provided for @auditFieldAutomation.
  ///
  /// In en, this message translates to:
  /// **'Automation'**
  String get auditFieldAutomation;

  /// No description provided for @auditFieldBody.
  ///
  /// In en, this message translates to:
  /// **'Body'**
  String get auditFieldBody;

  /// No description provided for @auditFieldBytes.
  ///
  /// In en, this message translates to:
  /// **'Size in bytes'**
  String get auditFieldBytes;

  /// No description provided for @auditFieldCapabilityKeys.
  ///
  /// In en, this message translates to:
  /// **'Capabilities'**
  String get auditFieldCapabilityKeys;

  /// No description provided for @auditFieldCount.
  ///
  /// In en, this message translates to:
  /// **'Count'**
  String get auditFieldCount;

  /// No description provided for @auditFieldCounts.
  ///
  /// In en, this message translates to:
  /// **'Counts'**
  String get auditFieldCounts;

  /// No description provided for @auditFieldCreatorRoles.
  ///
  /// In en, this message translates to:
  /// **'Creator roles'**
  String get auditFieldCreatorRoles;

  /// No description provided for @auditFieldDirection.
  ///
  /// In en, this message translates to:
  /// **'Direction'**
  String get auditFieldDirection;

  /// No description provided for @auditFieldDueAt.
  ///
  /// In en, this message translates to:
  /// **'Due'**
  String get auditFieldDueAt;

  /// No description provided for @auditFieldEffect.
  ///
  /// In en, this message translates to:
  /// **'Effect'**
  String get auditFieldEffect;

  /// No description provided for @auditFieldEnabled.
  ///
  /// In en, this message translates to:
  /// **'Enabled'**
  String get auditFieldEnabled;

  /// No description provided for @auditFieldEntitySet.
  ///
  /// In en, this message translates to:
  /// **'Entities'**
  String get auditFieldEntitySet;

  /// No description provided for @auditFieldEnvironment.
  ///
  /// In en, this message translates to:
  /// **'Environment'**
  String get auditFieldEnvironment;

  /// No description provided for @auditFieldError.
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get auditFieldError;

  /// No description provided for @auditFieldErrorCode.
  ///
  /// In en, this message translates to:
  /// **'Error code'**
  String get auditFieldErrorCode;

  /// No description provided for @auditFieldEvent.
  ///
  /// In en, this message translates to:
  /// **'Event'**
  String get auditFieldEvent;

  /// No description provided for @auditFieldExpiresAt.
  ///
  /// In en, this message translates to:
  /// **'Expires'**
  String get auditFieldExpiresAt;

  /// No description provided for @auditFieldField.
  ///
  /// In en, this message translates to:
  /// **'Field'**
  String get auditFieldField;

  /// No description provided for @auditFieldFiscalYear.
  ///
  /// In en, this message translates to:
  /// **'Fiscal year'**
  String get auditFieldFiscalYear;

  /// No description provided for @auditFieldGrants.
  ///
  /// In en, this message translates to:
  /// **'Grants'**
  String get auditFieldGrants;

  /// No description provided for @auditFieldHasSecret.
  ///
  /// In en, this message translates to:
  /// **'Secret set'**
  String get auditFieldHasSecret;

  /// No description provided for @auditFieldHidden.
  ///
  /// In en, this message translates to:
  /// **'Hidden'**
  String get auditFieldHidden;

  /// No description provided for @auditFieldHolders.
  ///
  /// In en, this message translates to:
  /// **'Holders'**
  String get auditFieldHolders;

  /// No description provided for @auditFieldHttpStatus.
  ///
  /// In en, this message translates to:
  /// **'HTTP status'**
  String get auditFieldHttpStatus;

  /// No description provided for @auditFieldInvoiceDate.
  ///
  /// In en, this message translates to:
  /// **'Invoice date'**
  String get auditFieldInvoiceDate;

  /// No description provided for @auditFieldIssues.
  ///
  /// In en, this message translates to:
  /// **'Issues'**
  String get auditFieldIssues;

  /// No description provided for @auditFieldJobTitle.
  ///
  /// In en, this message translates to:
  /// **'Job title'**
  String get auditFieldJobTitle;

  /// No description provided for @auditFieldKey.
  ///
  /// In en, this message translates to:
  /// **'Key'**
  String get auditFieldKey;

  /// No description provided for @auditFieldKind.
  ///
  /// In en, this message translates to:
  /// **'Kind'**
  String get auditFieldKind;

  /// No description provided for @auditFieldLines.
  ///
  /// In en, this message translates to:
  /// **'Lines'**
  String get auditFieldLines;

  /// No description provided for @auditFieldMethod.
  ///
  /// In en, this message translates to:
  /// **'Method'**
  String get auditFieldMethod;

  /// No description provided for @auditFieldMime.
  ///
  /// In en, this message translates to:
  /// **'MIME type'**
  String get auditFieldMime;

  /// No description provided for @auditFieldMinAttachments.
  ///
  /// In en, this message translates to:
  /// **'Min attachments'**
  String get auditFieldMinAttachments;

  /// No description provided for @auditFieldNameAr.
  ///
  /// In en, this message translates to:
  /// **'Name in Arabic'**
  String get auditFieldNameAr;

  /// No description provided for @auditFieldNameEn.
  ///
  /// In en, this message translates to:
  /// **'Name in English'**
  String get auditFieldNameEn;

  /// No description provided for @auditFieldNote.
  ///
  /// In en, this message translates to:
  /// **'Note'**
  String get auditFieldNote;

  /// No description provided for @auditFieldNumber.
  ///
  /// In en, this message translates to:
  /// **'Number'**
  String get auditFieldNumber;

  /// No description provided for @auditFieldOnBehalfOf.
  ///
  /// In en, this message translates to:
  /// **'On behalf of'**
  String get auditFieldOnBehalfOf;

  /// No description provided for @auditFieldOverrides.
  ///
  /// In en, this message translates to:
  /// **'Overrides'**
  String get auditFieldOverrides;

  /// No description provided for @auditFieldPermission.
  ///
  /// In en, this message translates to:
  /// **'Permission'**
  String get auditFieldPermission;

  /// No description provided for @auditFieldPresent.
  ///
  /// In en, this message translates to:
  /// **'Present'**
  String get auditFieldPresent;

  /// No description provided for @auditFieldReceiver.
  ///
  /// In en, this message translates to:
  /// **'Receiver'**
  String get auditFieldReceiver;

  /// No description provided for @auditFieldRecipients.
  ///
  /// In en, this message translates to:
  /// **'Recipients'**
  String get auditFieldRecipients;

  /// No description provided for @auditFieldReferenceNo.
  ///
  /// In en, this message translates to:
  /// **'Reference number'**
  String get auditFieldReferenceNo;

  /// No description provided for @auditFieldRequired.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get auditFieldRequired;

  /// No description provided for @auditFieldRequiresSignature.
  ///
  /// In en, this message translates to:
  /// **'Needs a signature'**
  String get auditFieldRequiresSignature;

  /// No description provided for @auditFieldRevokedTokens.
  ///
  /// In en, this message translates to:
  /// **'Revoked tokens'**
  String get auditFieldRevokedTokens;

  /// No description provided for @auditFieldRoleCode.
  ///
  /// In en, this message translates to:
  /// **'Role'**
  String get auditFieldRoleCode;

  /// No description provided for @auditFieldRoleCodes.
  ///
  /// In en, this message translates to:
  /// **'Roles'**
  String get auditFieldRoleCodes;

  /// No description provided for @auditFieldServiceUrl.
  ///
  /// In en, this message translates to:
  /// **'Service URL'**
  String get auditFieldServiceUrl;

  /// No description provided for @auditFieldSessionsEnded.
  ///
  /// In en, this message translates to:
  /// **'Sessions ended'**
  String get auditFieldSessionsEnded;

  /// No description provided for @auditFieldSigned.
  ///
  /// In en, this message translates to:
  /// **'Signed'**
  String get auditFieldSigned;

  /// No description provided for @auditFieldSignedFrom.
  ///
  /// In en, this message translates to:
  /// **'Signed from'**
  String get auditFieldSignedFrom;

  /// No description provided for @auditFieldState.
  ///
  /// In en, this message translates to:
  /// **'State'**
  String get auditFieldState;

  /// No description provided for @auditFieldStatuses.
  ///
  /// In en, this message translates to:
  /// **'Statuses'**
  String get auditFieldStatuses;

  /// No description provided for @auditFieldSteps.
  ///
  /// In en, this message translates to:
  /// **'Stages'**
  String get auditFieldSteps;

  /// No description provided for @auditFieldStoppedCalls.
  ///
  /// In en, this message translates to:
  /// **'Stopped calls'**
  String get auditFieldStoppedCalls;

  /// No description provided for @auditFieldSubjectKind.
  ///
  /// In en, this message translates to:
  /// **'Subject kind'**
  String get auditFieldSubjectKind;

  /// No description provided for @auditFieldTotal.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get auditFieldTotal;

  /// No description provided for @auditFieldType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get auditFieldType;

  /// No description provided for @auditFieldTypeCodes.
  ///
  /// In en, this message translates to:
  /// **'Document types'**
  String get auditFieldTypeCodes;

  /// No description provided for @auditFieldUrl.
  ///
  /// In en, this message translates to:
  /// **'Address'**
  String get auditFieldUrl;

  /// No description provided for @auditFieldValue.
  ///
  /// In en, this message translates to:
  /// **'Value'**
  String get auditFieldValue;

  /// No description provided for @auditFieldVersionNo.
  ///
  /// In en, this message translates to:
  /// **'Version'**
  String get auditFieldVersionNo;

  /// No description provided for @auditFieldVia.
  ///
  /// In en, this message translates to:
  /// **'Via'**
  String get auditFieldVia;

  /// No description provided for @auditFieldViaAutomation.
  ///
  /// In en, this message translates to:
  /// **'Through an automation'**
  String get auditFieldViaAutomation;

  /// No description provided for @auditFieldViaShare.
  ///
  /// In en, this message translates to:
  /// **'Through a share'**
  String get auditFieldViaShare;

  /// No description provided for @auditFieldWarnings.
  ///
  /// In en, this message translates to:
  /// **'Warnings'**
  String get auditFieldWarnings;

  /// No description provided for @automationStepStatusRetrying.
  ///
  /// In en, this message translates to:
  /// **'Retrying'**
  String get automationStepStatusRetrying;

  /// No description provided for @budgetsNoLimit.
  ///
  /// In en, this message translates to:
  /// **'No limit'**
  String get budgetsNoLimit;

  /// No description provided for @budgetsNoLimitHint.
  ///
  /// In en, this message translates to:
  /// **'Zero means no limit: this line does not refuse anything.'**
  String get budgetsNoLimitHint;

  /// No description provided for @canvasBranchCondition.
  ///
  /// In en, this message translates to:
  /// **'{field} {op} {value}'**
  String canvasBranchCondition(Object field, Object op, Object value);

  /// No description provided for @canvasFieldAmount.
  ///
  /// In en, this message translates to:
  /// **'Amount'**
  String get canvasFieldAmount;

  /// No description provided for @capabilitiesNameAccessRulesManage.
  ///
  /// In en, this message translates to:
  /// **'Write the rules'**
  String get capabilitiesNameAccessRulesManage;

  /// No description provided for @capabilitiesNameAccessRulesView.
  ///
  /// In en, this message translates to:
  /// **'See the rules'**
  String get capabilitiesNameAccessRulesView;

  /// No description provided for @capabilitiesNameAdminAutomations.
  ///
  /// In en, this message translates to:
  /// **'Configure automations'**
  String get capabilitiesNameAdminAutomations;

  /// No description provided for @capabilitiesNameAdminBudgets.
  ///
  /// In en, this message translates to:
  /// **'Set budgets'**
  String get capabilitiesNameAdminBudgets;

  /// No description provided for @capabilitiesNameAdminConfigTransfer.
  ///
  /// In en, this message translates to:
  /// **'Move settings between installations'**
  String get capabilitiesNameAdminConfigTransfer;

  /// No description provided for @capabilitiesNameAdminEta.
  ///
  /// In en, this message translates to:
  /// **'Set up ETA invoicing'**
  String get capabilitiesNameAdminEta;

  /// No description provided for @capabilitiesNameAdminIntegrations.
  ///
  /// In en, this message translates to:
  /// **'Configure integrations'**
  String get capabilitiesNameAdminIntegrations;

  /// No description provided for @capabilitiesNameIntegrationsOwnAccount.
  ///
  /// In en, this message translates to:
  /// **'Link your own external account'**
  String get capabilitiesNameIntegrationsOwnAccount;

  /// No description provided for @capabilitiesNameDocumentsEtaInvoice.
  ///
  /// In en, this message translates to:
  /// **'Enter an e-invoice'**
  String get capabilitiesNameDocumentsEtaInvoice;

  /// No description provided for @capabilitiesNameDocumentsEtaSubmit.
  ///
  /// In en, this message translates to:
  /// **'Submit to the tax authority'**
  String get capabilitiesNameDocumentsEtaSubmit;

  /// No description provided for @capabilitiesNameDocumentsOpenReceipts.
  ///
  /// In en, this message translates to:
  /// **'Open receipts'**
  String get capabilitiesNameDocumentsOpenReceipts;

  /// No description provided for @capabilitiesNameDocumentsRelay.
  ///
  /// In en, this message translates to:
  /// **'Relay a returned paper'**
  String get capabilitiesNameDocumentsRelay;

  /// No description provided for @capabilitiesNameReportsMonitoring.
  ///
  /// In en, this message translates to:
  /// **'Open the monitoring board'**
  String get capabilitiesNameReportsMonitoring;

  /// No description provided for @capabilitiesNameUsersDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete accounts'**
  String get capabilitiesNameUsersDelete;

  /// No description provided for @commonNotTranslated.
  ///
  /// In en, this message translates to:
  /// **'Not available'**
  String get commonNotTranslated;

  /// No description provided for @datePick.
  ///
  /// In en, this message translates to:
  /// **'Choose a date'**
  String get datePick;

  /// No description provided for @datePickTime.
  ///
  /// In en, this message translates to:
  /// **'Choose a date and time'**
  String get datePickTime;

  /// No description provided for @datePlaceholder.
  ///
  /// In en, this message translates to:
  /// **'dd/mm/yyyy'**
  String get datePlaceholder;

  /// No description provided for @dateTimePlaceholder.
  ///
  /// In en, this message translates to:
  /// **'dd/mm/yyyy hh:mm'**
  String get dateTimePlaceholder;

  /// No description provided for @delegationReasonDelegate.
  ///
  /// In en, this message translates to:
  /// **'choose who the work is delegated to'**
  String get delegationReasonDelegate;

  /// No description provided for @delegationReasonEnd.
  ///
  /// In en, this message translates to:
  /// **'choose when the delegation ends'**
  String get delegationReasonEnd;

  /// No description provided for @delegationReasonOrder.
  ///
  /// In en, this message translates to:
  /// **'the end must come after the start'**
  String get delegationReasonOrder;

  /// No description provided for @delegationReasonStart.
  ///
  /// In en, this message translates to:
  /// **'choose when the delegation starts'**
  String get delegationReasonStart;

  /// No description provided for @delegationReasonTitle.
  ///
  /// In en, this message translates to:
  /// **'Cannot save yet'**
  String get delegationReasonTitle;

  /// No description provided for @docadminFieldKeyHint.
  ///
  /// In en, this message translates to:
  /// **'Letters and digits, starting with a lowercase letter. Capitals after the first letter are fine: deliveryDate, invoiceNumber.'**
  String get docadminFieldKeyHint;

  /// No description provided for @docadminFieldKeyInvalid.
  ///
  /// In en, this message translates to:
  /// **'A key starts with a lowercase letter and holds no spaces or underscores.'**
  String get docadminFieldKeyInvalid;

  /// No description provided for @docadminFieldRole.
  ///
  /// In en, this message translates to:
  /// **'Who fills it'**
  String get docadminFieldRole;

  /// No description provided for @docadminFieldRoleHint.
  ///
  /// In en, this message translates to:
  /// **'A reference field is written by a system outside Flow, after the paper has moved.'**
  String get docadminFieldRoleHint;

  /// No description provided for @docadminReasonCode.
  ///
  /// In en, this message translates to:
  /// **'the code needs 2 to 6 capital letters'**
  String get docadminReasonCode;

  /// No description provided for @docadminReasonDuplicateKey.
  ///
  /// In en, this message translates to:
  /// **'two fields share a key'**
  String get docadminReasonDuplicateKey;

  /// No description provided for @docadminReasonFieldKey.
  ///
  /// In en, this message translates to:
  /// **'field {n} has a key that starts with a lowercase letter and holds no spaces'**
  String docadminReasonFieldKey(Object n);

  /// No description provided for @docadminReasonFieldLabels.
  ///
  /// In en, this message translates to:
  /// **'field {n} needs both an English and an Arabic label'**
  String docadminReasonFieldLabels(Object n);

  /// No description provided for @docadminReasonFieldSelect.
  ///
  /// In en, this message translates to:
  /// **'field {n} is a choice field with no choices'**
  String docadminReasonFieldSelect(Object n);

  /// No description provided for @docadminReasonNameAr.
  ///
  /// In en, this message translates to:
  /// **'the Arabic name needs at least two letters'**
  String get docadminReasonNameAr;

  /// No description provided for @docadminReasonNameEn.
  ///
  /// In en, this message translates to:
  /// **'the English name needs at least two letters'**
  String get docadminReasonNameEn;

  /// No description provided for @docadminReasonRoles.
  ///
  /// In en, this message translates to:
  /// **'at least one role must be able to create the paper'**
  String get docadminReasonRoles;

  /// No description provided for @docadminReasonSteps.
  ///
  /// In en, this message translates to:
  /// **'the cycle needs at least one stage'**
  String get docadminReasonSteps;

  /// No description provided for @docadminReasonTitle.
  ///
  /// In en, this message translates to:
  /// **'Cannot save yet'**
  String get docadminReasonTitle;

  /// No description provided for @docadminRoleApprover.
  ///
  /// In en, this message translates to:
  /// **'The person filling the form'**
  String get docadminRoleApprover;

  /// No description provided for @docadminRoleReference.
  ///
  /// In en, this message translates to:
  /// **'A system outside Flow'**
  String get docadminRoleReference;

  /// No description provided for @errorsDetailBudgetCurrency.
  ///
  /// In en, this message translates to:
  /// **'The {budgetTypeNameEn} budget for {budgetDepartmentEn} in {budgetYear} is kept in {currency}, and this paper is in {paperCurrency}. The two amounts cannot be compared: set the paper\'s currency to {currency}, or keep the budget in {paperCurrency}.'**
  String errorsDetailBudgetCurrency(
    Object budgetDepartmentAr,
    Object budgetDepartmentEn,
    Object budgetTypeNameAr,
    Object budgetTypeNameEn,
    Object budgetYear,
    Object currency,
    Object paperCurrency,
  );

  /// No description provided for @errorsDetailLinkedParentNotApproved.
  ///
  /// In en, this message translates to:
  /// **'This paper is linked to {parentNumber} ({parentStatus}), which is not approved yet.'**
  String errorsDetailLinkedParentNotApproved(
    Object parentNumber,
    Object parentStatus,
  );

  /// No description provided for @errorsDetailOverBudget.
  ///
  /// In en, this message translates to:
  /// **'This paper asks for {amount} {currency}, and the {budgetTypeNameEn} budget for {budgetDepartmentEn} in {budgetYear} has {remaining} {currency} left. Raise the budget, or lower the amount, then send it again.'**
  String errorsDetailOverBudget(
    Object amount,
    Object budgetDepartmentAr,
    Object budgetDepartmentEn,
    Object budgetTypeNameAr,
    Object budgetTypeNameEn,
    Object budgetYear,
    Object currency,
    Object remaining,
  );

  /// No description provided for @errorsDetailPaperOutOfReach.
  ///
  /// In en, this message translates to:
  /// **'The paper is outside the factories this account can reach, so nothing was run.'**
  String get errorsDetailPaperOutOfReach;

  /// No description provided for @errorsDetailPaperSubmitRefused.
  ///
  /// In en, this message translates to:
  /// **'The paper was raised but could not be sent on: the account this workflow acts as is not allowed to send it.'**
  String get errorsDetailPaperSubmitRefused;

  /// No description provided for @errorsDetailRoleTaken.
  ///
  /// In en, this message translates to:
  /// **'That role was claimed by someone else a moment ago. Choose another role, or ask the Administrator to give it to them.'**
  String get errorsDetailRoleTaken;

  /// No description provided for @etaCodeOnly.
  ///
  /// In en, this message translates to:
  /// **'The Tax Authority answered with a code and no message.'**
  String get etaCodeOnly;

  /// No description provided for @etaMessageMissing.
  ///
  /// In en, this message translates to:
  /// **'No message from the Tax Authority.'**
  String get etaMessageMissing;

  /// No description provided for @etaOutcomeAccepted.
  ///
  /// In en, this message translates to:
  /// **'Accepted'**
  String get etaOutcomeAccepted;

  /// No description provided for @etaOutcomeFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get etaOutcomeFailed;

  /// No description provided for @etaOutcomeRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get etaOutcomeRejected;

  /// No description provided for @etaOutcomeLabel.
  ///
  /// In en, this message translates to:
  /// **'Outcome'**
  String get etaOutcomeLabel;

  /// No description provided for @etaOutcomeUnknown.
  ///
  /// In en, this message translates to:
  /// **'Sent, the answer was not recognised'**
  String get etaOutcomeUnknown;

  /// No description provided for @integrationsEventKindPushDocument.
  ///
  /// In en, this message translates to:
  /// **'Sends the paper and takes its code'**
  String get integrationsEventKindPushDocument;

  /// No description provided for @linkAddRule.
  ///
  /// In en, this message translates to:
  /// **'Add the rule'**
  String get linkAddRule;

  /// No description provided for @linkCodeField.
  ///
  /// In en, this message translates to:
  /// **'The code comes back in'**
  String get linkCodeField;

  /// No description provided for @linkCodeFieldHint.
  ///
  /// In en, this message translates to:
  /// **'The field the answer carries the code in. Leave it empty when the answer is the record itself.'**
  String get linkCodeFieldHint;

  /// No description provided for @linkEntitySet.
  ///
  /// In en, this message translates to:
  /// **'Entity set'**
  String get linkEntitySet;

  /// No description provided for @linkFieldMap.
  ///
  /// In en, this message translates to:
  /// **'What goes where'**
  String get linkFieldMap;

  /// No description provided for @linkFieldMapHint.
  ///
  /// In en, this message translates to:
  /// **'One line per field: what the paper has=what the other system calls it.'**
  String get linkFieldMapHint;

  /// No description provided for @linkFilter.
  ///
  /// In en, this message translates to:
  /// **'Filter'**
  String get linkFilter;

  /// No description provided for @linkFilterHint.
  ///
  /// In en, this message translates to:
  /// **'Which records Flow reads. Left empty, it reads the whole set.'**
  String get linkFilterHint;

  /// No description provided for @linkKeyField.
  ///
  /// In en, this message translates to:
  /// **'Key field'**
  String get linkKeyField;

  /// No description provided for @linkKeyFieldHint.
  ///
  /// In en, this message translates to:
  /// **'The field that identifies one record over there.'**
  String get linkKeyFieldHint;

  /// No description provided for @linkKeyedOn.
  ///
  /// In en, this message translates to:
  /// **'keyed on {field}'**
  String linkKeyedOn(Object field);

  /// No description provided for @linkNoReferenceField.
  ///
  /// In en, this message translates to:
  /// **'This type declares no reference field yet. Add one in the document type first.'**
  String get linkNoReferenceField;

  /// No description provided for @linkNoRules.
  ///
  /// In en, this message translates to:
  /// **'No rule yet'**
  String get linkNoRules;

  /// No description provided for @linkNoSources.
  ///
  /// In en, this message translates to:
  /// **'No source yet'**
  String get linkNoSources;

  /// No description provided for @linkPushHint.
  ///
  /// In en, this message translates to:
  /// **'A paper that reaches the status you choose is written to the system of record, and the code it answers with is put on the paper.'**
  String get linkPushHint;

  /// No description provided for @linkPushNow.
  ///
  /// In en, this message translates to:
  /// **'Send the waiting papers now'**
  String get linkPushNow;

  /// No description provided for @linkPushNowHint.
  ///
  /// In en, this message translates to:
  /// **'The server does this on its own clock as well.'**
  String get linkPushNowHint;

  /// No description provided for @linkPushRan.
  ///
  /// In en, this message translates to:
  /// **'{sent} sent, {codes} codes came back'**
  String linkPushRan(Object codes, Object sent);

  /// No description provided for @linkPushRules.
  ///
  /// In en, this message translates to:
  /// **'When a paper goes there'**
  String get linkPushRules;

  /// No description provided for @linkRecordSet.
  ///
  /// In en, this message translates to:
  /// **'Record set'**
  String get linkRecordSet;

  /// No description provided for @linkRecordSetHint.
  ///
  /// In en, this message translates to:
  /// **'The set a new record is written to.'**
  String get linkRecordSetHint;

  /// No description provided for @linkReferenceField.
  ///
  /// In en, this message translates to:
  /// **'The code goes in'**
  String get linkReferenceField;

  /// No description provided for @linkReferenceFieldHint.
  ///
  /// In en, this message translates to:
  /// **'A field the document type declares as written by another system.'**
  String get linkReferenceFieldHint;

  /// No description provided for @linkRuleSaved.
  ///
  /// In en, this message translates to:
  /// **'The rule is saved'**
  String get linkRuleSaved;

  /// No description provided for @linkServiceUrl.
  ///
  /// In en, this message translates to:
  /// **'Service address'**
  String get linkServiceUrl;

  /// No description provided for @linkServiceUrlHint.
  ///
  /// In en, this message translates to:
  /// **'The address the system answers on, including any company part.'**
  String get linkServiceUrlHint;

  /// No description provided for @linkSource.
  ///
  /// In en, this message translates to:
  /// **'Through'**
  String get linkSource;

  /// No description provided for @linkSourceName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get linkSourceName;

  /// No description provided for @linkSources.
  ///
  /// In en, this message translates to:
  /// **'Where the system lives'**
  String get linkSources;

  /// No description provided for @linkSourcesHint.
  ///
  /// In en, this message translates to:
  /// **'The address Flow reads from and writes to. Every part of it is typed here; nothing about the other system is built in.'**
  String get linkSourcesHint;

  /// No description provided for @linkStatus.
  ///
  /// In en, this message translates to:
  /// **'When it reaches'**
  String get linkStatus;

  /// No description provided for @linkStatusHint.
  ///
  /// In en, this message translates to:
  /// **'The status you choose. It is not built in anywhere.'**
  String get linkStatusHint;

  /// No description provided for @linkTop.
  ///
  /// In en, this message translates to:
  /// **'Records per pull'**
  String get linkTop;

  /// No description provided for @linkUpdateMethod.
  ///
  /// In en, this message translates to:
  /// **'Update with'**
  String get linkUpdateMethod;

  /// No description provided for @linkUpdateMethodHint.
  ///
  /// In en, this message translates to:
  /// **'What the other system accepts when the record is already there.'**
  String get linkUpdateMethodHint;

  /// No description provided for @notificationsEventsAutomationRunFailedPaper.
  ///
  /// In en, this message translates to:
  /// **'The automation {workflow} stopped on paper {number} before it finished'**
  String notificationsEventsAutomationRunFailedPaper(
    Object number,
    Object workflow,
  );

  /// No description provided for @notificationsEventsUnknownNotice.
  ///
  /// In en, this message translates to:
  /// **'A notice about a paper {number}'**
  String notificationsEventsUnknownNotice(Object number);

  /// No description provided for @referenceBy.
  ///
  /// In en, this message translates to:
  /// **'By'**
  String get referenceBy;

  /// No description provided for @referenceKind.
  ///
  /// In en, this message translates to:
  /// **'What'**
  String get referenceKind;

  /// No description provided for @referenceKindsReferenceWritten.
  ///
  /// In en, this message translates to:
  /// **'Code written'**
  String get referenceKindsReferenceWritten;

  /// No description provided for @referenceNotYet.
  ///
  /// In en, this message translates to:
  /// **'No code yet. Nothing has been sent for it.'**
  String get referenceNotYet;

  /// No description provided for @referencePushFailed.
  ///
  /// In en, this message translates to:
  /// **'The send did not go through: {error} ({when}). It will be tried again, or replayed from the connection.'**
  String referencePushFailed(Object error, Object when);

  /// No description provided for @referencePushFailedUnknown.
  ///
  /// In en, this message translates to:
  /// **'no answer'**
  String get referencePushFailedUnknown;

  /// No description provided for @referenceSystemNotDecision.
  ///
  /// In en, this message translates to:
  /// **'Written by another system. These are not decisions on the paper.'**
  String get referenceSystemNotDecision;

  /// No description provided for @referenceSystemUpdates.
  ///
  /// In en, this message translates to:
  /// **'What the system did'**
  String get referenceSystemUpdates;

  /// No description provided for @referenceTitle.
  ///
  /// In en, this message translates to:
  /// **'Code from the system of record'**
  String get referenceTitle;

  /// No description provided for @referenceValue.
  ///
  /// In en, this message translates to:
  /// **'Value'**
  String get referenceValue;

  /// No description provided for @referenceWaiting.
  ///
  /// In en, this message translates to:
  /// **'Sent through {connection} on {when}. Waiting for the code.'**
  String referenceWaiting(Object connection, Object when);

  /// No description provided for @referenceWritten.
  ///
  /// In en, this message translates to:
  /// **'written by {connection} on {when}'**
  String referenceWritten(Object connection, Object when);

  /// No description provided for @reqCreateNeedsType.
  ///
  /// In en, this message translates to:
  /// **'Creating a document needs a document type to create it in: choose one above, and the tick can be sent with it.'**
  String get reqCreateNeedsType;

  /// No description provided for @rulesFieldExpiryHint.
  ///
  /// In en, this message translates to:
  /// **'A rule past this moment no longer applies.'**
  String get rulesFieldExpiryHint;

  /// No description provided for @statusReassignmentRight.
  ///
  /// In en, this message translates to:
  /// **'Reassignment right'**
  String get statusReassignmentRight;

  /// No description provided for @statusStageHolder.
  ///
  /// In en, this message translates to:
  /// **'Stage holder'**
  String get statusStageHolder;

  /// No description provided for @documentsMoreFilters.
  ///
  /// In en, this message translates to:
  /// **'More filters'**
  String get documentsMoreFilters;

  /// No description provided for @documentsApply.
  ///
  /// In en, this message translates to:
  /// **'Apply'**
  String get documentsApply;

  /// No description provided for @documentsCreatedFrom.
  ///
  /// In en, this message translates to:
  /// **'Created from'**
  String get documentsCreatedFrom;

  /// No description provided for @documentsCreatedTo.
  ///
  /// In en, this message translates to:
  /// **'Created to'**
  String get documentsCreatedTo;

  /// No description provided for @documentsAmountMin.
  ///
  /// In en, this message translates to:
  /// **'Amount from'**
  String get documentsAmountMin;

  /// No description provided for @documentsAmountMax.
  ///
  /// In en, this message translates to:
  /// **'Amount to'**
  String get documentsAmountMax;

  /// No description provided for @documentsCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get documentsCurrency;

  /// No description provided for @documentsCreator.
  ///
  /// In en, this message translates to:
  /// **'Creator'**
  String get documentsCreator;

  /// No description provided for @documentsHandler.
  ///
  /// In en, this message translates to:
  /// **'Current handler'**
  String get documentsHandler;

  /// No description provided for @documentsFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get documentsFactory;

  /// No description provided for @documentsAllFactories.
  ///
  /// In en, this message translates to:
  /// **'All factories'**
  String get documentsAllFactories;

  /// No description provided for @documentsAnyPerson.
  ///
  /// In en, this message translates to:
  /// **'Anyone'**
  String get documentsAnyPerson;

  /// No description provided for @documentsClearFilters.
  ///
  /// In en, this message translates to:
  /// **'Clear filters'**
  String get documentsClearFilters;

  /// No description provided for @documentsRenameFilter.
  ///
  /// In en, this message translates to:
  /// **'Rename'**
  String get documentsRenameFilter;

  /// No description provided for @documentsEditFilter.
  ///
  /// In en, this message translates to:
  /// **'Update to current filters'**
  String get documentsEditFilter;

  /// No description provided for @documentsShareFilter.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get documentsShareFilter;

  /// No description provided for @documentsShareFilterTitle.
  ///
  /// In en, this message translates to:
  /// **'Share this filter'**
  String get documentsShareFilterTitle;

  /// No description provided for @documentsShareWithPerson.
  ///
  /// In en, this message translates to:
  /// **'A person'**
  String get documentsShareWithPerson;

  /// No description provided for @documentsShareWithRole.
  ///
  /// In en, this message translates to:
  /// **'A role'**
  String get documentsShareWithRole;

  /// No description provided for @documentsShareWithFactory.
  ///
  /// In en, this message translates to:
  /// **'A factory'**
  String get documentsShareWithFactory;

  /// No description provided for @documentsSharedBy.
  ///
  /// In en, this message translates to:
  /// **'Shared by {name}'**
  String documentsSharedBy(String name);

  /// No description provided for @documentsFilterUpdated.
  ///
  /// In en, this message translates to:
  /// **'Filter updated'**
  String get documentsFilterUpdated;

  /// No description provided for @documentsFilterShared.
  ///
  /// In en, this message translates to:
  /// **'Filter shared'**
  String get documentsFilterShared;

  /// No description provided for @documentsFilterUnshared.
  ///
  /// In en, this message translates to:
  /// **'Share removed'**
  String get documentsFilterUnshared;

  /// No description provided for @documentsNoShares.
  ///
  /// In en, this message translates to:
  /// **'Not shared with anyone yet.'**
  String get documentsNoShares;

  /// No description provided for @documentsShareHint.
  ///
  /// In en, this message translates to:
  /// **'They can apply this filter. It gives them no document access of their own.'**
  String get documentsShareHint;

  /// No description provided for @docadminSlots.
  ///
  /// In en, this message translates to:
  /// **'Attachment slots'**
  String get docadminSlots;

  /// No description provided for @docadminSlotsHint.
  ///
  /// In en, this message translates to:
  /// **'Name the files this paper must carry. A required slot is filled only by a file uploaded into it; an optional slot is a named place that may stay empty.'**
  String get docadminSlotsHint;

  /// No description provided for @docadminSlotKey.
  ///
  /// In en, this message translates to:
  /// **'Slot key'**
  String get docadminSlotKey;

  /// No description provided for @docadminSlotRequired.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get docadminSlotRequired;

  /// No description provided for @docadminAddSlot.
  ///
  /// In en, this message translates to:
  /// **'Add slot'**
  String get docadminAddSlot;

  /// No description provided for @docadminNoSlots.
  ///
  /// In en, this message translates to:
  /// **'No named slots. The count above is the only attachment rule.'**
  String get docadminNoSlots;

  /// No description provided for @docadminPlacements.
  ///
  /// In en, this message translates to:
  /// **'Signature placement'**
  String get docadminPlacements;

  /// No description provided for @docadminPlacementsHint.
  ///
  /// In en, this message translates to:
  /// **'Where each signature prints on this form: for a role or for one named person, at the header, the footer, a field, or the approvals table. A person\'s placement beats their role\'s.'**
  String get docadminPlacementsHint;

  /// No description provided for @docadminPlacementSubject.
  ///
  /// In en, this message translates to:
  /// **'Signature of'**
  String get docadminPlacementSubject;

  /// No description provided for @docadminPlacementRole.
  ///
  /// In en, this message translates to:
  /// **'A role'**
  String get docadminPlacementRole;

  /// No description provided for @docadminPlacementPerson.
  ///
  /// In en, this message translates to:
  /// **'A named person'**
  String get docadminPlacementPerson;

  /// No description provided for @docadminPlacementAnchor.
  ///
  /// In en, this message translates to:
  /// **'Printed at'**
  String get docadminPlacementAnchor;

  /// No description provided for @docadminAnchorHeader.
  ///
  /// In en, this message translates to:
  /// **'Header'**
  String get docadminAnchorHeader;

  /// No description provided for @docadminAnchorFooter.
  ///
  /// In en, this message translates to:
  /// **'Footer'**
  String get docadminAnchorFooter;

  /// No description provided for @docadminAnchorApprovals.
  ///
  /// In en, this message translates to:
  /// **'Approvals table'**
  String get docadminAnchorApprovals;

  /// No description provided for @docadminAddPlacement.
  ///
  /// In en, this message translates to:
  /// **'Add placement'**
  String get docadminAddPlacement;

  /// No description provided for @docadminNoPlacements.
  ///
  /// In en, this message translates to:
  /// **'No placement set. Every signature prints in the approvals table.'**
  String get docadminNoPlacements;

  /// No description provided for @docadminHolder.
  ///
  /// In en, this message translates to:
  /// **'Stage holder'**
  String get docadminHolder;

  /// No description provided for @docadminHolderRole.
  ///
  /// In en, this message translates to:
  /// **'A role'**
  String get docadminHolderRole;

  /// No description provided for @docadminHolderPerson.
  ///
  /// In en, this message translates to:
  /// **'A named person'**
  String get docadminHolderPerson;

  /// No description provided for @docadminPerson.
  ///
  /// In en, this message translates to:
  /// **'Person'**
  String get docadminPerson;

  /// No description provided for @docadminChoosePerson.
  ///
  /// In en, this message translates to:
  /// **'Choose a person'**
  String get docadminChoosePerson;

  /// No description provided for @attachmentsSlotRequired.
  ///
  /// In en, this message translates to:
  /// **'Required'**
  String get attachmentsSlotRequired;

  /// No description provided for @attachmentsSlotOptional.
  ///
  /// In en, this message translates to:
  /// **'Optional'**
  String get attachmentsSlotOptional;

  /// No description provided for @attachmentsSlotMissing.
  ///
  /// In en, this message translates to:
  /// **'Still needed'**
  String get attachmentsSlotMissing;

  /// No description provided for @attachmentsSlotFilled.
  ///
  /// In en, this message translates to:
  /// **'Attached'**
  String get attachmentsSlotFilled;

  /// No description provided for @attachmentsUploadToSlot.
  ///
  /// In en, this message translates to:
  /// **'Upload'**
  String get attachmentsUploadToSlot;

  /// No description provided for @attachmentsGeneral.
  ///
  /// In en, this message translates to:
  /// **'Other files'**
  String get attachmentsGeneral;

  /// No description provided for @canvasOwnerKind.
  ///
  /// In en, this message translates to:
  /// **'Stage holder'**
  String get canvasOwnerKind;

  /// No description provided for @canvasOwnerPerson.
  ///
  /// In en, this message translates to:
  /// **'Named person'**
  String get canvasOwnerPerson;

  /// No description provided for @canvasChoosePerson.
  ///
  /// In en, this message translates to:
  /// **'Choose a person'**
  String get canvasChoosePerson;

  /// No description provided for @canvasPersonLabel.
  ///
  /// In en, this message translates to:
  /// **'Named person'**
  String get canvasPersonLabel;

  /// No description provided for @archiveDateFrom.
  ///
  /// In en, this message translates to:
  /// **'From date'**
  String get archiveDateFrom;

  /// No description provided for @archiveDateTo.
  ///
  /// In en, this message translates to:
  /// **'To date'**
  String get archiveDateTo;

  /// No description provided for @archiveMineOnly.
  ///
  /// In en, this message translates to:
  /// **'Filed by me'**
  String get archiveMineOnly;

  /// No description provided for @archiveHasFiles.
  ///
  /// In en, this message translates to:
  /// **'With files'**
  String get archiveHasFiles;

  /// No description provided for @archiveSort.
  ///
  /// In en, this message translates to:
  /// **'Order'**
  String get archiveSort;

  /// No description provided for @archiveSortDocDate.
  ///
  /// In en, this message translates to:
  /// **'Document date'**
  String get archiveSortDocDate;

  /// No description provided for @archiveSortCreated.
  ///
  /// In en, this message translates to:
  /// **'Filed on'**
  String get archiveSortCreated;

  /// No description provided for @archiveSortTitle.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get archiveSortTitle;

  /// No description provided for @archiveTabLocal.
  ///
  /// In en, this message translates to:
  /// **'Archive'**
  String get archiveTabLocal;

  /// No description provided for @archiveTabNavision.
  ///
  /// In en, this message translates to:
  /// **'Navision'**
  String get archiveTabNavision;

  /// No description provided for @archiveNavHint.
  ///
  /// In en, this message translates to:
  /// **'Papers read live from Navision through your connection. Navision decides what your account may see; nothing is copied here.'**
  String get archiveNavHint;

  /// No description provided for @archiveNavNoSources.
  ///
  /// In en, this message translates to:
  /// **'No Navision source is open to you yet. Connect one under My connections, or ask its owner to share it.'**
  String get archiveNavNoSources;

  /// No description provided for @archiveNavSource.
  ///
  /// In en, this message translates to:
  /// **'Navision source'**
  String get archiveNavSource;

  /// No description provided for @archiveNavMine.
  ///
  /// In en, this message translates to:
  /// **'Your connection'**
  String get archiveNavMine;

  /// No description provided for @archiveNavTruncated.
  ///
  /// In en, this message translates to:
  /// **'Navision returned a full page, so more papers may exist. Narrow the filters or the source filter.'**
  String get archiveNavTruncated;

  /// No description provided for @archiveNavEmpty.
  ///
  /// In en, this message translates to:
  /// **'No papers match.'**
  String get archiveNavEmpty;

  /// No description provided for @archiveNavKey.
  ///
  /// In en, this message translates to:
  /// **'Number'**
  String get archiveNavKey;

  /// No description provided for @archiveNavTitle.
  ///
  /// In en, this message translates to:
  /// **'Paper'**
  String get archiveNavTitle;

  /// No description provided for @archiveNavType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get archiveNavType;

  /// No description provided for @archiveNavDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get archiveNavDate;

  /// No description provided for @archiveNoFiles.
  ///
  /// In en, this message translates to:
  /// **'Without files'**
  String get archiveNoFiles;

  /// No description provided for @portalTitle.
  ///
  /// In en, this message translates to:
  /// **'Portal'**
  String get portalTitle;

  /// No description provided for @portalSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Your Tax Portal papers, for your company.'**
  String get portalSubtitle;

  /// No description provided for @portalLiveNote.
  ///
  /// In en, this message translates to:
  /// **'This screen is built and tested against a stand-in Tax Portal. It has not been called on the real portal yet; the first live sign-in is the test.'**
  String get portalLiveNote;

  /// No description provided for @portalConnectTitle.
  ///
  /// In en, this message translates to:
  /// **'Sign in with your Tax Portal user'**
  String get portalConnectTitle;

  /// No description provided for @portalUsername.
  ///
  /// In en, this message translates to:
  /// **'Portal username'**
  String get portalUsername;

  /// No description provided for @portalPassword.
  ///
  /// In en, this message translates to:
  /// **'Portal password'**
  String get portalPassword;

  /// No description provided for @portalPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'Sealed on the server, never shown again, and used only to read your company papers.'**
  String get portalPasswordHint;

  /// No description provided for @portalEnvironment.
  ///
  /// In en, this message translates to:
  /// **'Environment'**
  String get portalEnvironment;

  /// No description provided for @portalPreproduction.
  ///
  /// In en, this message translates to:
  /// **'Preproduction'**
  String get portalPreproduction;

  /// No description provided for @portalProduction.
  ///
  /// In en, this message translates to:
  /// **'Production'**
  String get portalProduction;

  /// No description provided for @portalFactory.
  ///
  /// In en, this message translates to:
  /// **'Factory'**
  String get portalFactory;

  /// No description provided for @portalNoFactory.
  ///
  /// In en, this message translates to:
  /// **'No factory'**
  String get portalNoFactory;

  /// No description provided for @portalConnect.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get portalConnect;

  /// No description provided for @portalConnected.
  ///
  /// In en, this message translates to:
  /// **'Signed in to the Portal'**
  String get portalConnected;

  /// No description provided for @portalDisconnect.
  ///
  /// In en, this message translates to:
  /// **'Disconnect'**
  String get portalDisconnect;

  /// No description provided for @portalDisconnected.
  ///
  /// In en, this message translates to:
  /// **'Portal connection removed'**
  String get portalDisconnected;

  /// No description provided for @portalNoConnections.
  ///
  /// In en, this message translates to:
  /// **'No Portal sign-in yet. Sign in with your Tax Portal user to see your company papers.'**
  String get portalNoConnections;

  /// No description provided for @portalCompany.
  ///
  /// In en, this message translates to:
  /// **'Company'**
  String get portalCompany;

  /// No description provided for @portalPapers.
  ///
  /// In en, this message translates to:
  /// **'Papers'**
  String get portalPapers;

  /// No description provided for @portalSearch.
  ///
  /// In en, this message translates to:
  /// **'Search papers'**
  String get portalSearch;

  /// No description provided for @portalType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get portalType;

  /// No description provided for @portalFrom.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get portalFrom;

  /// No description provided for @portalTo.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get portalTo;

  /// No description provided for @portalNumber.
  ///
  /// In en, this message translates to:
  /// **'Number'**
  String get portalNumber;

  /// No description provided for @portalReceiver.
  ///
  /// In en, this message translates to:
  /// **'Receiver'**
  String get portalReceiver;

  /// No description provided for @portalDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get portalDate;

  /// No description provided for @portalStatus.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get portalStatus;

  /// No description provided for @portalTotal.
  ///
  /// In en, this message translates to:
  /// **'Total'**
  String get portalTotal;

  /// No description provided for @portalOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get portalOpen;

  /// No description provided for @portalDownload.
  ///
  /// In en, this message translates to:
  /// **'Download'**
  String get portalDownload;

  /// No description provided for @portalPrint.
  ///
  /// In en, this message translates to:
  /// **'Print'**
  String get portalPrint;

  /// No description provided for @portalEmpty.
  ///
  /// In en, this message translates to:
  /// **'No papers match.'**
  String get portalEmpty;

  /// No description provided for @portalSelectConnection.
  ///
  /// In en, this message translates to:
  /// **'Company sign-in'**
  String get portalSelectConnection;

  /// No description provided for @portalAccept.
  ///
  /// In en, this message translates to:
  /// **'Accept'**
  String get portalAccept;

  /// No description provided for @portalReject.
  ///
  /// In en, this message translates to:
  /// **'Reject'**
  String get portalReject;

  /// No description provided for @portalCancelPaper.
  ///
  /// In en, this message translates to:
  /// **'Cancel paper'**
  String get portalCancelPaper;

  /// No description provided for @portalReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get portalReason;

  /// No description provided for @portalReasonHint.
  ///
  /// In en, this message translates to:
  /// **'The reason the portal records for this decision'**
  String get portalReasonHint;

  /// No description provided for @portalActionDone.
  ///
  /// In en, this message translates to:
  /// **'The portal recorded your decision'**
  String get portalActionDone;

  /// No description provided for @portalControlHint.
  ///
  /// In en, this message translates to:
  /// **'Control this paper from Flow, through your own portal sign-in: accept it, or reject or cancel it with a reason.'**
  String get portalControlHint;

  /// No description provided for @navPortal.
  ///
  /// In en, this message translates to:
  /// **'Portal'**
  String get navPortal;

  /// No description provided for @auditActionBrowseNavArchive.
  ///
  /// In en, this message translates to:
  /// **'Browsed the Navision archive'**
  String get auditActionBrowseNavArchive;

  /// No description provided for @auditActionPortalConnect.
  ///
  /// In en, this message translates to:
  /// **'Connected to the Tax Portal'**
  String get auditActionPortalConnect;

  /// No description provided for @auditActionPortalDisconnect.
  ///
  /// In en, this message translates to:
  /// **'Disconnected from the Tax Portal'**
  String get auditActionPortalDisconnect;

  /// No description provided for @auditActionPortalListPapers.
  ///
  /// In en, this message translates to:
  /// **'Listed Tax Portal papers'**
  String get auditActionPortalListPapers;

  /// No description provided for @auditActionPortalOpenPdf.
  ///
  /// In en, this message translates to:
  /// **'Opened a Tax Portal PDF'**
  String get auditActionPortalOpenPdf;

  /// No description provided for @auditActionTestSource.
  ///
  /// In en, this message translates to:
  /// **'Tested a Navision source'**
  String get auditActionTestSource;

  /// No description provided for @auditEntityPortalConnection.
  ///
  /// In en, this message translates to:
  /// **'Tax Portal connection'**
  String get auditEntityPortalConnection;

  /// No description provided for @pdfFormPrintFull.
  ///
  /// In en, this message translates to:
  /// **'Print full paper (PDF form)'**
  String get pdfFormPrintFull;

  /// No description provided for @pdfFormPrintInputs.
  ///
  /// In en, this message translates to:
  /// **'Print inputs only (pre-printed form)'**
  String get pdfFormPrintInputs;

  /// No description provided for @pdfFormTitle.
  ///
  /// In en, this message translates to:
  /// **'Printed PDF form'**
  String get pdfFormTitle;

  /// No description provided for @pdfFormHint.
  ///
  /// In en, this message translates to:
  /// **'Upload the paper form as a PDF, or photograph/scan the paper (PNG or JPEG). The system scans its fields - a scan or photo is read by OCR, labels and empty boxes together - you confirm them and say which stage signs in each signature box. Papers of this type then fill the fields here and print back onto the same form.'**
  String get pdfFormHint;

  /// No description provided for @pdfFormUpload.
  ///
  /// In en, this message translates to:
  /// **'Upload PDF, scan or photo'**
  String get pdfFormUpload;

  /// No description provided for @pdfFormScanned.
  ///
  /// In en, this message translates to:
  /// **'Scanned the form: {count} fields found'**
  String pdfFormScanned(Object count);

  /// No description provided for @pdfFormScanNote.
  ///
  /// In en, this message translates to:
  /// **'This file is a scan and no fields could be read from it. Try a straighter, sharper photo with the whole page in frame, or upload the digital original.'**
  String get pdfFormScanNote;

  /// No description provided for @pdfFormOcrNote.
  ///
  /// In en, this message translates to:
  /// **'These fields were proposed by reading the scan/photo. Check each box sits on its blank - drag it on the page preview or adjust its numbers - then save the map.'**
  String get pdfFormOcrNote;

  /// No description provided for @pdfFormConfidence.
  ///
  /// In en, this message translates to:
  /// **'Reading confidence {percent}%'**
  String pdfFormConfidence(Object percent);

  /// No description provided for @pdfFormConfirmOnWeb.
  ///
  /// In en, this message translates to:
  /// **'Confirm and adjust the field map on the web, then papers of this type fill and sign in these boxes.'**
  String get pdfFormConfirmOnWeb;

  /// No description provided for @pdfFormKindText.
  ///
  /// In en, this message translates to:
  /// **'Text'**
  String get pdfFormKindText;

  /// No description provided for @pdfFormKindNumber.
  ///
  /// In en, this message translates to:
  /// **'Number'**
  String get pdfFormKindNumber;

  /// No description provided for @pdfFormKindDate.
  ///
  /// In en, this message translates to:
  /// **'Date'**
  String get pdfFormKindDate;

  /// No description provided for @pdfFormKindCheckbox.
  ///
  /// In en, this message translates to:
  /// **'Checkbox'**
  String get pdfFormKindCheckbox;

  /// No description provided for @pdfFormKindSignature.
  ///
  /// In en, this message translates to:
  /// **'Signature'**
  String get pdfFormKindSignature;

  /// No description provided for @auditActionPdfFormRender.
  ///
  /// In en, this message translates to:
  /// **'Printed the paper on its PDF form'**
  String get auditActionPdfFormRender;

  /// No description provided for @auditActionPdfTemplateMap.
  ///
  /// In en, this message translates to:
  /// **'Saved the PDF form field map'**
  String get auditActionPdfTemplateMap;

  /// No description provided for @auditActionPdfTemplateUpload.
  ///
  /// In en, this message translates to:
  /// **'Uploaded a PDF form template'**
  String get auditActionPdfTemplateUpload;

  /// No description provided for @canvasKindSubflow.
  ///
  /// In en, this message translates to:
  /// **'Invoke a paper'**
  String get canvasKindSubflow;

  /// No description provided for @canvasSubflowType.
  ///
  /// In en, this message translates to:
  /// **'Paper type it invokes'**
  String get canvasSubflowType;

  /// No description provided for @canvasSubflowHint.
  ///
  /// In en, this message translates to:
  /// **'The paper waits here while a linked paper of this type runs its own cycle. Completion takes the true side; a return or cancellation takes the false side.'**
  String get canvasSubflowHint;

  /// No description provided for @canvasSubflowBranchTrue.
  ///
  /// In en, this message translates to:
  /// **'Linked paper completed'**
  String get canvasSubflowBranchTrue;

  /// No description provided for @canvasSubflowBranchFalse.
  ///
  /// In en, this message translates to:
  /// **'Linked paper did not complete'**
  String get canvasSubflowBranchFalse;

  /// No description provided for @canvasSubflowWaiting.
  ///
  /// In en, this message translates to:
  /// **'Waiting on {type}'**
  String canvasSubflowWaiting(Object type);

  /// No description provided for @detailKindSubflowStart.
  ///
  /// In en, this message translates to:
  /// **'Linked paper raised'**
  String get detailKindSubflowStart;

  /// No description provided for @detailKindSubflowTrue.
  ///
  /// In en, this message translates to:
  /// **'Linked paper completed'**
  String get detailKindSubflowTrue;

  /// No description provided for @detailKindSubflowFalse.
  ///
  /// In en, this message translates to:
  /// **'Linked paper did not complete'**
  String get detailKindSubflowFalse;

  /// No description provided for @notifprefsEventDraftCreatedForYou.
  ///
  /// In en, this message translates to:
  /// **'Draft created for me'**
  String get notifprefsEventDraftCreatedForYou;

  /// No description provided for @notifprefsEventDocumentForwarded.
  ///
  /// In en, this message translates to:
  /// **'Paper forwarded to me'**
  String get notifprefsEventDocumentForwarded;

  /// No description provided for @notifprefsEventDocumentReassigned.
  ///
  /// In en, this message translates to:
  /// **'Paper reassigned to me'**
  String get notifprefsEventDocumentReassigned;

  /// No description provided for @notifprefsEventBreakGlass.
  ///
  /// In en, this message translates to:
  /// **'Emergency access used'**
  String get notifprefsEventBreakGlass;

  /// No description provided for @notifprefsEventAnnouncement.
  ///
  /// In en, this message translates to:
  /// **'Announcements'**
  String get notifprefsEventAnnouncement;

  /// No description provided for @notifprefsEventDelegationRequested.
  ///
  /// In en, this message translates to:
  /// **'Delegation requested from me'**
  String get notifprefsEventDelegationRequested;

  /// No description provided for @notifprefsEventPaperTransferred.
  ///
  /// In en, this message translates to:
  /// **'Paper original handed to me'**
  String get notifprefsEventPaperTransferred;

  /// No description provided for @notifprefsEventPaperSpawned.
  ///
  /// In en, this message translates to:
  /// **'Linked paper created'**
  String get notifprefsEventPaperSpawned;

  /// No description provided for @notifprefsEventAutomationNotify.
  ///
  /// In en, this message translates to:
  /// **'Automation notices'**
  String get notifprefsEventAutomationNotify;

  /// No description provided for @notifprefsEventAutomationRunFailed.
  ///
  /// In en, this message translates to:
  /// **'Automation run failed'**
  String get notifprefsEventAutomationRunFailed;

  /// No description provided for @adminDescPendingChanges.
  ///
  /// In en, this message translates to:
  /// **'Privilege changes that widen access, waiting for a second person to check them before they apply.'**
  String get adminDescPendingChanges;

  /// No description provided for @navPendingChanges.
  ///
  /// In en, this message translates to:
  /// **'Pending changes'**
  String get navPendingChanges;

  /// No description provided for @pendingChangesAfter.
  ///
  /// In en, this message translates to:
  /// **'After'**
  String get pendingChangesAfter;

  /// No description provided for @pendingChangesAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get pendingChangesAll;

  /// No description provided for @pendingChangesApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve and apply'**
  String get pendingChangesApprove;

  /// No description provided for @pendingChangesApproveHint.
  ///
  /// In en, this message translates to:
  /// **'The change applies exactly as shown, under the name of the person who proposed it.'**
  String get pendingChangesApproveHint;

  /// No description provided for @pendingChangesApproveTitle.
  ///
  /// In en, this message translates to:
  /// **'Approve this change?'**
  String get pendingChangesApproveTitle;

  /// No description provided for @pendingChangesApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved and applied.'**
  String get pendingChangesApproved;

  /// No description provided for @pendingChangesBefore.
  ///
  /// In en, this message translates to:
  /// **'Before'**
  String get pendingChangesBefore;

  /// No description provided for @pendingChangesCancelHint.
  ///
  /// In en, this message translates to:
  /// **'Nothing is applied, and the proposal leaves the queue.'**
  String get pendingChangesCancelHint;

  /// No description provided for @pendingChangesCancelMine.
  ///
  /// In en, this message translates to:
  /// **'Withdraw'**
  String get pendingChangesCancelMine;

  /// No description provided for @pendingChangesCancelTitle.
  ///
  /// In en, this message translates to:
  /// **'Withdraw this change?'**
  String get pendingChangesCancelTitle;

  /// No description provided for @pendingChangesCancelled.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn. Nothing was applied.'**
  String get pendingChangesCancelled;

  /// No description provided for @pendingChangesCheckedBy.
  ///
  /// In en, this message translates to:
  /// **'Checked by'**
  String get pendingChangesCheckedBy;

  /// No description provided for @pendingChangesClassificationExpansion.
  ///
  /// In en, this message translates to:
  /// **'Widens access'**
  String get pendingChangesClassificationExpansion;

  /// No description provided for @pendingChangesClassificationNeutral.
  ///
  /// In en, this message translates to:
  /// **'No access change'**
  String get pendingChangesClassificationNeutral;

  /// No description provided for @pendingChangesClassificationRestrictive.
  ///
  /// In en, this message translates to:
  /// **'Narrows access'**
  String get pendingChangesClassificationRestrictive;

  /// No description provided for @pendingChangesClassificationUnclassifiable.
  ///
  /// In en, this message translates to:
  /// **'Could not be proven safe'**
  String get pendingChangesClassificationUnclassifiable;

  /// No description provided for @pendingChangesDecisionNote.
  ///
  /// In en, this message translates to:
  /// **'Decision note'**
  String get pendingChangesDecisionNote;

  /// No description provided for @pendingChangesDiff.
  ///
  /// In en, this message translates to:
  /// **'What changes'**
  String get pendingChangesDiff;

  /// No description provided for @pendingChangesDirectionExpansion.
  ///
  /// In en, this message translates to:
  /// **'Widens'**
  String get pendingChangesDirectionExpansion;

  /// No description provided for @pendingChangesDirectionNeutral.
  ///
  /// In en, this message translates to:
  /// **'Neutral'**
  String get pendingChangesDirectionNeutral;

  /// No description provided for @pendingChangesDirectionRestrictive.
  ///
  /// In en, this message translates to:
  /// **'Narrows'**
  String get pendingChangesDirectionRestrictive;

  /// No description provided for @pendingChangesDirectionUnknown.
  ///
  /// In en, this message translates to:
  /// **'Uncertain'**
  String get pendingChangesDirectionUnknown;

  /// No description provided for @pendingChangesEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing is waiting for a check.'**
  String get pendingChangesEmpty;

  /// No description provided for @pendingChangesEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'When a change widens access, it will wait here until a second person approves it.'**
  String get pendingChangesEmptyHint;

  /// No description provided for @pendingChangesKindAccessRequest.
  ///
  /// In en, this message translates to:
  /// **'Access request'**
  String get pendingChangesKindAccessRequest;

  /// No description provided for @pendingChangesKindAccountAccess.
  ///
  /// In en, this message translates to:
  /// **'Account access'**
  String get pendingChangesKindAccountAccess;

  /// No description provided for @pendingChangesKindCapability.
  ///
  /// In en, this message translates to:
  /// **'Capability'**
  String get pendingChangesKindCapability;

  /// No description provided for @pendingChangesKindConfigImport.
  ///
  /// In en, this message translates to:
  /// **'Configuration import'**
  String get pendingChangesKindConfigImport;

  /// No description provided for @pendingChangesKindPaperPermissions.
  ///
  /// In en, this message translates to:
  /// **'Paper permissions'**
  String get pendingChangesKindPaperPermissions;

  /// No description provided for @pendingChangesKindRole.
  ///
  /// In en, this message translates to:
  /// **'Role'**
  String get pendingChangesKindRole;

  /// No description provided for @pendingChangesKindRules.
  ///
  /// In en, this message translates to:
  /// **'Rule'**
  String get pendingChangesKindRules;

  /// No description provided for @pendingChangesLockoutRisk.
  ///
  /// In en, this message translates to:
  /// **'Could leave nobody able to check changes'**
  String get pendingChangesLockoutRisk;

  /// No description provided for @pendingChangesMine.
  ///
  /// In en, this message translates to:
  /// **'Mine'**
  String get pendingChangesMine;

  /// No description provided for @pendingChangesNoDiff.
  ///
  /// In en, this message translates to:
  /// **'No line-by-line difference was recorded.'**
  String get pendingChangesNoDiff;

  /// No description provided for @pendingChangesProposedBy.
  ///
  /// In en, this message translates to:
  /// **'Proposed by'**
  String get pendingChangesProposedBy;

  /// No description provided for @pendingChangesReason.
  ///
  /// In en, this message translates to:
  /// **'Reason (optional)'**
  String get pendingChangesReason;

  /// No description provided for @pendingChangesReasonHint.
  ///
  /// In en, this message translates to:
  /// **'Written on the record and sent to the person who proposed the change.'**
  String get pendingChangesReasonHint;

  /// No description provided for @pendingChangesReasons.
  ///
  /// In en, this message translates to:
  /// **'Why it waits'**
  String get pendingChangesReasons;

  /// No description provided for @pendingChangesReject.
  ///
  /// In en, this message translates to:
  /// **'Reject'**
  String get pendingChangesReject;

  /// No description provided for @pendingChangesRejectHint.
  ///
  /// In en, this message translates to:
  /// **'Nothing is applied. The person who proposed it is told.'**
  String get pendingChangesRejectHint;

  /// No description provided for @pendingChangesRejectTitle.
  ///
  /// In en, this message translates to:
  /// **'Reject this change?'**
  String get pendingChangesRejectTitle;

  /// No description provided for @pendingChangesRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected. Nothing was applied.'**
  String get pendingChangesRejected;

  /// No description provided for @pendingChangesSelfBenefit.
  ///
  /// In en, this message translates to:
  /// **'The proposer gains from this change'**
  String get pendingChangesSelfBenefit;

  /// No description provided for @pendingChangesStatusApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get pendingChangesStatusApproved;

  /// No description provided for @pendingChangesStatusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn'**
  String get pendingChangesStatusCancelled;

  /// No description provided for @pendingChangesStatusConflict.
  ///
  /// In en, this message translates to:
  /// **'No longer applies'**
  String get pendingChangesStatusConflict;

  /// No description provided for @pendingChangesStatusPending.
  ///
  /// In en, this message translates to:
  /// **'Waiting'**
  String get pendingChangesStatusPending;

  /// No description provided for @pendingChangesStatusRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get pendingChangesStatusRejected;

  /// No description provided for @pendingChangesSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Not applied yet: this widens access, so it is waiting in Pending changes for a second person to check it.'**
  String get pendingChangesSubmitted;

  /// No description provided for @pendingChangesSubtitle.
  ///
  /// In en, this message translates to:
  /// **'A change that widens what someone may do does not apply at once. Someone other than the person who made it — and other than anyone who gains from it — checks it here first.'**
  String get pendingChangesSubtitle;

  /// No description provided for @pendingChangesTitle.
  ///
  /// In en, this message translates to:
  /// **'Pending changes'**
  String get pendingChangesTitle;

  /// No description provided for @pendingChangesToCheck.
  ///
  /// In en, this message translates to:
  /// **'To check'**
  String get pendingChangesToCheck;

  /// No description provided for @destinationsAllowPrivate.
  ///
  /// In en, this message translates to:
  /// **'This address may resolve inside the local network'**
  String get destinationsAllowPrivate;

  /// No description provided for @destinationsAllowPrivateAck.
  ///
  /// In en, this message translates to:
  /// **'I understand Flow may dial inside the local network for this exact address.'**
  String get destinationsAllowPrivateAck;

  /// No description provided for @destinationsApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get destinationsApprove;

  /// No description provided for @destinationsDecided.
  ///
  /// In en, this message translates to:
  /// **'Saved'**
  String get destinationsDecided;

  /// No description provided for @destinationsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No address here'**
  String get destinationsEmpty;

  /// No description provided for @destinationsEndpointWaiting.
  ///
  /// In en, this message translates to:
  /// **'Endpoint saved. Its address is waiting for approval, so Flow will not call it yet.'**
  String get destinationsEndpointWaiting;

  /// No description provided for @destinationsFilterAll.
  ///
  /// In en, this message translates to:
  /// **'All addresses'**
  String get destinationsFilterAll;

  /// No description provided for @destinationsHint.
  ///
  /// In en, this message translates to:
  /// **'Flow only calls an address an integration administrator approved exactly as written: scheme, host, port and path. A waiting or revoked address gets no call at all.'**
  String get destinationsHint;

  /// No description provided for @destinationsNote.
  ///
  /// In en, this message translates to:
  /// **'Note for the approver'**
  String get destinationsNote;

  /// No description provided for @destinationsPendingReason.
  ///
  /// In en, this message translates to:
  /// **'Waiting for an administrator to approve this address; Flow makes no call to it yet.'**
  String get destinationsPendingReason;

  /// No description provided for @destinationsPrivateBadge.
  ///
  /// In en, this message translates to:
  /// **'May resolve inside the local network'**
  String get destinationsPrivateBadge;

  /// No description provided for @destinationsPurpose.
  ///
  /// In en, this message translates to:
  /// **'What it is for'**
  String get destinationsPurpose;

  /// No description provided for @destinationsPurposeKindAutomationWebhook.
  ///
  /// In en, this message translates to:
  /// **'An automation webhook'**
  String get destinationsPurposeKindAutomationWebhook;

  /// No description provided for @destinationsPurposeKindIntegrationEndpoint.
  ///
  /// In en, this message translates to:
  /// **'A connection endpoint'**
  String get destinationsPurposeKindIntegrationEndpoint;

  /// No description provided for @destinationsPurposeKindManual.
  ///
  /// In en, this message translates to:
  /// **'Something else'**
  String get destinationsPurposeKindManual;

  /// No description provided for @destinationsPurposeKindOdataSource.
  ///
  /// In en, this message translates to:
  /// **'A system source (OData)'**
  String get destinationsPurposeKindOdataSource;

  /// No description provided for @destinationsQueueHint.
  ///
  /// In en, this message translates to:
  /// **'Approving covers exactly the scheme, host, port and path shown, nothing else on that host.'**
  String get destinationsQueueHint;

  /// No description provided for @destinationsQueueTitle.
  ///
  /// In en, this message translates to:
  /// **'Approval queue'**
  String get destinationsQueueTitle;

  /// No description provided for @destinationsReject.
  ///
  /// In en, this message translates to:
  /// **'Reject'**
  String get destinationsReject;

  /// No description provided for @destinationsRequest.
  ///
  /// In en, this message translates to:
  /// **'Ask for approval'**
  String get destinationsRequest;

  /// No description provided for @destinationsRequestedApproved.
  ///
  /// In en, this message translates to:
  /// **'This address is already approved.'**
  String get destinationsRequestedApproved;

  /// No description provided for @destinationsRequestedPending.
  ///
  /// In en, this message translates to:
  /// **'Registered as waiting. Flow will not call it until an administrator approves it.'**
  String get destinationsRequestedPending;

  /// No description provided for @destinationsRequestedRevoked.
  ///
  /// In en, this message translates to:
  /// **'This address was revoked. Flow will not call it.'**
  String get destinationsRequestedRevoked;

  /// No description provided for @destinationsRequestedBy.
  ///
  /// In en, this message translates to:
  /// **'asked by {name}'**
  String destinationsRequestedBy(Object name);

  /// No description provided for @destinationsRevoke.
  ///
  /// In en, this message translates to:
  /// **'Revoke'**
  String get destinationsRevoke;

  /// No description provided for @destinationsRevokedReason.
  ///
  /// In en, this message translates to:
  /// **'An administrator revoked this address; Flow makes no call to it.'**
  String get destinationsRevokedReason;

  /// No description provided for @destinationsSelectHint.
  ///
  /// In en, this message translates to:
  /// **'Picking an approved address fills the service address. A new address is registered as waiting when the source is saved.'**
  String get destinationsSelectHint;

  /// No description provided for @destinationsSelectLabel.
  ///
  /// In en, this message translates to:
  /// **'Approved address'**
  String get destinationsSelectLabel;

  /// No description provided for @destinationsSelectNew.
  ///
  /// In en, this message translates to:
  /// **'Type a new address below'**
  String get destinationsSelectNew;

  /// No description provided for @destinationsSourceWaiting.
  ///
  /// In en, this message translates to:
  /// **'Source saved. Its address is waiting for approval, so Flow will not call it yet.'**
  String get destinationsSourceWaiting;

  /// No description provided for @destinationsStatusKindApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get destinationsStatusKindApproved;

  /// No description provided for @destinationsStatusKindPending.
  ///
  /// In en, this message translates to:
  /// **'Waiting for approval'**
  String get destinationsStatusKindPending;

  /// No description provided for @destinationsStatusKindRevoked.
  ///
  /// In en, this message translates to:
  /// **'Revoked'**
  String get destinationsStatusKindRevoked;

  /// No description provided for @destinationsTitle.
  ///
  /// In en, this message translates to:
  /// **'Addresses Flow may call'**
  String get destinationsTitle;

  /// No description provided for @destinationsUrl.
  ///
  /// In en, this message translates to:
  /// **'Address'**
  String get destinationsUrl;

  /// No description provided for @destinationsUrlHint.
  ///
  /// In en, this message translates to:
  /// **'The full address, including any company part. Asking registers it as waiting; it is not called until approved.'**
  String get destinationsUrlHint;

  /// No description provided for @extrasFollow.
  ///
  /// In en, this message translates to:
  /// **'Follow this paper'**
  String get extrasFollow;

  /// No description provided for @extrasUnfollow.
  ///
  /// In en, this message translates to:
  /// **'Following — stop'**
  String get extrasUnfollow;

  /// No description provided for @extrasFollowers.
  ///
  /// In en, this message translates to:
  /// **'{count} following'**
  String extrasFollowers(Object count);

  /// No description provided for @extrasAmountWords.
  ///
  /// In en, this message translates to:
  /// **'Amount in words'**
  String get extrasAmountWords;

  /// No description provided for @extrasQrHint.
  ///
  /// In en, this message translates to:
  /// **'Scan to open this paper in Flow.'**
  String get extrasQrHint;

  /// No description provided for @extrasRecurring.
  ///
  /// In en, this message translates to:
  /// **'Make recurring'**
  String get extrasRecurring;

  /// No description provided for @extrasRecurringMake.
  ///
  /// In en, this message translates to:
  /// **'Start recurring'**
  String get extrasRecurringMake;

  /// No description provided for @extrasCadenceWeekly.
  ///
  /// In en, this message translates to:
  /// **'Weekly'**
  String get extrasCadenceWeekly;

  /// No description provided for @extrasCadenceMonthly.
  ///
  /// In en, this message translates to:
  /// **'Monthly'**
  String get extrasCadenceMonthly;

  /// No description provided for @extrasCadenceQuarterly.
  ///
  /// In en, this message translates to:
  /// **'Quarterly'**
  String get extrasCadenceQuarterly;

  /// No description provided for @extrasCadenceYearly.
  ///
  /// In en, this message translates to:
  /// **'Yearly'**
  String get extrasCadenceYearly;

  /// No description provided for @extrasPaused.
  ///
  /// In en, this message translates to:
  /// **'paused'**
  String get extrasPaused;

  /// No description provided for @extrasPause.
  ///
  /// In en, this message translates to:
  /// **'Pause'**
  String get extrasPause;

  /// No description provided for @extrasResume.
  ///
  /// In en, this message translates to:
  /// **'Resume'**
  String get extrasResume;

  /// No description provided for @extrasDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get extrasDelete;

  /// No description provided for @extrasFailed.
  ///
  /// In en, this message translates to:
  /// **'That did not go through. Try again.'**
  String get extrasFailed;

  /// No description provided for @extrasBulkSelected.
  ///
  /// In en, this message translates to:
  /// **'{count} selected'**
  String extrasBulkSelected(Object count);

  /// No description provided for @extrasBulkConfirm.
  ///
  /// In en, this message translates to:
  /// **'Approve {count} papers?'**
  String extrasBulkConfirm(Object count);

  /// No description provided for @extrasBulkDone.
  ///
  /// In en, this message translates to:
  /// **'Approved {count} of {total}'**
  String extrasBulkDone(Object count, Object total);

  /// No description provided for @canvasAutobuild.
  ///
  /// In en, this message translates to:
  /// **'Autobuild a cycle'**
  String get canvasAutobuild;

  /// No description provided for @canvasAutobuildHint.
  ///
  /// In en, this message translates to:
  /// **'Regenerate this board from its approvers in order, with an optional extra approver over an amount. It lands unsaved for review.'**
  String get canvasAutobuildHint;

  /// No description provided for @canvasAutobuildThreshold.
  ///
  /// In en, this message translates to:
  /// **'Over this amount, add'**
  String get canvasAutobuildThreshold;

  /// No description provided for @canvasAutobuildThresholdRole.
  ///
  /// In en, this message translates to:
  /// **'Extra approver'**
  String get canvasAutobuildThresholdRole;

  /// No description provided for @canvasAutobuildBuild.
  ///
  /// In en, this message translates to:
  /// **'Build'**
  String get canvasAutobuildBuild;

  /// No description provided for @canvasAutobuildDone.
  ///
  /// In en, this message translates to:
  /// **'Board generated — review it, then save'**
  String get canvasAutobuildDone;

  /// No description provided for @canvasAutobuildConfirm.
  ///
  /// In en, this message translates to:
  /// **'This replaces the drawn board with the generated one. Papers already on the old route keep it.'**
  String get canvasAutobuildConfirm;

  /// No description provided for @canvasCopyCycle.
  ///
  /// In en, this message translates to:
  /// **'Copy this cycle'**
  String get canvasCopyCycle;

  /// No description provided for @canvasCopyDone.
  ///
  /// In en, this message translates to:
  /// **'Cycle copied'**
  String get canvasCopyDone;

  /// No description provided for @canvasNodeComments.
  ///
  /// In en, this message translates to:
  /// **'Node comments'**
  String get canvasNodeComments;

  /// No description provided for @notificationsEventsFollowedPaperUpdate.
  ///
  /// In en, this message translates to:
  /// **'A paper you follow moved: {type} {number}'**
  String notificationsEventsFollowedPaperUpdate(Object type, Object number);

  /// No description provided for @notificationsEventsRecurringPaperCreated.
  ///
  /// In en, this message translates to:
  /// **'Your recurring {type} was raised'**
  String notificationsEventsRecurringPaperCreated(Object type);

  /// No description provided for @notifprefsEventFollowedPaperUpdate.
  ///
  /// In en, this message translates to:
  /// **'A paper I follow moves'**
  String get notifprefsEventFollowedPaperUpdate;

  /// No description provided for @notifprefsEventRecurringPaperCreated.
  ///
  /// In en, this message translates to:
  /// **'My recurring paper is raised'**
  String get notifprefsEventRecurringPaperCreated;

  /// No description provided for @accountSingleSession.
  ///
  /// In en, this message translates to:
  /// **'One session only'**
  String get accountSingleSession;

  /// No description provided for @accountSingleSessionHint.
  ///
  /// In en, this message translates to:
  /// **'Signing in anywhere signs out every other device. Turning this on signs out the others now.'**
  String get accountSingleSessionHint;

  /// No description provided for @notifprefsEventChatMention.
  ///
  /// In en, this message translates to:
  /// **'Someone mentions me on a paper'**
  String get notifprefsEventChatMention;

  /// No description provided for @notificationsEventsChatMention.
  ///
  /// In en, this message translates to:
  /// **'You were mentioned on a paper'**
  String get notificationsEventsChatMention;

  /// No description provided for @evChatMention.
  ///
  /// In en, this message translates to:
  /// **'You were mentioned on a paper'**
  String get evChatMention;

  /// No description provided for @notifprefsQuietTitle.
  ///
  /// In en, this message translates to:
  /// **'Quiet hours'**
  String get notifprefsQuietTitle;

  /// No description provided for @notifprefsQuietHint.
  ///
  /// In en, this message translates to:
  /// **'Push and live pings are held during these hours; notifications still land here.'**
  String get notifprefsQuietHint;

  /// No description provided for @notifprefsQuietFrom.
  ///
  /// In en, this message translates to:
  /// **'From'**
  String get notifprefsQuietFrom;

  /// No description provided for @notifprefsQuietTo.
  ///
  /// In en, this message translates to:
  /// **'Until'**
  String get notifprefsQuietTo;

  /// No description provided for @notifprefsQuietSave.
  ///
  /// In en, this message translates to:
  /// **'Save quiet hours'**
  String get notifprefsQuietSave;

  /// No description provided for @notifprefsQuietSnooze.
  ///
  /// In en, this message translates to:
  /// **'Snooze notifications'**
  String get notifprefsQuietSnooze;

  /// No description provided for @notifprefsQuietSnooze1h.
  ///
  /// In en, this message translates to:
  /// **'1 hour'**
  String get notifprefsQuietSnooze1h;

  /// No description provided for @notifprefsQuietSnoozeTomorrow.
  ///
  /// In en, this message translates to:
  /// **'Until tomorrow 7:00'**
  String get notifprefsQuietSnoozeTomorrow;

  /// No description provided for @notifprefsQuietSnoozeOff.
  ///
  /// In en, this message translates to:
  /// **'Turn snooze off'**
  String get notifprefsQuietSnoozeOff;

  /// No description provided for @notifprefsQuietSnoozedUntil.
  ///
  /// In en, this message translates to:
  /// **'Snoozed until'**
  String get notifprefsQuietSnoozedUntil;

  /// No description provided for @flowForecast.
  ///
  /// In en, this message translates to:
  /// **'Expected to finish by'**
  String get flowForecast;

  /// No description provided for @flowForecastBasis.
  ///
  /// In en, this message translates to:
  /// **'from {samples} decided stages of this cycle'**
  String flowForecastBasis(String samples);

  /// No description provided for @flowWaitingReason.
  ///
  /// In en, this message translates to:
  /// **'Waiting because'**
  String get flowWaitingReason;

  /// No description provided for @flowWaitingReasonBy.
  ///
  /// In en, this message translates to:
  /// **'— {name}'**
  String flowWaitingReasonBy(String name);

  /// No description provided for @flowWaitingReasonLabel.
  ///
  /// In en, this message translates to:
  /// **'Why is this paper waiting?'**
  String get flowWaitingReasonLabel;

  /// No description provided for @flowWaitingReasonPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'e.g. Waiting for the supplier invoice'**
  String get flowWaitingReasonPlaceholder;

  /// No description provided for @flowWaitingReasonSave.
  ///
  /// In en, this message translates to:
  /// **'Save reason'**
  String get flowWaitingReasonSave;

  /// No description provided for @flowWaitingReasonClear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get flowWaitingReasonClear;

  /// No description provided for @chatMentionLabel.
  ///
  /// In en, this message translates to:
  /// **'Mention someone'**
  String get chatMentionLabel;

  /// No description provided for @chatMentionHint.
  ///
  /// In en, this message translates to:
  /// **'Type @ and part of a name, then pick the person. They get a notification. Only people who can open this paper can be mentioned.'**
  String get chatMentionHint;

  /// No description provided for @chatMentionNone.
  ///
  /// In en, this message translates to:
  /// **'Nobody matches'**
  String get chatMentionNone;

  /// No description provided for @chatMentioned.
  ///
  /// In en, this message translates to:
  /// **'Mentioned: {names}'**
  String chatMentioned(String names);

  /// No description provided for @csvImportTitle.
  ///
  /// In en, this message translates to:
  /// **'Spreadsheet import'**
  String get csvImportTitle;

  /// No description provided for @csvImportSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Bring accounts or papers in from a spreadsheet, checked line by line before anything is written.'**
  String get csvImportSubtitle;

  /// No description provided for @csvImportUsers.
  ///
  /// In en, this message translates to:
  /// **'Accounts'**
  String get csvImportUsers;

  /// No description provided for @csvImportPapers.
  ///
  /// In en, this message translates to:
  /// **'Papers'**
  String get csvImportPapers;

  /// No description provided for @csvImportUsersBody.
  ///
  /// In en, this message translates to:
  /// **'Columns: email, full_name, and optionally job_title, locale (en or ar), site_code and department_name. Accounts arrive disabled with no roles or grants beyond the standard one. Passwords are never imported from a file.'**
  String get csvImportUsersBody;

  /// No description provided for @csvImportPapersBody.
  ///
  /// In en, this message translates to:
  /// **'Columns: type_code, site_code, summary, and optionally amount, currency and one field_<key> column per form field (for example field_payee). Papers arrive as your own drafts, ready to review and submit.'**
  String get csvImportPapersBody;

  /// No description provided for @csvImportOrPaste.
  ///
  /// In en, this message translates to:
  /// **'Paste the CSV here'**
  String get csvImportOrPaste;

  /// No description provided for @csvImportPreview.
  ///
  /// In en, this message translates to:
  /// **'Check the file'**
  String get csvImportPreview;

  /// No description provided for @csvImportChecking.
  ///
  /// In en, this message translates to:
  /// **'Checking…'**
  String get csvImportChecking;

  /// No description provided for @csvImportCommit.
  ///
  /// In en, this message translates to:
  /// **'Import the ready rows'**
  String get csvImportCommit;

  /// No description provided for @csvImportPreviewTitle.
  ///
  /// In en, this message translates to:
  /// **'What this import would do'**
  String get csvImportPreviewTitle;

  /// No description provided for @csvImportDoneTitle.
  ///
  /// In en, this message translates to:
  /// **'What this import did'**
  String get csvImportDoneTitle;

  /// No description provided for @csvImportSummary.
  ///
  /// In en, this message translates to:
  /// **'{total} rows: {ready} ready, {created} created, {failed} with errors.'**
  String csvImportSummary(
    String total,
    String ready,
    String created,
    String failed,
  );

  /// No description provided for @csvImportReady.
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get csvImportReady;

  /// No description provided for @csvImportCreated.
  ///
  /// In en, this message translates to:
  /// **'Created'**
  String get csvImportCreated;

  /// No description provided for @csvImportError.
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get csvImportError;

  /// No description provided for @csvImportImported.
  ///
  /// In en, this message translates to:
  /// **'Import finished: {created} created, {failed} with errors.'**
  String csvImportImported(String created, String failed);

  /// No description provided for @globalSearchTitle.
  ///
  /// In en, this message translates to:
  /// **'Search papers'**
  String get globalSearchTitle;

  /// No description provided for @globalSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Number, summary, amount, person or attachment'**
  String get globalSearchHint;

  /// No description provided for @globalSearchEmpty.
  ///
  /// In en, this message translates to:
  /// **'No paper you may open matches that.'**
  String get globalSearchEmpty;

  /// No description provided for @stagePermissionsTitle.
  ///
  /// In en, this message translates to:
  /// **'Stage permissions'**
  String get stagePermissionsTitle;

  /// No description provided for @stageViewRoles.
  ///
  /// In en, this message translates to:
  /// **'May view: {roles}'**
  String stageViewRoles(String roles);

  /// No description provided for @stageEditRoles.
  ///
  /// In en, this message translates to:
  /// **'May edit: {roles}'**
  String stageEditRoles(String roles);

  /// No description provided for @stageViewPeople.
  ///
  /// In en, this message translates to:
  /// **'May view: {count} people'**
  String stageViewPeople(String count);

  /// No description provided for @stageEditPeople.
  ///
  /// In en, this message translates to:
  /// **'May edit: {count} people'**
  String stageEditPeople(String count);

  /// No description provided for @stageAccessView.
  ///
  /// In en, this message translates to:
  /// **'You may view this paper at this stage'**
  String get stageAccessView;

  /// No description provided for @stageAccessEdit.
  ///
  /// In en, this message translates to:
  /// **'You may view and edit this paper at this stage'**
  String get stageAccessEdit;

  /// No description provided for @cycleHealthTitle.
  ///
  /// In en, this message translates to:
  /// **'Cycle health'**
  String get cycleHealthTitle;

  /// No description provided for @cycleHealthScore.
  ///
  /// In en, this message translates to:
  /// **'Score {score} / 100'**
  String cycleHealthScore(String score);

  /// No description provided for @cycleHealthNoScore.
  ///
  /// In en, this message translates to:
  /// **'No decided stage yet'**
  String get cycleHealthNoScore;

  /// No description provided for @cycleHealthReturnRate.
  ///
  /// In en, this message translates to:
  /// **'Return rate {rate}%'**
  String cycleHealthReturnRate(String rate);

  /// No description provided for @cycleHealthAvgStage.
  ///
  /// In en, this message translates to:
  /// **'Avg stage {hours}h'**
  String cycleHealthAvgStage(String hours);

  /// No description provided for @cycleHealthBlocking.
  ///
  /// In en, this message translates to:
  /// **'Blocking: stage {step}, {count} waiting'**
  String cycleHealthBlocking(String step, String count);

  /// No description provided for @cycleHealthBlockingNone.
  ///
  /// In en, this message translates to:
  /// **'Nothing waiting'**
  String get cycleHealthBlockingNone;

  /// No description provided for @csvImportChooseFile.
  ///
  /// In en, this message translates to:
  /// **'Choose a CSV, Excel (.xlsx) or PDF file'**
  String get csvImportChooseFile;

  /// No description provided for @csvImportChosen.
  ///
  /// In en, this message translates to:
  /// **'Chosen file: {name}'**
  String csvImportChosen(String name);

  /// No description provided for @csvImportUnsupportedFile.
  ///
  /// In en, this message translates to:
  /// **'Choose a CSV, Excel (.xlsx) or text-layer PDF file. Other files cannot be imported as rows, and a scanned PDF has no text to read.'**
  String get csvImportUnsupportedFile;

  /// No description provided for @csvImportFileTooLarge.
  ///
  /// In en, this message translates to:
  /// **'That file is larger than 1 MB. Split it and import each part.'**
  String get csvImportFileTooLarge;

  /// No description provided for @demoDataTitle.
  ///
  /// In en, this message translates to:
  /// **'Demo data'**
  String get demoDataTitle;

  /// No description provided for @demoDataHint.
  ///
  /// In en, this message translates to:
  /// **'Create clearly marked demo draft papers to explore Flow, then remove them in one action. They are your own drafts and are never submitted.'**
  String get demoDataHint;

  /// No description provided for @demoDataCount.
  ///
  /// In en, this message translates to:
  /// **'{count} demo drafts'**
  String demoDataCount(String count);

  /// No description provided for @demoDataCreate.
  ///
  /// In en, this message translates to:
  /// **'Create demo papers'**
  String get demoDataCreate;

  /// No description provided for @demoDataRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove demo papers'**
  String get demoDataRemove;

  /// No description provided for @demoDataDone.
  ///
  /// In en, this message translates to:
  /// **'Demo data updated'**
  String get demoDataDone;

  /// No description provided for @demoDataSkipped.
  ///
  /// In en, this message translates to:
  /// **'Some types were skipped: {types}'**
  String demoDataSkipped(String types);

  /// No description provided for @demoDataRefused.
  ///
  /// In en, this message translates to:
  /// **'Only a top approver can manage demo data.'**
  String get demoDataRefused;

  /// No description provided for @demoDataTenantOn.
  ///
  /// In en, this message translates to:
  /// **'Demo location is on: new demo papers are created there, away from real locations.'**
  String get demoDataTenantOn;

  /// No description provided for @demoDataTenantOff.
  ///
  /// In en, this message translates to:
  /// **'Demo location is off: demo papers are created in your own location.'**
  String get demoDataTenantOff;

  /// No description provided for @demoDataTenantTurnOn.
  ///
  /// In en, this message translates to:
  /// **'Turn demo location on'**
  String get demoDataTenantTurnOn;

  /// No description provided for @demoDataTenantTurnOff.
  ///
  /// In en, this message translates to:
  /// **'Turn demo location off'**
  String get demoDataTenantTurnOff;

  /// No description provided for @emailPaperTitle.
  ///
  /// In en, this message translates to:
  /// **'Paper from email'**
  String get emailPaperTitle;

  /// No description provided for @emailPaperHint.
  ///
  /// In en, this message translates to:
  /// **'Paste a raw email you sent yourself. Subject like [CDV] title, body lines amount: and currency: become the paper.'**
  String get emailPaperHint;

  /// No description provided for @emailPaperRaw.
  ///
  /// In en, this message translates to:
  /// **'Raw email'**
  String get emailPaperRaw;

  /// No description provided for @emailPaperAction.
  ///
  /// In en, this message translates to:
  /// **'Create draft paper'**
  String get emailPaperAction;

  /// No description provided for @emailPaperDone.
  ///
  /// In en, this message translates to:
  /// **'Draft paper created from the email.'**
  String get emailPaperDone;

  /// No description provided for @emailPaperReplayed.
  ///
  /// In en, this message translates to:
  /// **'That email was already turned into a paper; nothing was duplicated.'**
  String get emailPaperReplayed;

  /// No description provided for @emailPaperAttachmentsStored.
  ///
  /// In en, this message translates to:
  /// **'{count} attachment(s) stored.'**
  String emailPaperAttachmentsStored(String count);

  /// No description provided for @emailPaperAttachmentsRefused.
  ///
  /// In en, this message translates to:
  /// **'{count} attachment(s) refused.'**
  String emailPaperAttachmentsRefused(String count);

  /// No description provided for @emailPaperFailed.
  ///
  /// In en, this message translates to:
  /// **'That email could not be turned into a paper.'**
  String get emailPaperFailed;

  /// No description provided for @whatsappTitle.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp notifications'**
  String get whatsappTitle;

  /// No description provided for @whatsappHint.
  ///
  /// In en, this message translates to:
  /// **'Send a WhatsApp message, or open WhatsApp to send it yourself.'**
  String get whatsappHint;

  /// No description provided for @whatsappPhone.
  ///
  /// In en, this message translates to:
  /// **'Phone with country code'**
  String get whatsappPhone;

  /// No description provided for @whatsappMessage.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get whatsappMessage;

  /// No description provided for @whatsappSend.
  ///
  /// In en, this message translates to:
  /// **'Send or get link'**
  String get whatsappSend;

  /// No description provided for @whatsappReady.
  ///
  /// In en, this message translates to:
  /// **'Automatic WhatsApp sending is configured.'**
  String get whatsappReady;

  /// No description provided for @whatsappMissing.
  ///
  /// In en, this message translates to:
  /// **'Automatic sending is not configured; open the link to send from your own WhatsApp.'**
  String get whatsappMissing;

  /// No description provided for @whatsappOpened.
  ///
  /// In en, this message translates to:
  /// **'WhatsApp opened.'**
  String get whatsappOpened;

  /// No description provided for @whatsappInvalidPhone.
  ///
  /// In en, this message translates to:
  /// **'Enter a phone number with country code.'**
  String get whatsappInvalidPhone;

  /// No description provided for @whatsappTemplateParameters.
  ///
  /// In en, this message translates to:
  /// **'Template values, one per line'**
  String get whatsappTemplateParameters;

  /// No description provided for @whatsappTemplateParametersHint.
  ///
  /// In en, this message translates to:
  /// **'In template order, for the automatic send only. Leave empty when the template has none; the message above is for the manual link.'**
  String get whatsappTemplateParametersHint;

  /// No description provided for @whatsappTemplateParametersTooMany.
  ///
  /// In en, this message translates to:
  /// **'At most 10 template values, each at most 500 characters.'**
  String get whatsappTemplateParametersTooMany;

  /// No description provided for @whatsappDeliveries.
  ///
  /// In en, this message translates to:
  /// **'Recent deliveries'**
  String get whatsappDeliveries;

  /// No description provided for @whatsappNoDeliveries.
  ///
  /// In en, this message translates to:
  /// **'No WhatsApp messages sent as the company number yet.'**
  String get whatsappNoDeliveries;

  /// No description provided for @whatsappDeliverySent.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get whatsappDeliverySent;

  /// No description provided for @whatsappDeliveryDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get whatsappDeliveryDelivered;

  /// No description provided for @whatsappDeliveryRead.
  ///
  /// In en, this message translates to:
  /// **'Read'**
  String get whatsappDeliveryRead;

  /// No description provided for @whatsappDeliveryFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get whatsappDeliveryFailed;

  /// No description provided for @whatsappDeliveryError.
  ///
  /// In en, this message translates to:
  /// **'Meta error {code}'**
  String whatsappDeliveryError(String code);

  /// No description provided for @canvasTestRun.
  ///
  /// In en, this message translates to:
  /// **'Test route'**
  String get canvasTestRun;

  /// No description provided for @canvasTestRunHint.
  ///
  /// In en, this message translates to:
  /// **'Try the route with sample values. This only walks the drawing — nothing is saved, sent or approved.'**
  String get canvasTestRunHint;

  /// No description provided for @canvasTestRunGo.
  ///
  /// In en, this message translates to:
  /// **'Run test'**
  String get canvasTestRunGo;

  /// No description provided for @canvasTestRunClear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get canvasTestRunClear;

  /// No description provided for @canvasTestRunStopEnd.
  ///
  /// In en, this message translates to:
  /// **'The route ends here.'**
  String get canvasTestRunStopEnd;

  /// No description provided for @canvasTestRunStopNoEdge.
  ///
  /// In en, this message translates to:
  /// **'The route stops here — no link leaves this card.'**
  String get canvasTestRunStopNoEdge;

  /// No description provided for @canvasTestRunStopMissingSide.
  ///
  /// In en, this message translates to:
  /// **'The {side} side has no link drawn, so the route stops here.'**
  String canvasTestRunStopMissingSide(String side);

  /// No description provided for @canvasTestRunStopLoopLimit.
  ///
  /// In en, this message translates to:
  /// **'The route keeps going around in a circle, so the test stopped.'**
  String get canvasTestRunStopLoopLimit;

  /// No description provided for @canvasTestRunStopEmpty.
  ///
  /// In en, this message translates to:
  /// **'Add a card to test a route.'**
  String get canvasTestRunStopEmpty;

  /// No description provided for @canvasSideTrue.
  ///
  /// In en, this message translates to:
  /// **'True'**
  String get canvasSideTrue;

  /// No description provided for @canvasSideFalse.
  ///
  /// In en, this message translates to:
  /// **'False'**
  String get canvasSideFalse;

  /// No description provided for @canvasSideBody.
  ///
  /// In en, this message translates to:
  /// **'Repeat'**
  String get canvasSideBody;

  /// No description provided for @canvasSideDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get canvasSideDone;

  /// No description provided for @automationCanvasViewSubtitle.
  ///
  /// In en, this message translates to:
  /// **'The trigger, the conditions it checks, and what it does. Drag cards, wire them, and the arrows show which way a run travels.'**
  String get automationCanvasViewSubtitle;

  /// No description provided for @automationCanvasEmpty.
  ///
  /// In en, this message translates to:
  /// **'This workflow has no cards yet. Add a card to start.'**
  String get automationCanvasEmpty;

  /// No description provided for @biometricTitle.
  ///
  /// In en, this message translates to:
  /// **'Biometric lock'**
  String get biometricTitle;

  /// No description provided for @biometricHint.
  ///
  /// In en, this message translates to:
  /// **'Ask for your fingerprint or face when the app opens.'**
  String get biometricHint;

  /// No description provided for @biometricNotEnrolled.
  ///
  /// In en, this message translates to:
  /// **'No fingerprint or face is set up on this phone yet.'**
  String get biometricNotEnrolled;

  /// No description provided for @biometricUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Biometrics are not available on this phone.'**
  String get biometricUnavailable;

  /// No description provided for @biometricUnlock.
  ///
  /// In en, this message translates to:
  /// **'Unlock'**
  String get biometricUnlock;

  /// No description provided for @biometricUsePassword.
  ///
  /// In en, this message translates to:
  /// **'Use password instead'**
  String get biometricUsePassword;

  /// No description provided for @biometricReason.
  ///
  /// In en, this message translates to:
  /// **'Confirm it is you to open Flow'**
  String get biometricReason;

  /// No description provided for @canvasUndo.
  ///
  /// In en, this message translates to:
  /// **'Undo'**
  String get canvasUndo;

  /// No description provided for @canvasRedo.
  ///
  /// In en, this message translates to:
  /// **'Redo'**
  String get canvasRedo;

  /// No description provided for @canvasConnectSide.
  ///
  /// In en, this message translates to:
  /// **'Connect: {side}'**
  String canvasConnectSide(Object side);

  /// No description provided for @canvasConnectHintSide.
  ///
  /// In en, this message translates to:
  /// **'Drawing the {side} wire — tap the card it leads to.'**
  String canvasConnectHintSide(Object side);

  /// No description provided for @canvasSideTaken.
  ///
  /// In en, this message translates to:
  /// **'The {side} side is already wired. Remove that link before drawing another.'**
  String canvasSideTaken(Object side);

  /// No description provided for @canvasLinks.
  ///
  /// In en, this message translates to:
  /// **'Links'**
  String get canvasLinks;

  /// No description provided for @automationCanvasUnsaved.
  ///
  /// In en, this message translates to:
  /// **'Unsaved changes'**
  String get automationCanvasUnsaved;

  /// No description provided for @canvasNodeCommentsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No comments on this card yet.'**
  String get canvasNodeCommentsEmpty;

  /// No description provided for @canvasNodeCommentHint.
  ///
  /// In en, this message translates to:
  /// **'Leave a note on this card for the next manager…'**
  String get canvasNodeCommentHint;

  /// No description provided for @canvasNodeCommentAdd.
  ///
  /// In en, this message translates to:
  /// **'Add comment'**
  String get canvasNodeCommentAdd;

  /// No description provided for @canvasQuorum.
  ///
  /// In en, this message translates to:
  /// **'Approvers needed (parallel)'**
  String get canvasQuorum;

  /// No description provided for @canvasQuorumHint.
  ///
  /// In en, this message translates to:
  /// **'How many distinct approvers this stage needs before the paper moves. 1 is the usual single approval.'**
  String get canvasQuorumHint;

  /// No description provided for @canvasStagePermissions.
  ///
  /// In en, this message translates to:
  /// **'Stage permissions'**
  String get canvasStagePermissions;

  /// No description provided for @canvasStagePermissionsHint.
  ///
  /// In en, this message translates to:
  /// **'Beyond the holder: who may open this paper while it stands at this stage, and who may edit its content there. Editing never approves.'**
  String get canvasStagePermissionsHint;

  /// No description provided for @canvasStageViewRoles.
  ///
  /// In en, this message translates to:
  /// **'May view — roles'**
  String get canvasStageViewRoles;

  /// No description provided for @canvasStageEditRoles.
  ///
  /// In en, this message translates to:
  /// **'May edit — roles'**
  String get canvasStageEditRoles;

  /// No description provided for @canvasStageViewPeople.
  ///
  /// In en, this message translates to:
  /// **'May view — people'**
  String get canvasStageViewPeople;

  /// No description provided for @canvasStageEditPeople.
  ///
  /// In en, this message translates to:
  /// **'May edit — people'**
  String get canvasStageEditPeople;

  /// No description provided for @canvasStagePermissionsNone.
  ///
  /// In en, this message translates to:
  /// **'Nobody extra'**
  String get canvasStagePermissionsNone;

  /// No description provided for @canvasLeadsTo.
  ///
  /// In en, this message translates to:
  /// **'Leads to'**
  String get canvasLeadsTo;

  /// No description provided for @canvasNeedsStage.
  ///
  /// In en, this message translates to:
  /// **'A cycle needs at least one approval or subflow stage.'**
  String get canvasNeedsStage;

  /// No description provided for @canvasNodeNeedsLabel.
  ///
  /// In en, this message translates to:
  /// **'Every card needs a name.'**
  String get canvasNodeNeedsLabel;

  /// No description provided for @canvasSubflowNeedsType.
  ///
  /// In en, this message translates to:
  /// **'A subflow stage needs the paper type it invokes.'**
  String get canvasSubflowNeedsType;

  /// No description provided for @canvasQuorumPerson.
  ///
  /// In en, this message translates to:
  /// **'A stage given to one named person cannot need a quorum.'**
  String get canvasQuorumPerson;

  /// No description provided for @canvasConditionInvalid.
  ///
  /// In en, this message translates to:
  /// **'The branch condition needs a field key, a comparison and a value.'**
  String get canvasConditionInvalid;

  /// No description provided for @canvasValidationNoHolder.
  ///
  /// In en, this message translates to:
  /// **'{label} has no holder yet'**
  String canvasValidationNoHolder(String label);

  /// No description provided for @canvasUnsavedChanges.
  ///
  /// In en, this message translates to:
  /// **'Unsaved changes'**
  String get canvasUnsavedChanges;

  /// No description provided for @canvasDiscardChanges.
  ///
  /// In en, this message translates to:
  /// **'Discard changes'**
  String get canvasDiscardChanges;

  /// No description provided for @canvasPublishDraft.
  ///
  /// In en, this message translates to:
  /// **'Publish draft'**
  String get canvasPublishDraft;

  /// No description provided for @canvasRollback.
  ///
  /// In en, this message translates to:
  /// **'Rollback'**
  String get canvasRollback;

  /// No description provided for @canvasHeldByRole.
  ///
  /// In en, this message translates to:
  /// **'{role}'**
  String canvasHeldByRole(String role);

  /// No description provided for @canvasHeldByNamed.
  ///
  /// In en, this message translates to:
  /// **'also granted to {names}'**
  String canvasHeldByNamed(String names);

  /// No description provided for @canvasHeldByNobody.
  ///
  /// In en, this message translates to:
  /// **'no holder yet'**
  String get canvasHeldByNobody;

  /// No description provided for @canvasGrantOnePerson.
  ///
  /// In en, this message translates to:
  /// **'Give this stage to one person'**
  String get canvasGrantOnePerson;

  /// No description provided for @canvasOpenGrantRule.
  ///
  /// In en, this message translates to:
  /// **'Open the rule that grants it'**
  String get canvasOpenGrantRule;

  /// No description provided for @canvasNameSeparator.
  ///
  /// In en, this message translates to:
  /// **', '**
  String get canvasNameSeparator;

  /// No description provided for @canvasNodeLabelTooLong.
  ///
  /// In en, this message translates to:
  /// **'A card name is at most 80 characters.'**
  String get canvasNodeLabelTooLong;

  /// No description provided for @canvasTooManyCards.
  ///
  /// In en, this message translates to:
  /// **'A cycle holds at most 80 cards and 200 wires.'**
  String get canvasTooManyCards;

  /// No description provided for @canvasTemplates.
  ///
  /// In en, this message translates to:
  /// **'Cycle templates'**
  String get canvasTemplates;

  /// No description provided for @canvasTemplatesHint.
  ///
  /// In en, this message translates to:
  /// **'A named starting point, generated onto the board for you to review before saving.'**
  String get canvasTemplatesHint;

  /// No description provided for @canvasTemplateSimple.
  ///
  /// In en, this message translates to:
  /// **'Simple approval'**
  String get canvasTemplateSimple;

  /// No description provided for @canvasTemplatePayment.
  ///
  /// In en, this message translates to:
  /// **'Payment voucher'**
  String get canvasTemplatePayment;

  /// No description provided for @canvasTemplatePurchase.
  ///
  /// In en, this message translates to:
  /// **'Purchase request'**
  String get canvasTemplatePurchase;

  /// No description provided for @canvasTemplateExecutive.
  ///
  /// In en, this message translates to:
  /// **'Executive sign-off'**
  String get canvasTemplateExecutive;

  /// No description provided for @canvasValidationTitle.
  ///
  /// In en, this message translates to:
  /// **'Live check'**
  String get canvasValidationTitle;

  /// No description provided for @canvasValidationOk.
  ///
  /// In en, this message translates to:
  /// **'No problems on this canvas'**
  String get canvasValidationOk;

  /// No description provided for @canvasValidationDuplicateId.
  ///
  /// In en, this message translates to:
  /// **'Two cards carry the same id: {label}'**
  String canvasValidationDuplicateId(String label);

  /// No description provided for @canvasValidationDuplicateEdge.
  ///
  /// In en, this message translates to:
  /// **'The same connection is drawn twice from {label}'**
  String canvasValidationDuplicateEdge(String label);

  /// No description provided for @canvasValidationDanglingEdge.
  ///
  /// In en, this message translates to:
  /// **'A connection points at a card that is not on the canvas'**
  String get canvasValidationDanglingEdge;

  /// No description provided for @canvasValidationSelfEdge.
  ///
  /// In en, this message translates to:
  /// **'{label} points at itself'**
  String canvasValidationSelfEdge(String label);

  /// No description provided for @canvasValidationBranchSides.
  ///
  /// In en, this message translates to:
  /// **'{label} needs exactly one true and one false connection'**
  String canvasValidationBranchSides(String label);

  /// No description provided for @canvasValidationBranchWithoutCondition.
  ///
  /// In en, this message translates to:
  /// **'{label} has a true/false connection but no condition'**
  String canvasValidationBranchWithoutCondition(String label);

  /// No description provided for @canvasValidationTooManyOutgoing.
  ///
  /// In en, this message translates to:
  /// **'{label} points at more than one next stage'**
  String canvasValidationTooManyOutgoing(String label);

  /// No description provided for @canvasValidationUnreachable.
  ///
  /// In en, this message translates to:
  /// **'{label} cannot be reached from the start'**
  String canvasValidationUnreachable(String label);

  /// No description provided for @canvasOwnerWorkload.
  ///
  /// In en, this message translates to:
  /// **'{count} papers waiting on this holder'**
  String canvasOwnerWorkload(String count);

  /// No description provided for @configTransferEntitiesOutboundDestination.
  ///
  /// In en, this message translates to:
  /// **'Outbound destinations (pending approval)'**
  String get configTransferEntitiesOutboundDestination;

  /// No description provided for @configTransferEntitiesSodRule.
  ///
  /// In en, this message translates to:
  /// **'Separation-of-duties rules'**
  String get configTransferEntitiesSodRule;

  /// No description provided for @configTransferEntitiesNotificationPrefs.
  ///
  /// In en, this message translates to:
  /// **'Notification quiet hours and mutes'**
  String get configTransferEntitiesNotificationPrefs;

  /// No description provided for @configTransferEntitiesDepartmentManager.
  ///
  /// In en, this message translates to:
  /// **'Department managers'**
  String get configTransferEntitiesDepartmentManager;

  /// No description provided for @nameField.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get nameField;

  /// No description provided for @errorsBadRequest.
  ///
  /// In en, this message translates to:
  /// **'The request could not be read. Nothing was saved; check the values and try again.'**
  String get errorsBadRequest;

  /// No description provided for @errorsPasswordChangeRequired.
  ///
  /// In en, this message translates to:
  /// **'Change your password before you continue.'**
  String get errorsPasswordChangeRequired;

  /// No description provided for @errorsTooBusy.
  ///
  /// In en, this message translates to:
  /// **'The system is busy with another operation. Wait a moment and try again.'**
  String get errorsTooBusy;

  /// No description provided for @errorsFieldNoDigits.
  ///
  /// In en, this message translates to:
  /// **'A name cannot contain numbers.'**
  String get errorsFieldNoDigits;

  /// No description provided for @errorsFieldNoControl.
  ///
  /// In en, this message translates to:
  /// **'Remove the hidden control characters.'**
  String get errorsFieldNoControl;

  /// No description provided for @errorsFieldEmailShape.
  ///
  /// In en, this message translates to:
  /// **'Write the address as name@domain.'**
  String get errorsFieldEmailShape;

  /// No description provided for @errorsFieldEmailDomain.
  ///
  /// In en, this message translates to:
  /// **'The address must be a company address ending in @flow.'**
  String get errorsFieldEmailDomain;

  /// No description provided for @errorsFieldNoLetters.
  ///
  /// In en, this message translates to:
  /// **'This field takes numbers only.'**
  String get errorsFieldNoLetters;

  /// No description provided for @errorsFieldNumberFormat.
  ///
  /// In en, this message translates to:
  /// **'Write the number with digits only, no letters or symbols.'**
  String get errorsFieldNumberFormat;

  /// No description provided for @errorsFieldInvalidChoice.
  ///
  /// In en, this message translates to:
  /// **'Choose one of the listed values.'**
  String get errorsFieldInvalidChoice;

  /// No description provided for @errorsFieldUnknownField.
  ///
  /// In en, this message translates to:
  /// **'This field is not part of this request.'**
  String get errorsFieldUnknownField;

  /// No description provided for @errorsFieldDuplicate.
  ///
  /// In en, this message translates to:
  /// **'Another record already uses this value.'**
  String get errorsFieldDuplicate;

  /// No description provided for @errorsFieldUnknownReference.
  ///
  /// In en, this message translates to:
  /// **'This points at something that does not exist.'**
  String get errorsFieldUnknownReference;

  /// No description provided for @errorsDetailFieldNotWritableInState.
  ///
  /// In en, this message translates to:
  /// **'The paper is in a state this workflow may not change a field in.'**
  String get errorsDetailFieldNotWritableInState;

  /// No description provided for @errorsDetailFieldRefusedByRule.
  ///
  /// In en, this message translates to:
  /// **'A rule forbids this workflow from writing that field.'**
  String get errorsDetailFieldRefusedByRule;

  /// No description provided for @errorsDetailNoLocationAccess.
  ///
  /// In en, this message translates to:
  /// **'Your account is not assigned to this location.'**
  String get errorsDetailNoLocationAccess;

  /// No description provided for @errorsDetailNoDocumentAccess.
  ///
  /// In en, this message translates to:
  /// **'This paper is outside what your account can see.'**
  String get errorsDetailNoDocumentAccess;

  /// No description provided for @errorsDetailNotTheCreator.
  ///
  /// In en, this message translates to:
  /// **'Only the person who wrote the paper can do this.'**
  String get errorsDetailNotTheCreator;

  /// No description provided for @errorsDetailOwnRequest.
  ///
  /// In en, this message translates to:
  /// **'You cannot answer your own access request.'**
  String get errorsDetailOwnRequest;

  /// No description provided for @errorsDetailOwnAccount.
  ///
  /// In en, this message translates to:
  /// **'You cannot change your own account this way.'**
  String get errorsDetailOwnAccount;

  /// No description provided for @errorsDetailTopRoleProtected.
  ///
  /// In en, this message translates to:
  /// **'A top approval role cannot be changed while it is the last active holder.'**
  String get errorsDetailTopRoleProtected;

  /// No description provided for @errorsDetailNeedsTopApprover.
  ///
  /// In en, this message translates to:
  /// **'Only a top approver can change an account that holds an approval role.'**
  String get errorsDetailNeedsTopApprover;

  /// No description provided for @errorsDetailCannotCheckChange.
  ///
  /// In en, this message translates to:
  /// **'This change is not yours to check.'**
  String get errorsDetailCannotCheckChange;

  /// No description provided for @errorsDetailApprovedItYourself.
  ///
  /// In en, this message translates to:
  /// **'You approved a stage on this paper, so someone else records the payment.'**
  String get errorsDetailApprovedItYourself;

  /// No description provided for @errorsDetailDraftNotForwardable.
  ///
  /// In en, this message translates to:
  /// **'A draft cannot be forwarded. Send it for approval first.'**
  String get errorsDetailDraftNotForwardable;

  /// No description provided for @errorsDetailColleagueOutsideLocation.
  ///
  /// In en, this message translates to:
  /// **'That colleague is not assigned to this location.'**
  String get errorsDetailColleagueOutsideLocation;

  /// No description provided for @errorsDetailNotYourDraft.
  ///
  /// In en, this message translates to:
  /// **'Only your own draft can be deleted.'**
  String get errorsDetailNotYourDraft;

  /// No description provided for @errorsDetailTypeNotGranted.
  ///
  /// In en, this message translates to:
  /// **'Your account has not been given this paper type.'**
  String get errorsDetailTypeNotGranted;

  /// No description provided for @errorsDetailCannotPay.
  ///
  /// In en, this message translates to:
  /// **'Recording a payment is not open to your account.'**
  String get errorsDetailCannotPay;

  /// No description provided for @errorsDetailCannotCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancelling a paper in review is not open to your account.'**
  String get errorsDetailCannotCancel;

  /// No description provided for @errorsDetailCannotForward.
  ///
  /// In en, this message translates to:
  /// **'Forwarding papers is not open to your account.'**
  String get errorsDetailCannotForward;

  /// No description provided for @errorsDetailCannotDeleteDraft.
  ///
  /// In en, this message translates to:
  /// **'Deleting drafts is not open to your account.'**
  String get errorsDetailCannotDeleteDraft;

  /// No description provided for @errorsDetailCannotBulkApprove.
  ///
  /// In en, this message translates to:
  /// **'Approving in bulk is not open to your account.'**
  String get errorsDetailCannotBulkApprove;

  /// No description provided for @errorsDetailCannotCreate.
  ///
  /// In en, this message translates to:
  /// **'Creating papers is not open to your account.'**
  String get errorsDetailCannotCreate;

  /// No description provided for @errorsDetailCannotExport.
  ///
  /// In en, this message translates to:
  /// **'Exporting is not open to your account.'**
  String get errorsDetailCannotExport;

  /// No description provided for @errorsDetailCannotViewAudit.
  ///
  /// In en, this message translates to:
  /// **'Reading the audit log is not open to your account.'**
  String get errorsDetailCannotViewAudit;

  /// No description provided for @errorsDetailCannotDownloadReport.
  ///
  /// In en, this message translates to:
  /// **'Downloading reports is not open to your account.'**
  String get errorsDetailCannotDownloadReport;

  /// No description provided for @errorsDetailCannotUploadArchive.
  ///
  /// In en, this message translates to:
  /// **'Adding to the archive is not open to your account.'**
  String get errorsDetailCannotUploadArchive;

  /// No description provided for @errorsDetailCannotDownloadArchive.
  ///
  /// In en, this message translates to:
  /// **'Downloading from the archive is not open to your account.'**
  String get errorsDetailCannotDownloadArchive;

  /// No description provided for @errorsDetailCannotDeleteArchive.
  ///
  /// In en, this message translates to:
  /// **'Deleting from the archive is not open to your account.'**
  String get errorsDetailCannotDeleteArchive;

  /// No description provided for @errorsDetailCannotLinkArchive.
  ///
  /// In en, this message translates to:
  /// **'Linking archive records is not open to your account.'**
  String get errorsDetailCannotLinkArchive;

  /// No description provided for @errorsDetailCannotAnnounce.
  ///
  /// In en, this message translates to:
  /// **'Sending an announcement is not open to your account.'**
  String get errorsDetailCannotAnnounce;

  /// No description provided for @errorsDetailCannotReassign.
  ///
  /// In en, this message translates to:
  /// **'Reassigning a step is not open to your account.'**
  String get errorsDetailCannotReassign;

  /// No description provided for @errorsDetailCannotViewDirectory.
  ///
  /// In en, this message translates to:
  /// **'The staff directory is not open to your account.'**
  String get errorsDetailCannotViewDirectory;

  /// No description provided for @errorsDetailCannotViewDelivery.
  ///
  /// In en, this message translates to:
  /// **'Message delivery status is not open to your account.'**
  String get errorsDetailCannotViewDelivery;

  /// No description provided for @errorsDetailCannotViewMailbox.
  ///
  /// In en, this message translates to:
  /// **'Mailbox polling status is not open to your account.'**
  String get errorsDetailCannotViewMailbox;

  /// No description provided for @errorsFieldAddressShape.
  ///
  /// In en, this message translates to:
  /// **'This is not an address. Write it in full, like https://erp.example.com/odata.'**
  String get errorsFieldAddressShape;

  /// No description provided for @errorsFieldAddressScheme.
  ///
  /// In en, this message translates to:
  /// **'An address starts with http:// or https://.'**
  String get errorsFieldAddressScheme;

  /// No description provided for @errorsFieldAddressCredentials.
  ///
  /// In en, this message translates to:
  /// **'Do not put a user name or password in the address; the secret has its own field.'**
  String get errorsFieldAddressCredentials;

  /// No description provided for @errorsFieldAddressMetadata.
  ///
  /// In en, this message translates to:
  /// **'This address is the cloud metadata endpoint, which no source may point at.'**
  String get errorsFieldAddressMetadata;

  /// No description provided for @imapTitle.
  ///
  /// In en, this message translates to:
  /// **'Papers mailbox'**
  String get imapTitle;

  /// No description provided for @imapPolling.
  ///
  /// In en, this message translates to:
  /// **'Mailbox polling is on: Flow checks the papers mailbox every {seconds} seconds and turns each verified email from a person\'s own account into their draft paper.'**
  String imapPolling(String seconds);

  /// No description provided for @imapConfiguredOff.
  ///
  /// In en, this message translates to:
  /// **'A papers mailbox is configured but polling is off. The operator enables it with EMAIL_IMAP_ENABLED=true.'**
  String get imapConfiguredOff;

  /// No description provided for @imapMissing.
  ///
  /// In en, this message translates to:
  /// **'Mailbox polling is not configured. The operator sets: {missing}. Pasting a raw email above still works.'**
  String imapMissing(String missing);

  /// No description provided for @imapLastPoll.
  ///
  /// In en, this message translates to:
  /// **'Last mailbox check: {at}'**
  String imapLastPoll(String at);

  /// No description provided for @imapLastResult.
  ///
  /// In en, this message translates to:
  /// **'Last check created {created} papers, replayed {replayed} already-created, and refused {failed} (refused mail stays unread).'**
  String imapLastResult(String created, String replayed, String failed);

  /// No description provided for @imapLastError.
  ///
  /// In en, this message translates to:
  /// **'Last mailbox problem: {category}'**
  String imapLastError(String category);

  /// No description provided for @imapErrorConnect.
  ///
  /// In en, this message translates to:
  /// **'the mailbox server could not be reached'**
  String get imapErrorConnect;

  /// No description provided for @imapErrorTls.
  ///
  /// In en, this message translates to:
  /// **'the secure connection to the mailbox failed'**
  String get imapErrorTls;

  /// No description provided for @imapErrorAuth.
  ///
  /// In en, this message translates to:
  /// **'the mailbox login was refused'**
  String get imapErrorAuth;

  /// No description provided for @imapErrorMailbox.
  ///
  /// In en, this message translates to:
  /// **'the mailbox could not be opened for marking mail read'**
  String get imapErrorMailbox;

  /// No description provided for @imapErrorProtocol.
  ///
  /// In en, this message translates to:
  /// **'the mailbox server answered unexpectedly'**
  String get imapErrorProtocol;

  /// No description provided for @imapErrorTimeout.
  ///
  /// In en, this message translates to:
  /// **'the mailbox server did not answer in time'**
  String get imapErrorTimeout;

  /// No description provided for @imapErrorOversize.
  ///
  /// In en, this message translates to:
  /// **'a message was larger than the configured limit'**
  String get imapErrorOversize;

  /// No description provided for @imapErrorUnreadable.
  ///
  /// In en, this message translates to:
  /// **'a message could not be read as a paper'**
  String get imapErrorUnreadable;

  /// No description provided for @imapErrorSenderUnknown.
  ///
  /// In en, this message translates to:
  /// **'a sender is not an active Flow account'**
  String get imapErrorSenderUnknown;

  /// No description provided for @imapErrorSenderUnverified.
  ///
  /// In en, this message translates to:
  /// **'a sender could not be verified (DMARC/DKIM)'**
  String get imapErrorSenderUnverified;

  /// No description provided for @imapErrorSenderMismatch.
  ///
  /// In en, this message translates to:
  /// **'a sender did not match its account'**
  String get imapErrorSenderMismatch;

  /// No description provided for @imapErrorMissingType.
  ///
  /// In en, this message translates to:
  /// **'a message named no paper type, e.g. [CDV] in the subject'**
  String get imapErrorMissingType;

  /// No description provided for @imapErrorMissingSite.
  ///
  /// In en, this message translates to:
  /// **'a message named no location (site: line)'**
  String get imapErrorMissingSite;

  /// No description provided for @imapErrorRefused.
  ///
  /// In en, this message translates to:
  /// **'a paper was refused by the usual creation rules'**
  String get imapErrorRefused;

  /// No description provided for @imapErrorMarkSeen.
  ///
  /// In en, this message translates to:
  /// **'a paper was created but the message could not be marked read; it will replay safely'**
  String get imapErrorMarkSeen;

  /// No description provided for @imapErrorUnknown.
  ///
  /// In en, this message translates to:
  /// **'an unexpected problem; check the server log'**
  String get imapErrorUnknown;

  /// No description provided for @rolesAdminTitle.
  ///
  /// In en, this message translates to:
  /// **'Roles'**
  String get rolesAdminTitle;

  /// No description provided for @rolesAdminSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Position roles are data: create one, set its flags and what it may do by default, and it works at once.'**
  String get rolesAdminSubtitle;

  /// No description provided for @rolesAdminNewRole.
  ///
  /// In en, this message translates to:
  /// **'New role'**
  String get rolesAdminNewRole;

  /// No description provided for @rolesAdminEditRole.
  ///
  /// In en, this message translates to:
  /// **'Edit role — {name}'**
  String rolesAdminEditRole(Object name);

  /// No description provided for @rolesAdminCodeHint.
  ///
  /// In en, this message translates to:
  /// **'Lower-case letters, digits and underscores. The code never changes after creation.'**
  String get rolesAdminCodeHint;

  /// No description provided for @rolesAdminFlags.
  ///
  /// In en, this message translates to:
  /// **'Flags'**
  String get rolesAdminFlags;

  /// No description provided for @rolesAdminBundle.
  ///
  /// In en, this message translates to:
  /// **'Default capabilities'**
  String get rolesAdminBundle;

  /// No description provided for @rolesAdminHolders.
  ///
  /// In en, this message translates to:
  /// **'Holders'**
  String get rolesAdminHolders;

  /// No description provided for @rolesAdminSystem.
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get rolesAdminSystem;

  /// No description provided for @rolesAdminBundleHint.
  ///
  /// In en, this message translates to:
  /// **'What a holder of this role may do by default. Per-person overrides on the access screen still apply on top.'**
  String get rolesAdminBundleHint;

  /// No description provided for @rolesAdminActiveHint.
  ///
  /// In en, this message translates to:
  /// **'An inactive role cannot be assigned and stops counting for the people who hold it.'**
  String get rolesAdminActiveHint;

  /// No description provided for @rolesAdminClaimScope.
  ///
  /// In en, this message translates to:
  /// **'Claimed'**
  String get rolesAdminClaimScope;

  /// No description provided for @rolesAdminFlagAllSites.
  ///
  /// In en, this message translates to:
  /// **'Every factory'**
  String get rolesAdminFlagAllSites;

  /// No description provided for @rolesAdminFlagSiteWideView.
  ///
  /// In en, this message translates to:
  /// **'Site-wide view'**
  String get rolesAdminFlagSiteWideView;

  /// No description provided for @rolesAdminFlagTopApprover.
  ///
  /// In en, this message translates to:
  /// **'Top approver'**
  String get rolesAdminFlagTopApprover;

  /// No description provided for @rolesAdminFlagAdminGrantOnly.
  ///
  /// In en, this message translates to:
  /// **'Administrator grants only'**
  String get rolesAdminFlagAdminGrantOnly;

  /// No description provided for @rolesAdminFlagSignupOffered.
  ///
  /// In en, this message translates to:
  /// **'Offered at sign-up'**
  String get rolesAdminFlagSignupOffered;

  /// No description provided for @rolesAdminFlagHintAllSites.
  ///
  /// In en, this message translates to:
  /// **'Holders reach every factory, assigned or not.'**
  String get rolesAdminFlagHintAllSites;

  /// No description provided for @rolesAdminFlagHintSiteWideView.
  ///
  /// In en, this message translates to:
  /// **'Holders see every document of the factories they can access.'**
  String get rolesAdminFlagHintSiteWideView;

  /// No description provided for @rolesAdminFlagHintTopApprover.
  ///
  /// In en, this message translates to:
  /// **'Holders approve at the top of any factory\'s chain.'**
  String get rolesAdminFlagHintTopApprover;

  /// No description provided for @rolesAdminFlagHintAdminGrantOnly.
  ///
  /// In en, this message translates to:
  /// **'Only the Administrator may grant this role; lower admins cannot.'**
  String get rolesAdminFlagHintAdminGrantOnly;

  /// No description provided for @rolesAdminFlagHintSignupOffered.
  ///
  /// In en, this message translates to:
  /// **'Shown on the sign-up form while its claim is free.'**
  String get rolesAdminFlagHintSignupOffered;

  /// No description provided for @rolesAdminClaimNone.
  ///
  /// In en, this message translates to:
  /// **'Freely held'**
  String get rolesAdminClaimNone;

  /// No description provided for @rolesAdminClaimGlobal.
  ///
  /// In en, this message translates to:
  /// **'Once, company-wide'**
  String get rolesAdminClaimGlobal;

  /// No description provided for @rolesAdminClaimFactory.
  ///
  /// In en, this message translates to:
  /// **'Once per factory'**
  String get rolesAdminClaimFactory;

  /// No description provided for @rolesAdminClaimDepartment.
  ///
  /// In en, this message translates to:
  /// **'Once per department'**
  String get rolesAdminClaimDepartment;

  /// No description provided for @navRoles.
  ///
  /// In en, this message translates to:
  /// **'Roles'**
  String get navRoles;

  /// No description provided for @etaFloor.
  ///
  /// In en, this message translates to:
  /// **'Floor'**
  String get etaFloor;

  /// No description provided for @etaRoom.
  ///
  /// In en, this message translates to:
  /// **'Room'**
  String get etaRoom;

  /// No description provided for @etaAdditionalInformation.
  ///
  /// In en, this message translates to:
  /// **'Additional information'**
  String get etaAdditionalInformation;

  /// No description provided for @adminDescGuide.
  ///
  /// In en, this message translates to:
  /// **'How everything here works, for your role: what each screen does and where each task is done.'**
  String get adminDescGuide;

  /// No description provided for @adminDescRoles.
  ///
  /// In en, this message translates to:
  /// **'The position roles themselves: their flags and what each one may do by default.'**
  String get adminDescRoles;

  /// No description provided for @adminDescCsvImport.
  ///
  /// In en, this message translates to:
  /// **'Bring accounts or papers in from a CSV file, checked line by line first.'**
  String get adminDescCsvImport;

  /// No description provided for @cyclesEmpty.
  ///
  /// In en, this message translates to:
  /// **'No approval cycles yet. Create a document type and its cycle appears here.'**
  String get cyclesEmpty;

  /// No description provided for @notifprefsEventPrivilegeChangeSubmitted.
  ///
  /// In en, this message translates to:
  /// **'Privilege change waiting for a checker'**
  String get notifprefsEventPrivilegeChangeSubmitted;

  /// No description provided for @notifprefsEventPrivilegeChangeApproved.
  ///
  /// In en, this message translates to:
  /// **'Privilege change approved'**
  String get notifprefsEventPrivilegeChangeApproved;

  /// No description provided for @notifprefsEventPrivilegeChangeRejected.
  ///
  /// In en, this message translates to:
  /// **'Privilege change declined'**
  String get notifprefsEventPrivilegeChangeRejected;

  /// No description provided for @notifprefsEventPrivilegeChangeCancelled.
  ///
  /// In en, this message translates to:
  /// **'Privilege change cancelled'**
  String get notifprefsEventPrivilegeChangeCancelled;

  /// No description provided for @notifprefsEventPrivilegeChangeConflict.
  ///
  /// In en, this message translates to:
  /// **'Privilege change needs proposing again'**
  String get notifprefsEventPrivilegeChangeConflict;

  /// No description provided for @notificationsEventsPrivilegeChangeSubmitted.
  ///
  /// In en, this message translates to:
  /// **'A privilege change is waiting for a checker'**
  String get notificationsEventsPrivilegeChangeSubmitted;

  /// No description provided for @notificationsEventsPrivilegeChangeApproved.
  ///
  /// In en, this message translates to:
  /// **'A privilege change was approved'**
  String get notificationsEventsPrivilegeChangeApproved;

  /// No description provided for @notificationsEventsPrivilegeChangeRejected.
  ///
  /// In en, this message translates to:
  /// **'A privilege change was declined'**
  String get notificationsEventsPrivilegeChangeRejected;

  /// No description provided for @notificationsEventsPrivilegeChangeCancelled.
  ///
  /// In en, this message translates to:
  /// **'A privilege change was cancelled'**
  String get notificationsEventsPrivilegeChangeCancelled;

  /// No description provided for @notificationsEventsPrivilegeChangeConflict.
  ///
  /// In en, this message translates to:
  /// **'A privilege change needs proposing again'**
  String get notificationsEventsPrivilegeChangeConflict;

  /// No description provided for @accountTwoFactor.
  ///
  /// In en, this message translates to:
  /// **'Two-factor authentication'**
  String get accountTwoFactor;

  /// No description provided for @accountTwoFactorHint.
  ///
  /// In en, this message translates to:
  /// **'A second step at sign-in: a code from your authenticator app. Recovery codes cover a lost phone.'**
  String get accountTwoFactorHint;

  /// No description provided for @accountTwoFactorOff.
  ///
  /// In en, this message translates to:
  /// **'Two-factor authentication is off.'**
  String get accountTwoFactorOff;

  /// No description provided for @accountTwoFactorOnNow.
  ///
  /// In en, this message translates to:
  /// **'Two-factor authentication is on.'**
  String get accountTwoFactorOnNow;

  /// No description provided for @accountTwoFactorOn.
  ///
  /// In en, this message translates to:
  /// **'On since {at}'**
  String accountTwoFactorOn(String at);

  /// No description provided for @accountTwoFactorCodesLeft.
  ///
  /// In en, this message translates to:
  /// **'Recovery codes left: {count}'**
  String accountTwoFactorCodesLeft(String count);

  /// No description provided for @accountTwoFactorEnable.
  ///
  /// In en, this message translates to:
  /// **'Turn on'**
  String get accountTwoFactorEnable;

  /// No description provided for @accountTwoFactorDisable.
  ///
  /// In en, this message translates to:
  /// **'Turn off'**
  String get accountTwoFactorDisable;

  /// No description provided for @accountTwoFactorRegenerate.
  ///
  /// In en, this message translates to:
  /// **'New recovery codes'**
  String get accountTwoFactorRegenerate;

  /// No description provided for @accountTwoFactorCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get accountTwoFactorCancel;

  /// No description provided for @accountTwoFactorConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get accountTwoFactorConfirm;

  /// No description provided for @accountTwoFactorCode.
  ///
  /// In en, this message translates to:
  /// **'Code from the app'**
  String get accountTwoFactorCode;

  /// No description provided for @accountTwoFactorPasswordHint.
  ///
  /// In en, this message translates to:
  /// **'Type your password to start. Nothing changes until you confirm a code.'**
  String get accountTwoFactorPasswordHint;

  /// No description provided for @accountTwoFactorScan.
  ///
  /// In en, this message translates to:
  /// **'Scan this with your authenticator app, then type the six-digit code it shows.'**
  String get accountTwoFactorScan;

  /// No description provided for @accountTwoFactorSecret.
  ///
  /// In en, this message translates to:
  /// **'Or type this key:'**
  String get accountTwoFactorSecret;

  /// No description provided for @accountTwoFactorRecoveryTitle.
  ///
  /// In en, this message translates to:
  /// **'Recovery codes'**
  String get accountTwoFactorRecoveryTitle;

  /// No description provided for @accountTwoFactorRecoveryNote.
  ///
  /// In en, this message translates to:
  /// **'Each code works once. Keep them somewhere safe and offline; they are shown only now.'**
  String get accountTwoFactorRecoveryNote;

  /// No description provided for @accountTwoFactorRecoveryDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get accountTwoFactorRecoveryDone;

  /// No description provided for @accountTwoFactorDisableHint.
  ///
  /// In en, this message translates to:
  /// **'Type your password and a current code to turn it off.'**
  String get accountTwoFactorDisableHint;

  /// No description provided for @accountTwoFactorRegenerateHint.
  ///
  /// In en, this message translates to:
  /// **'Type your password and a current code to replace every recovery code.'**
  String get accountTwoFactorRegenerateHint;

  /// No description provided for @accountTwoFactorEnabled.
  ///
  /// In en, this message translates to:
  /// **'Two-factor authentication is on'**
  String get accountTwoFactorEnabled;

  /// No description provided for @accountTwoFactorDisabled.
  ///
  /// In en, this message translates to:
  /// **'Two-factor authentication is off now'**
  String get accountTwoFactorDisabled;

  /// No description provided for @accountTwoFactorCodesIssued.
  ///
  /// In en, this message translates to:
  /// **'New recovery codes issued'**
  String get accountTwoFactorCodesIssued;

  /// No description provided for @accountTwoFactorUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Two-factor authentication is not available on this installation.'**
  String get accountTwoFactorUnavailable;

  /// No description provided for @pinTitle.
  ///
  /// In en, this message translates to:
  /// **'Your PIN'**
  String get pinTitle;

  /// No description provided for @pinHint.
  ///
  /// In en, this message translates to:
  /// **'Enter the PIN you set in your account. Not your password.'**
  String get pinHint;

  /// No description provided for @pinLabel.
  ///
  /// In en, this message translates to:
  /// **'PIN'**
  String get pinLabel;

  /// No description provided for @pinSubmit.
  ///
  /// In en, this message translates to:
  /// **'Sign in'**
  String get pinSubmit;

  /// No description provided for @pinInvalid.
  ///
  /// In en, this message translates to:
  /// **'That PIN is not right. Check the digits and try again, or ask an administrator to reset it.'**
  String get pinInvalid;

  /// No description provided for @pinBack.
  ///
  /// In en, this message translates to:
  /// **'Back to sign in'**
  String get pinBack;

  /// No description provided for @accountPin.
  ///
  /// In en, this message translates to:
  /// **'Sign-in PIN'**
  String get accountPin;

  /// No description provided for @accountPinHint.
  ///
  /// In en, this message translates to:
  /// **'A six-digit PIN you choose, asked for after your password when you sign in.'**
  String get accountPinHint;

  /// No description provided for @accountPinOn.
  ///
  /// In en, this message translates to:
  /// **'On. Your password and your PIN are both asked for at sign-in.'**
  String get accountPinOn;

  /// No description provided for @accountPinOff.
  ///
  /// In en, this message translates to:
  /// **'Off. Your password alone signs you in.'**
  String get accountPinOff;

  /// No description provided for @accountPinSet.
  ///
  /// In en, this message translates to:
  /// **'Set a PIN'**
  String get accountPinSet;

  /// No description provided for @accountPinSetHint.
  ///
  /// In en, this message translates to:
  /// **'Enter your password, then choose six digits you can remember. Not a run like 123456.'**
  String get accountPinSetHint;

  /// No description provided for @accountPinNew.
  ///
  /// In en, this message translates to:
  /// **'New PIN'**
  String get accountPinNew;

  /// No description provided for @accountPinCurrent.
  ///
  /// In en, this message translates to:
  /// **'Current PIN'**
  String get accountPinCurrent;

  /// No description provided for @accountPinChange.
  ///
  /// In en, this message translates to:
  /// **'Change the PIN'**
  String get accountPinChange;

  /// No description provided for @accountPinChangeHint.
  ///
  /// In en, this message translates to:
  /// **'Enter the PIN you use now, then the new one.'**
  String get accountPinChangeHint;

  /// No description provided for @accountPinCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get accountPinCancel;

  /// No description provided for @accountPinSaved.
  ///
  /// In en, this message translates to:
  /// **'Your PIN is set.'**
  String get accountPinSaved;

  /// No description provided for @accountPinChanged.
  ///
  /// In en, this message translates to:
  /// **'Your PIN is changed.'**
  String get accountPinChanged;

  /// No description provided for @accountPinLocked.
  ///
  /// In en, this message translates to:
  /// **'Too many wrong PINs. Sign-in with the PIN is locked for a while.'**
  String get accountPinLocked;

  /// No description provided for @accountPinUnavailable.
  ///
  /// In en, this message translates to:
  /// **'This server does not offer a sign-in PIN yet.'**
  String get accountPinUnavailable;

  /// No description provided for @custodyLabel.
  ///
  /// In en, this message translates to:
  /// **'Custody on a person (عهدة), not on the department budget'**
  String get custodyLabel;

  /// No description provided for @custodyHint.
  ///
  /// In en, this message translates to:
  /// **'Tick this when the money is on somebody who must settle it, even if the paper is administrative or an advance that is not custody. The department budget is then left alone.'**
  String get custodyHint;

  /// No description provided for @paidFrom.
  ///
  /// In en, this message translates to:
  /// **'Paid from'**
  String get paidFrom;

  /// No description provided for @paidFromCustody.
  ///
  /// In en, this message translates to:
  /// **'Custody on {name}: he settles it'**
  String paidFromCustody(Object name);

  /// No description provided for @paidFromBudget.
  ///
  /// In en, this message translates to:
  /// **'The department budget'**
  String get paidFromBudget;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['ar', 'en'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'ar':
      return AppLocalizationsAr();
    case 'en':
      return AppLocalizationsEn();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
