import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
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
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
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

  /// No description provided for @newHere.
  ///
  /// In en, this message translates to:
  /// **'New here? Create an account'**
  String get newHere;

  /// No description provided for @haveAccount.
  ///
  /// In en, this message translates to:
  /// **'Already have an account? Sign in'**
  String get haveAccount;

  /// No description provided for @regTitle.
  ///
  /// In en, this message translates to:
  /// **'Create your Flow account'**
  String get regTitle;

  /// No description provided for @regNote.
  ///
  /// In en, this message translates to:
  /// **'A new account has no permissions. The finance manager gives you access afterwards.'**
  String get regNote;

  /// No description provided for @regSubmit.
  ///
  /// In en, this message translates to:
  /// **'Create account'**
  String get regSubmit;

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
  /// **'Something went wrong. Try again.'**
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

  /// No description provided for @paperTitle.
  ///
  /// In en, this message translates to:
  /// **'Paper original'**
  String get paperTitle;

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

  /// No description provided for @paperNone.
  ///
  /// In en, this message translates to:
  /// **'Not recorded yet.'**
  String get paperNone;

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
  /// **'The finance manager, CFO or GM gives you access. You can see and create only what your account has been granted.'**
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

  /// No description provided for @paperEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get paperEdit;

  /// No description provided for @paperSaved.
  ///
  /// In en, this message translates to:
  /// **'Paper original saved'**
  String get paperSaved;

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
  /// **'Give new accounts the document types and factories they need. Finance manager, CFO and GM.'**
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
  /// **'Create factories and assign people to them. CFO only.'**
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
  /// **'Define each document, who may create it, its fields, attachments and the approval cycle. CFO and GM only.'**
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
  /// **'Steps'**
  String get docadminSteps;

  /// No description provided for @docadminFields.
  ///
  /// In en, this message translates to:
  /// **'Fields'**
  String get docadminFields;

  /// No description provided for @docadminInFlight.
  ///
  /// In en, this message translates to:
  /// **'In flight'**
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
  /// **'This request includes roles or capabilities. Only the CFO or GM can grant those.'**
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
