// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Arabic (`ar`).
class AppLocalizationsAr extends AppLocalizations {
  AppLocalizationsAr([String locale = 'ar']) : super(locale);

  @override
  String get appName => 'Flow';

  @override
  String get showPassword => 'إظهار كلمة المرور';

  @override
  String get hidePassword => 'إخفاء كلمة المرور';

  @override
  String get title => 'تسجيل الدخول إلى Flow';

  @override
  String get tagline => 'كل مستند، من الطلب إلى الاعتماد';

  @override
  String get haveAccount => 'لديك حساب؟ سجّل الدخول';

  @override
  String get fullName => 'الاسم الكامل';

  @override
  String get factory => 'المصنع';

  @override
  String get factoryPick => 'اختر مصنعك';

  @override
  String get department => 'القسم';

  @override
  String get departmentPick => 'اختر قسمك';

  @override
  String get position => 'المنصب';

  @override
  String get confirmPassword => 'تأكيد كلمة المرور';

  @override
  String get weak => 'استخدم 8 أحرف على الأقل.';

  @override
  String get mismatch => 'كلمتا المرور غير متطابقتين.';

  @override
  String get exists => 'يوجد حساب بهذا البريد بالفعل.';

  @override
  String get fieldsRequired => 'املأ كل الحقول.';

  @override
  String get signIn => 'دخول';

  @override
  String get email => 'البريد الإلكتروني';

  @override
  String get password => 'كلمة المرور';

  @override
  String get server => 'عنوان الخادم';

  @override
  String get serverHint => 'https://flow.example.com';

  @override
  String get signOut => 'تسجيل الخروج';

  @override
  String get invalidLogin => 'البريد أو كلمة المرور غير صحيحة.';

  @override
  String get rememberMe => 'تذكرني على هذا الجهاز';

  @override
  String get twoFactorTitle => 'التحقق بخطوتين';

  @override
  String get twoFactorHint =>
      'أدخل الرمز المكوّن من 6 أرقام من تطبيق المصادقة. فقدت هاتفك؟ أدخل رمز استرداد بدلًا من ذلك.';

  @override
  String get twoFactorCode => 'رمز التحقق';

  @override
  String get twoFactorSubmit => 'تحقق وسجّل الدخول';

  @override
  String get twoFactorInvalid =>
      'هذا الرمز غير صحيح أو انتهت صلاحيته. جرّب الرمز الحالي من التطبيق.';

  @override
  String get twoFactorBack => 'عودة إلى تسجيل الدخول';

  @override
  String get ssoSubmit => 'الدخول بتسجيل الدخول الموحد';

  @override
  String get ssoFailed =>
      'لم يكتمل تسجيل الدخول الموحد. حاول مرة أخرى، أو ادخل ببريدك وكلمة المرور.';

  @override
  String get network => 'تعذر الوصول إلى الخادم.';

  @override
  String get rateLimited => 'محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.';

  @override
  String get sessionEnded => 'انتهت جلستك. سجّل الدخول مرة أخرى.';

  @override
  String get serverProblem => 'الخادم يواجه مشكلة. حاول لاحقًا.';

  @override
  String get failed =>
      'رفض الخادم هذا الطلب دون ذكر السبب. لم يُحفظ شيء؛ حاول مرة أخرى.';

  @override
  String get documents => 'المستندات';

  @override
  String get empty => 'لا توجد مستندات بعد.';

  @override
  String get retry => 'حاول مرة أخرى';

  @override
  String get language => 'English';

  @override
  String get amount => 'المبلغ';

  @override
  String get status => 'الحالة';

  @override
  String get creator => 'أنشأه';

  @override
  String get stage => 'المرحلة';

  @override
  String get whereNow => 'مكانه الآن';

  @override
  String get heldBy => 'لدى';

  @override
  String quorumApprovers(String approved, String required) {
    return '$approved من $required موافقين';
  }

  @override
  String quorumNeeded(String required) {
    return 'يحتاج $required موافقين';
  }

  @override
  String get noHolder => 'لا يوجد من يملك الإجراء';

  @override
  String get onBehalf => 'نيابة عن';

  @override
  String get paperHolder => 'لدى';

  @override
  String get paperLocation => 'مكان الحفظ';

  @override
  String get trail => 'مسار التسليم';

  @override
  String get approve => 'اعتماد';

  @override
  String get approveTitle => 'اعتماد هذا المستند؟';

  @override
  String get approveBody => 'سينتقل إلى المرحلة التالية ولا يمكنك التراجع.';

  @override
  String get cancel => 'إلغاء';

  @override
  String get confirm => 'تأكيد';

  @override
  String get approved => 'تم الاعتماد';

  @override
  String get changed => 'تغيّر هذا المستند. تم تحميل أحدث نسخة.';

  @override
  String get statusDraft => 'مسودة';

  @override
  String get statusInReview => 'قيد المراجعة';

  @override
  String get statusAtPurchasing => 'لدى المشتريات';

  @override
  String get statusReturnedToAdmin => 'مُرتجع إلى أدمن الحسابات';

  @override
  String get statusReturned => 'مُرتجع';

  @override
  String get statusApproved => 'معتمد';

  @override
  String get statusPaid => 'مدفوع';

  @override
  String get statusCancelled => 'ملغي';

  @override
  String get kindArrived => 'وصل إلى المرحلة';

  @override
  String get kindReceived => 'استلام الورقة';

  @override
  String get kindApproved => 'اعتماد';

  @override
  String get kindReturned => 'إرجاع';

  @override
  String get kindSubmit => 'تقديم';

  @override
  String get kindRelay => 'إعادة توجيه';

  @override
  String get kindWithdraw => 'سحب';

  @override
  String get kindTransfer => 'تسليم الأصل الورقي';

  @override
  String get stageN => 'المرحلة';

  @override
  String get navDesk => 'المكتب';

  @override
  String get navSupport => 'الدعم';

  @override
  String get navMine => 'مستنداتي';

  @override
  String get navApprovals => 'الموافقات';

  @override
  String get navAll => 'كل المستندات';

  @override
  String get navNotifications => 'الإشعارات';

  @override
  String get menu => 'القائمة';

  @override
  String get notifEmpty => 'لا توجد إشعارات جديدة.';

  @override
  String get notifMarkAll => 'تحديد الكل كمقروء';

  @override
  String evAwaitingAction(String type) {
    return '$type في انتظار إجرائك';
  }

  @override
  String evReturned(String type) {
    return 'تم إرجاع $type الخاص بك';
  }

  @override
  String evApproved(String type) {
    return 'تم اعتماد $type الخاص بك';
  }

  @override
  String evAtPurchasing(String type) {
    return 'وصل $type الخاص بك إلى المشتريات';
  }

  @override
  String evReturnToRelay(String type) {
    return '$type مُرتجع يحتاج تحويلك';
  }

  @override
  String evDmMessage(String sender, String excerpt) {
    return '$sender: $excerpt';
  }

  @override
  String evPurchased(String type) {
    return 'تم شراء $type الخاص بك';
  }

  @override
  String evPaid(String type) {
    return 'تم صرف $type الخاص بك';
  }

  @override
  String evDelegationStarted(String endsAt) {
    return 'فُوِّضت إليك صلاحية الاعتماد حتى $endsAt';
  }

  @override
  String evCancelled(String type) {
    return 'تم إلغاء $type الخاص بك';
  }

  @override
  String evAccessGranted(String types) {
    return 'تم تحديث صلاحيات حسابك. يمكنك إنشاء: $types';
  }

  @override
  String evStepReminder(String type, String hours) {
    return '$type في انتظارك منذ $hours ساعة';
  }

  @override
  String evStepEscalated(String type, String step, String hours) {
    return '$type متوقف عند المرحلة $step منذ $hours ساعة';
  }

  @override
  String evChatMessage(String type) {
    return 'رسالة جديدة على $type';
  }

  @override
  String get roleStandardUser => 'مستخدم';

  @override
  String get roleDeptManager => 'مدير القسم';

  @override
  String get roleFactoryManager => 'مدير المصنع';

  @override
  String get roleAccountsAdmin => 'أدمن الحسابات';

  @override
  String get roleAccountant => 'محاسب';

  @override
  String get roleAccountsSupervisor => 'مشرف الحسابات';

  @override
  String get roleAccountsManager => 'مدير الحسابات';

  @override
  String get roleTreasuryOfficer => 'مسؤول الخزينة';

  @override
  String get roleFinanceManager => 'المدير المالي';

  @override
  String get roleTreasuryManager => 'مدير الخزينة';

  @override
  String get roleCfo => 'المدير المالي التنفيذي';

  @override
  String get roleGm => 'المدير العام';

  @override
  String get roleAuditor => 'مراجع حسابات';

  @override
  String get rolePurchasingManager => 'مدير المشتريات';

  @override
  String get rolePurchasingOfficer => 'مسؤول مشتريات';

  @override
  String get roleSystemAdmin => 'مسؤول النظام';

  @override
  String get typePr => 'طلب شراء';

  @override
  String get typeCdv => 'إذن صرف نقدية';

  @override
  String get typePcv => 'إذن صرف عهدة';

  @override
  String get search => 'بحث بالرقم أو الملخص';

  @override
  String get back => 'رجوع';

  @override
  String get inboxTitle => 'الرسائل';

  @override
  String get inboxEmpty => 'لا توجد محادثات بعد';

  @override
  String get inboxHint =>
      'تبدأ المحادثة عندما يراسلك مدير أو مسؤول، أو عندما تراسل مديرك بخصوص مستند مُرجَع.';

  @override
  String get noMessages => 'لا توجد رسائل بعد';

  @override
  String get composer => 'اكتب رسالة';

  @override
  String get send => 'إرسال';

  @override
  String get newConv => 'محادثة جديدة';

  @override
  String get searchPeople => 'ابحث في الأشخاص';

  @override
  String unreadN(String count) {
    return '$count غير مقروءة';
  }

  @override
  String get noMatches => 'لا نتائج.';

  @override
  String get newTitle => 'مستند جديد';

  @override
  String get chooseType => 'نوع المستند';

  @override
  String get chooseFactory => 'المصنع';

  @override
  String get saveDraft => 'حفظ كمسودة';

  @override
  String get saveAndSubmit => 'حفظ وإرسال';

  @override
  String get optional => 'اختياري';

  @override
  String get currencyLabel => 'العملة';

  @override
  String get newBtn => 'جديد';

  @override
  String needsAttach(String count) {
    return 'هذا النوع يحتاج $count مرفقات. احفظ المسودة وأرفق الملفات من صفحة المستند ثم أرسله.';
  }

  @override
  String get noTypes => 'صلاحياتك لا تسمح بإنشاء مستندات.';

  @override
  String get summaryLabel => 'الملخص';

  @override
  String get optCash => 'نقدًا';

  @override
  String get optCheque => 'شيك';

  @override
  String get optTransfer => 'تحويل بنكي';

  @override
  String get saved => 'تم الحفظ';

  @override
  String homeSubtitle(String awaiting, String mine) {
    return '$awaiting في انتظار إجرائك. لديك $mine مستند مفتوح.';
  }

  @override
  String get homeAwaiting => 'في انتظارك';

  @override
  String get homeInReview => 'مستنداتك قيد المراجعة';

  @override
  String get homeReturned => 'مُرتجعة إليك';

  @override
  String get homeRecent => 'آخر مستنداتك';

  @override
  String get homeRecentEmpty => 'لم تنشئ أي مستند بعد.';

  @override
  String get homeMorning => 'صباح الخير';

  @override
  String get homeAfternoon => 'مساء الخير';

  @override
  String get homeEvening => 'مساء الخير';

  @override
  String get homeQueue => 'طابور الموافقات';

  @override
  String get homeThroughput => 'المقدَّم هذا الشهر';

  @override
  String get homeThisMonth => 'هذا الشهر';

  @override
  String get homeVsLastMonth => 'مقارنة بالشهر الماضي';

  @override
  String get homePendingNow => 'معلَّق الآن';

  @override
  String get homeReturnedRate => 'المرتجع';

  @override
  String get homeApprovedMonth => 'اعتُمد هذا الشهر';

  @override
  String get homeStageMix => 'التوزيع على المراحل';

  @override
  String homeStageMixSub(String total) {
    return '$total مستند في المسار';
  }

  @override
  String homeStage(String n) {
    return 'المرحلة $n';
  }

  @override
  String get homeNoPending => 'لا يوجد شيء معلَّق في المسار.';

  @override
  String homeCleanRate(String pct) {
    return '$pct٪ من المستندات المقدَّمة لم تُرجَع أبدًا.';
  }

  @override
  String get homeViewAll => 'عرض الكل';

  @override
  String get homeChartApproved => 'المعتمدة';

  @override
  String get navHome => 'الرئيسية';

  @override
  String get trackingTitle => 'تتبع الورق';

  @override
  String get trackingSubtitle =>
      'أين يوجد كل مستند الآن، ومن يحمله، وما الذي توقف عن الحركة.';

  @override
  String get trackingStuckTitle => 'المستندات المتوقفة';

  @override
  String get trackingLoadTitle => 'من يحمل كم مستندًا';

  @override
  String get trackingWaitingAtLeast => 'مدة الانتظار لا تقل عن';

  @override
  String get trackingOldest => 'الأقدم';

  @override
  String get trackingNoneStuck => 'لا يوجد مستند متوقف لهذه المدة';

  @override
  String get trackingNoneHeld => 'لا يوجد مستند بانتظار أحد';

  @override
  String trackingDaysOnly(String days) {
    return '$days يوم';
  }

  @override
  String trackingDaysHours(String days, String hours) {
    return '$days يوم و$hours ساعة';
  }

  @override
  String trackingHoursOnly(String hours) {
    return '$hours ساعة';
  }

  @override
  String trackingStepN(String step) {
    return 'المرحلة $step';
  }

  @override
  String get navTracking => 'تتبع الورق';

  @override
  String get accountFullName => 'الاسم الكامل';

  @override
  String get accountJobTitle => 'المسمى الوظيفي';

  @override
  String get accountPhone => 'الهاتف';

  @override
  String get accountEmail => 'البريد الإلكتروني';

  @override
  String get accountSaveProfile => 'حفظ البيانات';

  @override
  String get accountMyAccess => 'صلاحياتك';

  @override
  String get accountNoRoles => 'لا توجد أدوار اعتماد';

  @override
  String get accountNoTypes => 'لا توجد أنواع مستندات';

  @override
  String get accountNoSites => 'لا توجد مصانع';

  @override
  String get accountAccessNote =>
      'المدير المالي أو المدير المالي التنفيذي أو المدير العام أو المشرف العام يمنحك الصلاحيات. تستطيع رؤية وإنشاء ما مُنح لحسابك فقط.';

  @override
  String get accountRoles => 'أدوار الاعتماد';

  @override
  String get accountTypes => 'يمكنك إنشاء';

  @override
  String get accountSites => 'المصانع';

  @override
  String get accountSecurity => 'الأمان';

  @override
  String get accountSecurityHint =>
      'غيّر كلمة المرور أو سجّل الخروج من الأجهزة الأخرى.';

  @override
  String get accountCurrentPassword => 'كلمة المرور الحالية';

  @override
  String get accountNewPassword => 'كلمة المرور الجديدة';

  @override
  String get accountConfirmPassword => 'تأكيد كلمة المرور الجديدة';

  @override
  String get accountPasswordHint => '8 حروف على الأقل.';

  @override
  String get accountPasswordMismatch => 'كلمتا المرور الجديدتان غير متطابقتين.';

  @override
  String get accountChangePassword => 'تغيير كلمة المرور';

  @override
  String get accountPasswordChanged =>
      'تم تغيير كلمة المرور، وتم تسجيل خروج الأجهزة الأخرى.';

  @override
  String get accountSessions => 'الأجهزة المسجّل فيها الدخول';

  @override
  String get accountSessionsHint => 'كل صف مكان مسجّل فيه دخول هذا الحساب.';

  @override
  String get accountThisDevice => 'هذا الجهاز';

  @override
  String get accountStartedAt => 'تم الدخول';

  @override
  String get accountLastActive => 'آخر نشاط';

  @override
  String get accountEndSession => 'تسجيل الخروج';

  @override
  String get accountEndOthers => 'تسجيل الخروج من الأجهزة الأخرى';

  @override
  String get accountNoOtherSessions => 'لا توجد أجهزة أخرى مسجّل فيها الدخول.';

  @override
  String get accountFlowId => 'رقم Flow';

  @override
  String get accountFlowIdHint =>
      'رقمك الفريد. يظهر للمستخدمين الآخرين مع اسمك.';

  @override
  String get accountProfile => 'البيانات الشخصية';

  @override
  String get accountTitle => 'إعدادات الحساب';

  @override
  String get accountSubtitle =>
      'بياناتك وصورتك وتفضيلاتك. نفس الحساب يُستخدم لتسجيل الدخول في تطبيق الموبايل.';

  @override
  String get notifprefsTitle => 'تفضيلات الإشعارات';

  @override
  String get notifprefsSubtitle =>
      'اختر الأحداث التي تصل إلى إشعاراتك. تسري التغييرات على الإشعارات الجديدة فقط.';

  @override
  String get notifprefsOn => 'مفعّل';

  @override
  String get notifprefsOff => 'مكتوم';

  @override
  String get notifprefsEventAwaitingAction => 'بانتظار إجرائي';

  @override
  String get notifprefsEventApproved => 'تم الاعتماد';

  @override
  String get notifprefsEventAtPurchasing => 'وصل إلى المشتريات';

  @override
  String get notifprefsEventReturned => 'أُرجع إليّ';

  @override
  String get notifprefsEventReturnToRelay => 'مرتجع يحتاج تحويلي';

  @override
  String get notifprefsEventPaid => 'تم الصرف';

  @override
  String get notifprefsEventPurchased => 'تم الشراء';

  @override
  String get notifprefsEventCancelled => 'تم الإلغاء';

  @override
  String get notifprefsEventChatMessage => 'رسائل محادثة المستندات';

  @override
  String get notifprefsEventDmMessage => 'الرسائل المباشرة';

  @override
  String get notifprefsEventDelegationStarted => 'تفويض جديد لي';

  @override
  String get notifprefsEventAccessGranted => 'منح الصلاحيات لحسابي';

  @override
  String get notifprefsEventStepReminder => 'تذكير: انتظار طويل';

  @override
  String get notifprefsEventStepEscalated => 'تصعيد: مستند متوقف';

  @override
  String get navAccount => 'إعدادات الحساب';

  @override
  String get navNotifPrefs => 'تفضيلات الإشعارات';

  @override
  String get navSettings => 'الإعدادات';

  @override
  String get archiveTitle => 'الأرشيف';

  @override
  String get archiveSubtitle =>
      'الملفات القديمة محفوظة للرجوع إليها، مع بحث بالنوع والتاريخ.';

  @override
  String get archiveSearchPlaceholder =>
      'العنوان أو المرجع أو الملاحظات أو اسم الملف أو محتواه';

  @override
  String get archiveSearchPlaceholderCross =>
      'العنوان أو المرجع أو محتوى الملفات أو رقم المستند المرتبط أو مورده';

  @override
  String get archiveFiles => 'الملفات';

  @override
  String get archiveDate => 'التاريخ';

  @override
  String get archiveReference => 'رقم المرجع';

  @override
  String get archiveNotes => 'ملاحظات';

  @override
  String get archiveLinkedDocs => 'المستندات المرتبطة';

  @override
  String get archiveNoLinks => 'لا توجد مستندات مرتبطة بعد.';

  @override
  String get archiveEmpty => 'لا يوجد شيء في الأرشيف بعد';

  @override
  String get archiveNoResults => 'لا توجد سجلات مطابقة للفلاتر.';

  @override
  String get navArchive => 'الأرشيف';

  @override
  String get type => 'النوع';

  @override
  String get searchPlain => 'بحث';

  @override
  String get auditTitle => 'سجل التدقيق';

  @override
  String get auditSubtitle =>
      'كل إجراء في النظام، مترابط بالتجزئة ومقاوم للعبث.';

  @override
  String get auditDocFilter => 'تصفية حسب رقم المستند';

  @override
  String get auditEmpty => 'لا توجد سجلات مطابقة لهذه التصفية.';

  @override
  String get auditSystem => 'النظام';

  @override
  String get auditActionApprove => 'اعتمد';

  @override
  String get auditActionCancel => 'ألغى';

  @override
  String get auditActionChangePassword => 'غيّر كلمة المرور';

  @override
  String get auditActionCreate => 'أنشأ';

  @override
  String get auditActionCreateDraft => 'أنشأ مسودة';

  @override
  String get auditActionDelete => 'حذف';

  @override
  String get auditActionEdit => 'عدّل';

  @override
  String get auditActionEndOtherSessions => 'أنهى الجلسات الأخرى';

  @override
  String get auditActionEndSession => 'أنهى الجلسة';

  @override
  String get auditActionHide => 'أخفى';

  @override
  String get auditActionPay => 'سجّل الدفع';

  @override
  String get auditActionPost => 'نشر';

  @override
  String get auditActionPurchase => 'سجّل الشراء';

  @override
  String get auditActionRegister => 'سجّل حسابًا';

  @override
  String get auditActionRelay => 'أحال';

  @override
  String get auditActionReplace => 'استبدل';

  @override
  String get auditActionReturn => 'أرجع';

  @override
  String get auditActionSubmit => 'قدّم';

  @override
  String get auditActionUpdate => 'حدّث';

  @override
  String get auditActionUpdateContent => 'عدّل المحتوى';

  @override
  String get auditActionUpdateProfile => 'حدّث الملف الشخصي';

  @override
  String get auditActionUpload => 'رفع ملفًا';

  @override
  String get auditActionWithdraw => 'سحب';

  @override
  String get auditActionReceive => 'سجّل الاستلام';

  @override
  String get auditActionRemind => 'أرسل تذكيرًا';

  @override
  String get auditActionEscalate => 'صعّد';

  @override
  String get auditActionLink => 'ربط مستندًا';

  @override
  String get auditActionUnlink => 'أزال الربط';

  @override
  String get auditActionAutoArchive => 'أرشف تلقائيًا';

  @override
  String get auditActionPaper => 'سجّل الأصل الورقي';

  @override
  String get auditEntityArchiveItem => 'سجل أرشيف';

  @override
  String get auditEntityAttachment => 'مرفق';

  @override
  String get auditEntityChatMessage => 'رسالة محادثة';

  @override
  String get auditEntityDelegation => 'تفويض';

  @override
  String get auditEntityDocument => 'مستند';

  @override
  String get auditEntityDocumentType => 'نوع مستند';

  @override
  String get auditEntitySavedFilter => 'تصفية محفوظة';

  @override
  String get auditEntitySession => 'جلسة';

  @override
  String get auditEntitySite => 'مصنع';

  @override
  String get auditEntityUser => 'حساب';

  @override
  String get auditEntityUserAccess => 'صلاحيات الحساب';

  @override
  String get auditEntityUserCapabilities => 'الصلاحيات';

  @override
  String get auditEntityUserRoles => 'الأدوار';

  @override
  String get auditEntityUserSites => 'المصانع';

  @override
  String get navAudit => 'سجل التدقيق';

  @override
  String get auditMore => 'عرض المزيد';

  @override
  String get delegationTitle => 'التفويضات';

  @override
  String get delegationSubtitle =>
      'تغطية للمدير الغائب: يعتمد المفوَّض نيابة عن المدير لفترة محددة.';

  @override
  String get delegationNew => 'تفويض جديد';

  @override
  String get delegationCreate => 'إنشاء التفويض';

  @override
  String get delegationDelegate => 'المفوَّض';

  @override
  String get delegationChooseDelegate => 'اختر شخصًا';

  @override
  String get delegationStartsAt => 'يبدأ في';

  @override
  String get delegationEndsAt => 'ينتهي في';

  @override
  String get delegationInactive => 'منتهٍ';

  @override
  String get navDelegations => 'التفويضات';

  @override
  String get active => 'نشط';

  @override
  String get delete => 'حذف';

  @override
  String get paperRecord => 'تسجيل';

  @override
  String get allFactories => 'كل المصانع';

  @override
  String get delegationDelegator => 'المفوِّض';

  @override
  String delegationMyself(String name) {
    return 'أنا ($name)';
  }

  @override
  String get archiveAdd => 'إضافة سجل';

  @override
  String get archiveAddTitle => 'إضافة سجل للأرشيف';

  @override
  String get archiveFieldTitle => 'العنوان';

  @override
  String get archiveDocDate => 'تاريخ المستند';

  @override
  String get archiveUploadMore => 'إضافة ملفات';

  @override
  String get archiveFileAdded => 'تمت إضافة الملف';

  @override
  String get archiveLinkPlaceholder => 'رقم المستند المراد ربطه';

  @override
  String get archiveLink => 'ربط';

  @override
  String get archiveUnlink => 'إزالة الربط';

  @override
  String get archiveLinked => 'تم ربط المستند';

  @override
  String get archiveLinkNotFound =>
      'لا يوجد مستند بهذا الرقم، أو لا تملك صلاحية رؤيته.';

  @override
  String get archiveLinkExists => 'مرتبط بالفعل.';

  @override
  String get archiveRuleButton => 'قاعدة الأرشيف';

  @override
  String get archiveRuleTitle => 'الأرشفة التلقائية';

  @override
  String get archiveRuleLabel => 'عدد الأيام بعد إغلاق المستند';

  @override
  String get archiveRuleHint =>
      'تُنقل المستندات المعتمدة والمدفوعة إلى الأرشيف تلقائيا بعد هذا العدد من الأيام. القيمة 0 تعني عند الفحص التلقائي التالي.';

  @override
  String get archiveRuleSaved => 'تم حفظ قاعدة الأرشيف';

  @override
  String get archiveDeleteConfirm =>
      'حذف سجل الأرشيف؟ لن تكون ملفاته متاحة بعد ذلك.';

  @override
  String get archiveDeleted => 'تم حذف السجل';

  @override
  String get accountPhoto => 'الصورة الشخصية';

  @override
  String get accountUpload => 'رفع صورة';

  @override
  String get accountRemovePhoto => 'حذف الصورة';

  @override
  String get accountPhotoHint =>
      'PNG أو JPEG أو WebP حتى 2 ميجابايت. تظهر للآخرين بجانب اسمك.';

  @override
  String get accountPhotoSaved => 'تم تحديث الصورة';

  @override
  String get accountPhotoRemoved => 'تم حذف الصورة';

  @override
  String get accountPhotoTooBig =>
      'يجب أن تكون الصورة PNG أو JPEG أو WebP حتى 2 ميجابايت.';

  @override
  String get download => 'تنزيل';

  @override
  String get accessTitle => 'صلاحيات الحسابات';

  @override
  String get accessSubtitle =>
      'امنح الحسابات الجديدة أنواع المستندات والمصانع التي تحتاجها. المدير المالي والمدير المالي التنفيذي والمدير العام والمشرف العام.';

  @override
  String get accessCanCreate => 'يمكنه إنشاء';

  @override
  String accessEditFor(String name) {
    return 'صلاحيات $name';
  }

  @override
  String get accessTypes => 'أنواع المستندات التي يمكن لهذا الحساب إنشاءها';

  @override
  String get accessSites => 'المصانع';

  @override
  String get accessSaved => 'تم حفظ الصلاحيات';

  @override
  String get accessNoUsers => 'لا توجد حسابات بعد.';

  @override
  String get accessDepartmentHint =>
      'مطلوب حتى يصل المستند إلى أول موافقة (مدير القسم).';

  @override
  String get accessPending => 'بلا صلاحيات';

  @override
  String get accessActive => 'نشط';

  @override
  String get accessNone => 'لا شيء';

  @override
  String get settingsFactoriesTitle => 'المصانع';

  @override
  String get settingsFactoriesSubtitle =>
      'أنشئ المصانع واربط الأشخاص بها. للمدير المالي التنفيذي والمشرف العام.';

  @override
  String get settingsNewFactory => 'مصنع جديد';

  @override
  String get settingsNameEn => 'الاسم (إنجليزي)';

  @override
  String get settingsNameAr => 'الاسم (عربي)';

  @override
  String get settingsCodeHint =>
      'حروف وأرقام حتى 8. يُستخدم في أرقام المستندات.';

  @override
  String get settingsUsersPageTitle => 'المستخدمون';

  @override
  String get settingsUsersPageSubtitle =>
      'أنشئ المستخدمين وعيّن الأدوار والمصانع.';

  @override
  String get settingsNewUser => 'مستخدم جديد';

  @override
  String get settingsCreateUser => 'إنشاء المستخدم';

  @override
  String get settingsEditRoles => 'تعديل الأدوار';

  @override
  String settingsEditRolesFor(String name) {
    return 'أدوار $name';
  }

  @override
  String get settingsPassword => 'كلمة المرور';

  @override
  String get settingsPasswordHint => '٨ أحرف على الأقل';

  @override
  String get settingsRoles => 'الأدوار';

  @override
  String get settingsSites => 'المصانع';

  @override
  String get settingsDepartment => 'القسم';

  @override
  String get settingsSaved => 'تم الحفظ';

  @override
  String get docadminTitle => 'أنواع المستندات ودورات الاعتماد';

  @override
  String get docadminSubtitle =>
      'حدد كل مستند ومن يستطيع إنشاءه وحقوله ومرفقاته ودورة اعتماده. للمدير المالي التنفيذي والمدير العام والمشرف العام.';

  @override
  String get docadminEnabled => 'مفعّل';

  @override
  String get docadminDisabled => 'معطّل';

  @override
  String get docadminSteps => 'دورة الاعتماد';

  @override
  String get docadminFields => 'حقول النموذج';

  @override
  String get docadminInFlight => 'قيد المراجعة';

  @override
  String get navAccess => 'صلاحيات الحسابات';

  @override
  String get navUsers => 'المستخدمون';

  @override
  String get navFactories => 'المصانع';

  @override
  String get navDocTypes => 'أنواع المستندات';

  @override
  String get inactive => 'غير نشط';

  @override
  String get address => 'العنوان';

  @override
  String get docadminNew => 'نوع مستند جديد';

  @override
  String get docadminCode => 'الرمز';

  @override
  String get docadminCodeHint =>
      'من 2 إلى 6 أحرف كبيرة. يُستخدم في ترقيم المستندات ولا يمكن تغييره لاحقًا.';

  @override
  String get docadminNameEn => 'الاسم (إنجليزي)';

  @override
  String get docadminNameAr => 'الاسم (عربي)';

  @override
  String get docadminCreators => 'الأدوار التي يمكنها إنشاؤه';

  @override
  String get docadminCreatorsHint =>
      'يمكن أيضًا منح هذا النوع لحسابات بعينها من شاشة الصلاحيات.';

  @override
  String get docadminStandardCreatorHint =>
      'الدور القياسي وحده لا يمنح الإنشاء أبداً: امنح هذا النوع لكل حساب من شاشة الصلاحيات، أو سمِّ دوراً وظيفياً أعلاه.';

  @override
  String get docadminAmountRequired => 'المبلغ مطلوب';

  @override
  String get docadminMinAttachments => 'المرفقات المطلوبة';

  @override
  String get docadminMinAttachmentsHint =>
      'لا يمكن إرسال المستند بأقل من هذا العدد من الملفات.';

  @override
  String get docadminTerminal => 'عند انتهاء الدورة';

  @override
  String get docadminTerminalApproved => 'يُعتمد المستند';

  @override
  String get docadminTerminalPurchasing => 'يذهب إلى المشتريات';

  @override
  String docadminStage(String n) {
    return 'المرحلة $n';
  }

  @override
  String get docadminRole => 'الدور في هذه المرحلة';

  @override
  String get docadminAction => 'الإجراء';

  @override
  String get docadminApprove => 'اعتماد';

  @override
  String get docadminReceiveApprove => 'استلام ثم اعتماد';

  @override
  String get docadminAddStage => 'إضافة مرحلة';

  @override
  String get docadminAddField => 'إضافة حقل';

  @override
  String get docadminFieldKey => 'المفتاح';

  @override
  String get docadminLabelEn => 'العنوان (إنجليزي)';

  @override
  String get docadminLabelAr => 'العنوان (عربي)';

  @override
  String get docadminFieldType => 'النوع';

  @override
  String get docadminRequired => 'مطلوب';

  @override
  String get docadminOptions => 'الخيارات مفصولة بفاصلة';

  @override
  String get docadminTypeText => 'نص قصير';

  @override
  String get docadminTypeLongtext => 'نص طويل';

  @override
  String get docadminTypeNumber => 'رقم';

  @override
  String get docadminTypeDate => 'تاريخ';

  @override
  String get docadminTypeSelect => 'اختيار';

  @override
  String get docadminUp => 'أعلى';

  @override
  String get docadminDown => 'أسفل';

  @override
  String get docadminRemove => 'حذف';

  @override
  String get docadminSave => 'حفظ التغييرات';

  @override
  String get docadminCreate => 'إنشاء نوع المستند';

  @override
  String get docadminBack => 'العودة إلى أنواع المستندات';

  @override
  String get docadminSaved => 'تم حفظ نوع المستند';

  @override
  String get docadminCreated => 'تم إنشاء نوع المستند';

  @override
  String docadminNewCycleNote(String count) {
    return 'تغيير دورة الاعتماد يسري على المستندات الجديدة. $count مستندات قيد المراجعة تبقى على دورتها الحالية.';
  }

  @override
  String get docadminNoFields =>
      'لا توجد حقول إضافية. كل مستند يحتوي دائمًا على ملخص ومبلغ.';

  @override
  String docadminAt(String count) {
    return '$count على الأقل';
  }

  @override
  String docadminAttachmentsNeeded(String count) {
    return 'أرفق $count ملف على الأقل قبل الإرسال.';
  }

  @override
  String docadminNeedsAttachments(String count) {
    return 'هذا النوع يحتاج $count مرفقات. احفظ المسودة وأرفق الملفات من صفحة المستند ثم أرسله.';
  }

  @override
  String get docadminEdit => 'تعديل';

  @override
  String docadminStepsCountZero(String count) {
    return '$count مراحل';
  }

  @override
  String docadminStepsCountOne(String count) {
    return 'مرحلة واحدة';
  }

  @override
  String docadminStepsCountTwo(String count) {
    return 'مرحلتان';
  }

  @override
  String docadminStepsCountFew(String count) {
    return '$count مراحل';
  }

  @override
  String docadminStepsCountMany(String count) {
    return '$count مرحلة';
  }

  @override
  String docadminStepsCountOther(String count) {
    return '$count مرحلة';
  }

  @override
  String get capabilitiesButton => 'الصلاحيات';

  @override
  String capabilitiesTitle(String name) {
    return 'صلاحيات $name';
  }

  @override
  String get capabilitiesNote =>
      'غيّر ما تسمح به أدوار المنصب لهذا الشخص. الافتراضي يتبع الأدوار. معروضة فقط الصلاحيات التي يطبّقها الخادم.';

  @override
  String get capabilitiesScope => 'تطبيق على';

  @override
  String capabilitiesDefault(String state) {
    return 'الافتراضي ($state)';
  }

  @override
  String get capabilitiesHas => 'مسموح';

  @override
  String get capabilitiesHasNot => 'غير مسموح';

  @override
  String get capabilitiesAllow => 'السماح دائمًا';

  @override
  String get capabilitiesDeny => 'المنع دائمًا';

  @override
  String get capabilitiesAreaDocuments => 'العمل على المستندات';

  @override
  String get capabilitiesAreaFiles => 'الملفات';

  @override
  String get capabilitiesAreaVisibility => 'الرؤية';

  @override
  String get capabilitiesAreaReports => 'التقارير';

  @override
  String get capabilitiesAreaCommunication => 'التواصل';

  @override
  String get capabilitiesAreaAdmin => 'الإدارة';

  @override
  String get capabilitiesAreaArchive => 'الأرشيف';

  @override
  String get capabilitiesAreaTracking => 'تتبع الورق';

  @override
  String get capabilitiesAreaApprovals => 'الاعتمادات';

  @override
  String get capabilitiesAreaUsers => 'الحسابات';

  @override
  String get capabilitiesAreaSecurity => 'الأمان';

  @override
  String get capabilitiesAreaDelegations => 'التفويضات';

  @override
  String get capabilitiesNameDocumentsPay => 'تسجيل الدفع';

  @override
  String get capabilitiesNameDocumentsPurchase => 'إغلاق طلبات الشراء';

  @override
  String get capabilitiesNameDocumentsCancel => 'إلغاء مستند قيد المراجعة';

  @override
  String get capabilitiesNameDocumentsExportPdf => 'تنزيل ملف PDF للمستند';

  @override
  String get capabilitiesNameFilesUpload => 'إرفاق الملفات';

  @override
  String get capabilitiesNameFilesDownload => 'فتح وتنزيل الملفات';

  @override
  String get capabilitiesNameReportsDashboards => 'فتح لوحات المتابعة';

  @override
  String get capabilitiesNameReportsExport => 'تصدير البيانات (CSV)';

  @override
  String get capabilitiesNameVisibilityOtherFactories => 'رؤية المصانع الأخرى';

  @override
  String get capabilitiesNameCommunicationModerate => 'إخفاء رسائل المحادثة';

  @override
  String get capabilitiesNameCommunicationChat =>
      'الكتابة في محادثات المستندات';

  @override
  String get capabilitiesNameCommunicationDm => 'إرسال رسائل مباشرة';

  @override
  String get capabilitiesNameCommunicationDmAnyone =>
      'مراسلة أي شخص ضمن النطاق وليس المديرين فقط';

  @override
  String get capabilitiesNameCommunicationDmCrossSite =>
      'مراسلة أشخاص في مصانع أخرى';

  @override
  String get capabilitiesNameAdminAccess => 'منح أنواع المستندات والمصانع';

  @override
  String get capabilitiesNameAdminUserRoles => 'إدارة الحسابات والأدوار';

  @override
  String get capabilitiesNameAdminFactories => 'إدارة المصانع';

  @override
  String get capabilitiesNameAdminDocumentTypes => 'إدارة أنواع المستندات';

  @override
  String get capabilitiesNameAdminDelegations => 'إعداد التفويض للآخرين';

  @override
  String get capabilitiesNameAdminAudit => 'قراءة سجل التدقيق';

  @override
  String get capabilitiesNameArchiveView => 'فتح الأرشيف';

  @override
  String get capabilitiesNameArchiveUpload => 'الرفع إلى الأرشيف';

  @override
  String get capabilitiesNameArchiveDelete => 'حذف سجلات الأرشيف';

  @override
  String get capabilitiesNameArchiveManage =>
      'ضبط قاعدة الأرشيف وأرشفة المستندات الآن';

  @override
  String get capabilitiesNameTrackingView => 'رؤية مكان المستندات ومن يحملها';

  @override
  String get capabilitiesNameArchiveCrossSearch =>
      'البحث في الأرشيف برقم المستند المرتبط أو مورده';

  @override
  String get capabilitiesNameTrackingPaper =>
      'تسجيل من يحمل الأصل الورقي ومكانه';

  @override
  String get archiveBulk => 'إنشاء سجل لكل ملف';

  @override
  String get archiveBulkHint => 'كل ملف يصبح سجلًا مستقلًا بعنوان اسم الملف.';

  @override
  String archiveImportDone(String count) {
    return 'تم استيراد $count سجل';
  }

  @override
  String archiveImportSummary(
    String created,
    String duplicates,
    String failed,
  ) {
    return 'تم استيراد $created، وتخطي $duplicates مكرر، وفشل $failed';
  }

  @override
  String get archiveImportDuplicate => 'مؤرشف بالفعل';

  @override
  String get save => 'حفظ';

  @override
  String get reqTitle => 'طلبات الصلاحيات';

  @override
  String get reqSubtitle =>
      'أشخاص يطلبون أدوارًا أو مصانع أو أنواع مستندات أو صلاحيات.';

  @override
  String get reqRequest => 'اطلب صلاحيات';

  @override
  String get reqRequestTitle => 'طلب صلاحيات';

  @override
  String get reqReason => 'لماذا تحتاجها؟';

  @override
  String get reqReasonHint => 'ملاحظة قصيرة لمن سيرد على الطلب.';

  @override
  String get reqRoles => 'أدوار الاعتماد';

  @override
  String get reqTypes => 'أنواع المستندات';

  @override
  String get reqSites => 'المصانع';

  @override
  String get reqCaps => 'الصلاحيات';

  @override
  String get reqSend => 'إرسال الطلب';

  @override
  String get reqSent => 'تم إرسال الطلب';

  @override
  String get reqPending => 'في انتظار الرد';

  @override
  String get reqCancel => 'سحب الطلب';

  @override
  String get reqCancelled => 'تم سحب الطلب';

  @override
  String get reqApprove => 'اعتماد كما طُلب';

  @override
  String get reqEdit => 'تعديل ثم اعتماد';

  @override
  String get reqReject => 'رفض';

  @override
  String get reqRejectTitle => 'رفض الطلب';

  @override
  String get reqNote => 'ملاحظة لمقدم الطلب (اختياري)';

  @override
  String get reqApproved => 'تمت الموافقة';

  @override
  String get reqRejected => 'مرفوض';

  @override
  String get reqWithdrawn => 'مسحوب';

  @override
  String get reqEmpty => 'لا توجد طلبات بعد.';

  @override
  String get reqHistory => 'طلبات سابقة';

  @override
  String get reqAskedFor => 'المطلوب';

  @override
  String get reqCurrent => 'الحالي';

  @override
  String get reqNeedsTop =>
      'هذا الطلب يتضمن أدوارًا أو صلاحيات. المدير المالي التنفيذي أو المدير العام أو المشرف العام فقط يمكنه منحها.';

  @override
  String reqDecidedBy(String name) {
    return 'أجاب $name';
  }

  @override
  String get reqNothingChosen =>
      'اختر دورًا أو مصنعًا أو نوع مستند أو صلاحية واحدة على الأقل';

  @override
  String get reqYourPending => 'طلبك في انتظار الرد';

  @override
  String get navAccessRequests => 'طلبات الصلاحيات';

  @override
  String evAccessRequestSubmitted(String sender) {
    return '$sender يطلب صلاحية وصول';
  }

  @override
  String evAccessRequestApproved(String note) {
    return 'تمت الموافقة على طلب الصلاحيات الخاص بك. $note';
  }

  @override
  String evAccessRequestRejected(String note) {
    return 'تم رفض طلب الصلاحيات الخاص بك. $note';
  }

  @override
  String get capabilitiesNameDocumentsCreate => 'إنشاء مستندات';

  @override
  String get capabilitiesNameDocumentsApprove => 'التعامل مع خطوات الاعتماد';

  @override
  String get capabilitiesNameVisibilityPipeline => 'رؤية خط الانتظار';

  @override
  String get capabilitiesNameDepartmentsViewOwn => 'رؤية مستندات قسمي';

  @override
  String get capabilitiesNameDepartmentsViewSpecific => 'رؤية أقسام أخرى محددة';

  @override
  String get capabilitiesNameDepartmentsViewAll => 'رؤية كل الأقسام في مصانعي';

  @override
  String get capabilitiesNameReportsViewSummary => 'فتح تقرير الملخص';

  @override
  String get capabilitiesNameReportsDownloadSummary => 'تنزيل تقرير الملخص';

  @override
  String get capabilitiesNameDocumentsViewCreator => 'رؤية من أنشأ المستند';

  @override
  String get capabilitiesNameDocumentsViewHandlers =>
      'رؤية من تعامل مع كل خطوة';

  @override
  String get capabilitiesNameDocumentsEditAfterSubmit =>
      'تعديل المستند أثناء المراجعة';

  @override
  String get capabilitiesNameDocumentsDeleteDraft => 'حذف مسوداتي';

  @override
  String get capabilitiesNameDocumentsCreateOnBehalf =>
      'إنشاء مستند نيابة عن شخص';

  @override
  String get capabilitiesNameDocumentsForward => 'مشاركة مستند مع زميل';

  @override
  String get capabilitiesNameFilesDownloadBulk =>
      'تنزيل كل ملفات المستند دفعة واحدة';

  @override
  String get capabilitiesNameApprovalsReassign => 'تحويل خطوة إلى زميل';

  @override
  String get capabilitiesNameApprovalsBulkApprove => 'اعتماد عدة مستندات معًا';

  @override
  String get capabilitiesNameArchiveDownload => 'تنزيل ملفات الأرشيف';

  @override
  String get capabilitiesNameTrackingTransfer => 'تسليم الأصل الورقي';

  @override
  String get capabilitiesNameTrackingCrossSite => 'تتبع الورق في مصانع أخرى';

  @override
  String get capabilitiesNameTrackingReminders =>
      'إرسال تذكيرات لحاملي المستند';

  @override
  String get capabilitiesNameUsersViewDirectory => 'رؤية دليل الموظفين';

  @override
  String get capabilitiesNameSitesViewDirectory => 'رؤية قائمة المصانع';

  @override
  String get capabilitiesNameUsersSuspend => 'إيقاف الحسابات أو إعادة تفعيلها';

  @override
  String get capabilitiesNameUsersResetPassword => 'إعادة تعيين كلمة مرور شخص';

  @override
  String get capabilitiesNameSecuritySessions => 'إنهاء جلسات شخص';

  @override
  String get capabilitiesNameSecurityResetTwoFactor =>
      'إعادة تعيين التحقق بخطوتين لشخص';

  @override
  String get capabilitiesNameSecurityOwnAudit => 'قراءة سجل نشاطي';

  @override
  String get capabilitiesNameSecurityBreakGlass =>
      'وصول طارئ لمستند واحد (السبب إلزامي ويُسجَّل)';

  @override
  String get capabilitiesNameCommunicationAnnounce => 'إرسال إعلانات';

  @override
  String get capabilitiesNameDelegationsSelfRequest => 'طلب تفويض';

  @override
  String get gChoose => 'اختر شخصًا';

  @override
  String get gPerson => 'الشخص';

  @override
  String get gSend => 'إرسال';

  @override
  String get gNote => 'الرسالة';

  @override
  String get gDone => 'تم';

  @override
  String get gForward => 'مشاركة';

  @override
  String get gForwardTitle => 'مشاركة هذا المستند';

  @override
  String get gForwardBody =>
      'يستطيع الشخص فتح المستند وقراءته ويصله إشعار. لا يتغير شيء آخر.';

  @override
  String get gForwarded => 'تمت المشاركة';

  @override
  String get gReassign => 'تحويل إلى زميل';

  @override
  String get gReassignTitle => 'تحويل هذه الخطوة إلى زميل';

  @override
  String get gReassignBody =>
      'اختر شخصًا يستطيع العمل على هذه الخطوة. يصله إشعار ويُسجَّل التحويل.';

  @override
  String get gReassigned => 'تم التحويل';

  @override
  String get gDeleteDraft => 'حذف المسودة';

  @override
  String get gDeleteTitle => 'حذف هذه المسودة؟';

  @override
  String get gDeleteBody => 'تُحذف المسودة نهائيًا.';

  @override
  String get gDeleted => 'تم حذف المسودة';

  @override
  String get gOnBehalf => 'إنشاء نيابة عن (اختياري)';

  @override
  String get gGlassTitle => 'وصول طارئ';

  @override
  String get gGlassBody =>
      'افتح هذا المستند خارج نطاقك المعتاد. السبب إلزامي ويُسجَّل، ويصل إشعار فوري للرئيس المالي والمدير العام.';

  @override
  String get gReason => 'السبب';

  @override
  String get gReasonHint => '10 أحرف على الأقل';

  @override
  String get gGlassOpen => 'فتح بوصول طارئ';

  @override
  String get gGlassOpened => 'سُجّل الوصول الطارئ';

  @override
  String get gTransfer => 'تسليم الورق';

  @override
  String get gTransferTitle => 'تسليم الأصل الورقي';

  @override
  String get gTransferBody => 'يصبح الشخص حامل الأصل المسجّل ويصله إشعار.';

  @override
  String get gTransferred => 'تم تسليم الورق';

  @override
  String get gRemind => 'تذكير الحاملين';

  @override
  String gReminded(String count) {
    return 'أُرسل التذكير إلى $count أشخاص';
  }

  @override
  String get gAnnounce => 'إعلان';

  @override
  String get gAnnounceTitle => 'إرسال إعلان';

  @override
  String get gAudience => 'الجمهور';

  @override
  String get gAllCompany => 'الشركة كلها';

  @override
  String get gAnnounceSubject => 'الموضوع';

  @override
  String gAnnounced(String count) {
    return 'أُرسل إلى $count أشخاص';
  }

  @override
  String get gRequestDelegation => 'طلب تفويض';

  @override
  String get gRequestDelegationBody =>
      'يصل إشعار لمن يستطيع إعداد التفويض. لا يُنشأ شيء حتى ينفذه أحدهم.';

  @override
  String get gRequested => 'أُرسل الطلب';

  @override
  String get gSuspend => 'إيقاف';

  @override
  String get gReactivate => 'إعادة تفعيل';

  @override
  String get gResetPassword => 'إعادة تعيين كلمة المرور';

  @override
  String get gEndSessions => 'إنهاء الجلسات';

  @override
  String get gSuspended => 'موقوف';

  @override
  String get gActive => 'نشط';

  @override
  String gConfirmSuspend(String name) {
    return 'إيقاف $name؟';
  }

  @override
  String gConfirmReactivate(String name) {
    return 'إعادة تفعيل $name؟';
  }

  @override
  String gConfirmReset(String name) {
    return 'إعادة تعيين كلمة مرور $name؟';
  }

  @override
  String gConfirmSessions(String name) {
    return 'إنهاء كل جلسات $name؟';
  }

  @override
  String get gConfirmBodySuspend =>
      'لن يستطيع الدخول حتى تعيد تفعيل الحساب. تنتهي جلساته الآن.';

  @override
  String get gConfirmBodyReactivate => 'يستطيع الدخول مرة أخرى.';

  @override
  String get gConfirmBodyReset =>
      'تظهر كلمة مرور مؤقتة مرة واحدة. تنتهي جلساته الآن.';

  @override
  String get gConfirmBodySessions =>
      'يُسجَّل خروجه من كل مكان ويجب أن يدخل من جديد.';

  @override
  String get gDownloadAll => 'تنزيل الكل (zip)';

  @override
  String get gActivityTitle => 'نشاطي';

  @override
  String get gActivitySubtitle => 'ما فعلته في النظام. أفعالك أنت فقط.';

  @override
  String get gTempPasswordTitle => 'كلمة مرور مؤقتة';

  @override
  String get gTempPasswordNote => 'أعطها للشخص الآن. تظهر مرة واحدة فقط.';

  @override
  String get gNavActivity => 'نشاطي';

  @override
  String get gBulkApprove => 'اعتماد المحدد';

  @override
  String get gCapDept => 'القسم';

  @override
  String get gCapDuration => 'المدة';

  @override
  String get gDurNone => 'بلا تاريخ انتهاء';

  @override
  String get gDurDay => 'يوم';

  @override
  String get gDurWeek => 'أسبوع';

  @override
  String get gDurMonth => '30 يومًا';

  @override
  String get gAllDepts => 'كل الأقسام';

  @override
  String get gNavUsersAdmin => 'الحسابات';

  @override
  String get gDeptPick => 'القسم (اختياري)';

  @override
  String evDraftCreatedForYou(String type) {
    return 'أُنشئت لك مسودة $type';
  }

  @override
  String evDocumentForwarded(String type) {
    return 'شُورك معك مستند $type';
  }

  @override
  String evDocumentReassigned(String type) {
    return 'حُوّلت إليك خطوة في $type';
  }

  @override
  String evBreakGlass(String reason) {
    return 'وصول طارئ إلى مستند: $reason';
  }

  @override
  String evAnnouncement(String title) {
    return '$title';
  }

  @override
  String evDelegationRequested(String from, String note) {
    return '$from طلب تفويضًا: $note';
  }

  @override
  String get evPaperTransferred => 'أصبحت تحمل أصلًا ورقيًا';

  @override
  String get capabilitiesExpiry => 'مدة المنح';

  @override
  String get capabilitiesDepartments => 'الأقسام التي يمكن لهذا الشخص رؤيتها';

  @override
  String get capabilitiesReadOnly => 'وضع القراءة فقط';

  @override
  String get capabilitiesReadOnlyHint =>
      'يوقف كل إجراءات الكتابة لهذا الحساب. تبقى القراءة كما هي.';

  @override
  String get capabilitiesReadOnlyOn => 'تحويل إلى قراءة فقط';

  @override
  String get capabilitiesReadOnlyOff => 'السماح بالكتابة مرة أخرى';

  @override
  String get accessEdit => 'تحديد الصلاحيات';

  @override
  String get accessId => 'الرقم';

  @override
  String get accessJoined => 'تاريخ التسجيل';

  @override
  String get accessRoles =>
      'أدوار الاعتماد (للمدير المالي التنفيذي والمدير العام والمشرف العام)';

  @override
  String get accessRolesLocked =>
      'هذا الحساب يحمل أدوار اعتماد. المشرف العام وحده يستطيع تغييره.';

  @override
  String get accessStatus => 'الحالة';

  @override
  String get accessUser => 'المستخدم';

  @override
  String get accountLanguage => 'اللغة';

  @override
  String get accountMobile => 'تطبيق الموبايل';

  @override
  String get accountMobileText =>
      'سجّل الدخول إلى تطبيق Flow على الموبايل بنفس البريد وكلمة المرور. رقمك واسمك وصورتك وصلاحياتك هي نفسها هناك.';

  @override
  String get accountNotifications => 'إعدادات الإشعارات';

  @override
  String get accountNotificationsHint => 'اختر الأحداث التي تصلك عنها إشعارات.';

  @override
  String get accountOpenSettings => 'فتح إعدادات الحساب';

  @override
  String get accountOtherDevice => 'جهاز آخر';

  @override
  String accountPendingText(Object id) {
    return 'رقمك في Flow هو $id. أرسله للمدير المالي التنفيذي ليمنحك صلاحية أنواع المستندات والمصنع المطلوبين.';
  }

  @override
  String get accountPendingTitle => 'حسابك بلا صلاحيات حتى الآن';

  @override
  String get accountPreferences => 'التفضيلات';

  @override
  String get accountSignatureBody =>
      'ارسمه أو ارفع صورته مرة واحدة. كل اعتماد تصدره يحمله مع اسمك ومعرّفك في Flow، وهو خاص بهذا الحساب وحده.';

  @override
  String get accountSignatureNone => 'لا يوجد توقيع على حسابك بعد.';

  @override
  String get accountSignatureOnFile => 'هذا هو التوقيع الذي تحمله اعتماداتك.';

  @override
  String get accountSignatureRemove => 'إزالة توقيعي';

  @override
  String get accountSignatureRemoved => 'تمت إزالة التوقيع';

  @override
  String get accountSignatureSave => 'حفظ توقيعي';

  @override
  String get accountSignatureSaved => 'تم حفظ التوقيع';

  @override
  String get accountSignatureTitle => 'توقيعي';

  @override
  String get accountSignatureActivate => 'استخدامه في الاعتمادات';

  @override
  String get accountSignatureActivateOnAdd => 'اجعله توقيعي النشط';

  @override
  String get accountSignatureLabel => 'الاسم (اختياري)';

  @override
  String get accountSignatureLabelPlaceholder => 'مثال: رسمي، سريع';

  @override
  String get accountSignatureNotActive => 'غير نشط';

  @override
  String get accountSignatureRename => 'إعادة تسمية';

  @override
  String get accountSignatureReplace => 'استبدال الصورة';

  @override
  String accountSignatureReplaceTitle(Object label) {
    return 'استبدال $label';
  }

  @override
  String get actionsApprove => 'اعتماد';

  @override
  String get actionsApproveBody =>
      'سينتقل إلى المرحلة التالية ولا يمكنك التراجع.';

  @override
  String get actionsApproveNeedsSignature =>
      'المرحلة دي محتاجة توقيعك قبل الاعتماد.';

  @override
  String get actionsApproveTitle => 'اعتماد هذا المستند؟';

  @override
  String get actionsNotifyActionStale =>
      'لم تعد هذه الورقة بانتظار قرارك، فلم تتم الموافقة عليها ولم تُرجع.';

  @override
  String get actionsCancel => 'إلغاء المستند';

  @override
  String get actionsCancelBody =>
      'سيتوقف عن الحركة في المسار ويُغلق كملغي. سيتم إخطار المنشئ بالسبب.';

  @override
  String get actionsCancelReason => 'السبب الذي سيظهر للمنشئ';

  @override
  String get actionsCancelTitle => 'إلغاء هذا المستند؟';

  @override
  String get actionsDone => 'تم';

  @override
  String get actionsDuplicate => 'نسخ كمستند جديد';

  @override
  String get actionsEdit => 'تعديل';

  @override
  String get actionsExportPdf => 'تصدير PDF';

  @override
  String get actionsPay => 'تسجيل الصرف';

  @override
  String get actionsPayBody =>
      'سجّل مرجع الصرف من الخزينة. لا يمكن التراجع عن هذا الإجراء.';

  @override
  String get actionsPayNote => 'ملاحظة';

  @override
  String get actionsPayReference => 'مرجع الصرف';

  @override
  String get actionsPayTitle => 'تسجيل الصرف';

  @override
  String get actionsPurchase => 'تأكيد الشراء';

  @override
  String get actionsPurchaseBody =>
      'تم شراء المستند وإغلاقه. يمكنك إضافة ملاحظة (المورد، المرجع).';

  @override
  String get actionsPurchaseNote => 'ملاحظة الشراء';

  @override
  String get actionsPurchaseTitle => 'تأكيد الشراء';

  @override
  String get actionsReceive => 'تأكيد الاستلام';

  @override
  String get actionsRelay => 'تحويل إلى المنشئ';

  @override
  String get actionsRelayNote => 'ملاحظة إضافية للمنشئ';

  @override
  String get actionsRelayTitle => 'تحويل هذا المرتجع';

  @override
  String get actionsReturn => 'إرجاع';

  @override
  String get actionsReturnBody =>
      'إلى أين تذهب الورقة؟ في الحالتين يُسجَّل السبب ويراه من يستلمها.';

  @override
  String get actionsReturnComment => 'تعليق للمنشئ';

  @override
  String get actionsReturnHint => 'مطلوب. من 10 إلى 2000 حرف.';

  @override
  String get actionsReturnTitle => 'إرجاع هذا المستند';

  @override
  String get actionsReturnToWriter => 'إرجاع إلى المحرّر';

  @override
  String get actionsSendToAdmin => 'إرسال إلى الإدارة';

  @override
  String get actionsSignature => 'توقيعك';

  @override
  String get actionsSignatureClear => 'امسح';

  @override
  String get actionsSignatureDraw => 'ارسم';

  @override
  String get actionsSignatureHint =>
      'ارسم بالماوس أو بإصبعك، أو ارفع صورة PNG أو JPEG.';

  @override
  String actionsSignatureOnFile(Object id, Object name) {
    return 'توقيعك المحفوظ، $name ($id)، يُطبق على هذا الاعتماد.';
  }

  @override
  String get actionsSignatureSaveFirst =>
      'ارسمه هنا مرة واحدة: يُحفظ على حسابك ويوقّع كل اعتماد بعده.';

  @override
  String get actionsSignatureTooLarge =>
      'الصورة كبيرة. خليها أقل من 500 كيلوبايت.';

  @override
  String get actionsSignatureType => 'التوقيع لازم يكون صورة PNG أو JPEG.';

  @override
  String get actionsSignatureUpload => 'ارفع صورة';

  @override
  String get actionsSubmit => 'إرسال';

  @override
  String get actionsWithdraw => 'سحب';

  @override
  String get actionsWithdrawBody =>
      'سيتم إلغاؤه ولن يُعاد استخدام رقمه إن وُجد.';

  @override
  String get actionsWithdrawTitle => 'سحب هذا المستند؟';

  @override
  String get appCopyright => '© فلو 2026';

  @override
  String appDeskTagline(Object site) {
    return 'مكتب الموافقات · $site';
  }

  @override
  String get appDeskTaglineAll => 'مكتب الموافقات · كل المصانع';

  @override
  String get appNote => 'مكتب الموافقات لكل مصنع وقسم.';

  @override
  String get appTagline => 'كل مستند، من الطلب إلى الاعتماد';

  @override
  String get approvalsApproveSelected => 'اعتماد المحدد';

  @override
  String get approvalsBulkBody =>
      'يتم التحقق من كل مستند على حدة. أي مستند اتُّخذ إجراء عليه بالفعل سيتم تخطيه والإبلاغ عنه.';

  @override
  String approvalsBulkDoneFew(Object count) {
    return 'تم اعتماد $count مستندات';
  }

  @override
  String approvalsBulkDoneMany(Object count) {
    return 'تم اعتماد $count مستندًا';
  }

  @override
  String approvalsBulkDoneOne(Object count) {
    return 'تم اعتماد مستند واحد';
  }

  @override
  String approvalsBulkDoneOther(Object count) {
    return 'تم اعتماد $count مستندًا';
  }

  @override
  String approvalsBulkDoneTwo(Object count) {
    return 'تم اعتماد مستندين';
  }

  @override
  String approvalsBulkDoneZero(Object count) {
    return 'تم اعتماد $count مستندات';
  }

  @override
  String approvalsBulkFailedFew(Object count) {
    return 'تعذر اعتماد $count مستندات (اتُّخذ إجراء عليها أو تغيّرت)';
  }

  @override
  String approvalsBulkFailedMany(Object count) {
    return 'تعذر اعتماد $count مستندًا (اتُّخذ إجراء عليها أو تغيّرت)';
  }

  @override
  String approvalsBulkFailedOne(Object count) {
    return 'تعذر اعتماد مستند واحد (اتُّخذ إجراء عليه أو تغيّر)';
  }

  @override
  String approvalsBulkFailedOther(Object count) {
    return 'تعذر اعتماد $count مستندًا (اتُّخذ إجراء عليها أو تغيّرت)';
  }

  @override
  String approvalsBulkFailedTwo(Object count) {
    return 'تعذر اعتماد مستندين (اتُّخذ إجراء عليهما أو تغيّرا)';
  }

  @override
  String approvalsBulkFailedZero(Object count) {
    return 'تعذر اعتماد $count مستندات (اتُّخذ إجراء عليها أو تغيّرت)';
  }

  @override
  String get approvalsBulkSignature =>
      'كل ورقة في القائمة تحمل توقيع حسابك عند اعتمادها.';

  @override
  String approvalsBulkTitleFew(Object count) {
    return 'اعتماد $count مستندات؟';
  }

  @override
  String approvalsBulkTitleMany(Object count) {
    return 'اعتماد $count مستندًا؟';
  }

  @override
  String approvalsBulkTitleOne(Object count) {
    return 'اعتماد مستند واحد؟';
  }

  @override
  String approvalsBulkTitleOther(Object count) {
    return 'اعتماد $count مستندًا؟';
  }

  @override
  String approvalsBulkTitleTwo(Object count) {
    return 'اعتماد مستندين؟';
  }

  @override
  String approvalsBulkTitleZero(Object count) {
    return 'اعتماد $count مستندات؟';
  }

  @override
  String get approvalsClearSelection => 'مسح';

  @override
  String approvalsDueIn(Object age) {
    return 'متبقي $age';
  }

  @override
  String get approvalsEmpty => 'لا شيء في انتظارك.';

  @override
  String get approvalsFinalNote =>
      'المستندات التي اجتازت كل المراحل تصل هنا ثم تنتقل إلى الصرف.';

  @override
  String get approvalsList => 'قائمة';

  @override
  String get approvalsNoDocs => 'لا توجد مستندات';

  @override
  String get approvalsNoNumberYet => 'بلا رقم بعد';

  @override
  String get approvalsOnBehalf => 'نيابة عن مدير';

  @override
  String get approvalsOpen => 'فتح';

  @override
  String approvalsOverdue(Object age) {
    return 'متأخر · $age';
  }

  @override
  String approvalsPastDue(Object age) {
    return 'متأخر بـ $age';
  }

  @override
  String get approvalsPipeline => 'المسار';

  @override
  String get approvalsReadyToPay => 'جاهز للصرف';

  @override
  String get approvalsRelayTag => 'يحتاج تحويلًا';

  @override
  String get approvalsReturnedToRelay => 'أوراق عادت إليك لتمريرها';

  @override
  String get approvalsReturnedToRelayNote =>
      'أعادها إليك أحد المعتمدين، وهي في انتظارك لتمريرها إلى القسم الذي أنشأها.';

  @override
  String get approvalsSelectAll => 'تحديد الكل في هذه الصفحة';

  @override
  String get approvalsSelectRow => 'تحديد المستند';

  @override
  String approvalsSelectedFew(Object count) {
    return 'تم تحديد $count مستندات';
  }

  @override
  String approvalsSelectedMany(Object count) {
    return 'تم تحديد $count مستندًا';
  }

  @override
  String approvalsSelectedOne(Object count) {
    return 'تم تحديد مستند واحد';
  }

  @override
  String approvalsSelectedOther(Object count) {
    return 'تم تحديد $count مستندًا';
  }

  @override
  String approvalsSelectedTwo(Object count) {
    return 'تم تحديد مستندين';
  }

  @override
  String approvalsSelectedZero(Object count) {
    return 'تم تحديد $count مستندات';
  }

  @override
  String approvalsStepOf(Object n, Object total) {
    return 'الخطوة $n من $total';
  }

  @override
  String get approvalsSubtitle => 'المستندات التي تنتظر قرارك، الأقدم أولًا.';

  @override
  String get approvalsTitle => 'الموافقات';

  @override
  String get approvalsViewApproved => 'عرض المعتمد';

  @override
  String approvalsWaiting(Object age) {
    return 'ينتظر منذ $age';
  }

  @override
  String get archiveAlreadyFiled => 'هذا المستند موجود في الأرشيف بالفعل';

  @override
  String get archiveCreated => 'تمت إضافة السجل';

  @override
  String get archiveDay => 'اليوم';

  @override
  String get archiveDuplicate => 'هذا الملف موجود بالفعل في الأرشيف.';

  @override
  String get archiveEmptyHint => 'ارفع الملفات القديمة وستصبح قابلة للبحث هنا.';

  @override
  String archiveFileCountFew(Object count) {
    return '$count ملفات';
  }

  @override
  String archiveFileCountMany(Object count) {
    return '$count ملفًا';
  }

  @override
  String archiveFileCountOne(Object count) {
    return 'ملف واحد';
  }

  @override
  String archiveFileCountOther(Object count) {
    return '$count ملف';
  }

  @override
  String archiveFileCountTwo(Object count) {
    return 'ملفان';
  }

  @override
  String archiveFileCountZero(Object count) {
    return '$count ملفات';
  }

  @override
  String get archiveFileNow => 'أرشفة الآن';

  @override
  String get archiveFiledNow => 'تمت أرشفة المستند';

  @override
  String get archiveMonth => 'الشهر';

  @override
  String get archiveOpenFiles => 'ملفات';

  @override
  String get archiveRelatedRecords => 'سجلات الأرشيف المرتبطة';

  @override
  String get archiveTypePlaceholder => 'النوع، مثال CDV';

  @override
  String get archiveYear => 'السنة';

  @override
  String get archiveZipHint =>
      'يُستورد ملف zip كسجل مستقل لكل ملف. أضف ملف manifest.csv (file, title, reference, date, notes) لتحديد بيانات كل ملف، وإلا يكون اسم الملف هو العنوان ويُطبَّق التاريخ أعلاه.';

  @override
  String get attachmentsDownload => 'تنزيل';

  @override
  String get attachmentsEmpty =>
      'لا توجد مرفقات بعد. ارفع الإيصالات أو عروض الأسعار أو المواصفات.';

  @override
  String get attachmentsUpload => 'رفع ملف';

  @override
  String get attachmentsUploaded => 'تم رفع الملف';

  @override
  String get auditColAction => 'الإجراء';

  @override
  String get auditColDetails => 'التفاصيل';

  @override
  String get auditColDocument => 'المستند';

  @override
  String get auditColEntity => 'الكيان';

  @override
  String get auditColUser => 'المستخدم';

  @override
  String get auditColWhen => 'الوقت';

  @override
  String get auditFieldActive => 'نشط';

  @override
  String get auditFieldAmount => 'المبلغ';

  @override
  String get auditFieldByteSize => 'الحجم (بايت)';

  @override
  String get auditFieldCode => 'الرمز';

  @override
  String get auditFieldComment => 'التعليق';

  @override
  String get auditFieldCurrency => 'العملة';

  @override
  String get auditFieldDelegateName => 'المفوَّض';

  @override
  String get auditFieldDelegatorName => 'المفوِّض';

  @override
  String get auditFieldDocDate => 'التاريخ';

  @override
  String get auditFieldDocType => 'النوع';

  @override
  String get auditFieldDocumentNumber => 'المستند';

  @override
  String get auditFieldEmail => 'البريد';

  @override
  String get auditFieldEndsAt => 'إلى';

  @override
  String get auditFieldFields => 'الحقول المتغيرة';

  @override
  String get auditFieldFileName => 'الملف';

  @override
  String get auditFieldFilename => 'الملف';

  @override
  String get auditFieldHolder => 'لدى';

  @override
  String get auditFieldLocale => 'اللغة';

  @override
  String get auditFieldLocation => 'مكان الحفظ';

  @override
  String get auditFieldName => 'الاسم';

  @override
  String get auditFieldReason => 'السبب';

  @override
  String get auditFieldRefNo => 'المرجع';

  @override
  String get auditFieldReference => 'المرجع';

  @override
  String get auditFieldRevision => 'النسخة';

  @override
  String get auditFieldRole => 'الدور';

  @override
  String get auditFieldRoles => 'الأدوار';

  @override
  String get auditFieldSites => 'المصانع';

  @override
  String get auditFieldStartsAt => 'من';

  @override
  String get auditFieldStatus => 'الحالة';

  @override
  String get auditFieldStep => 'المرحلة';

  @override
  String get auditFieldSummary => 'الملخص';

  @override
  String get auditFieldTitle => 'العنوان';

  @override
  String get auditFieldTypeCode => 'النوع';

  @override
  String get auditFieldVersion => 'الإصدار';

  @override
  String get auditUserFilter => 'تصفية حسب المستخدم (الاسم أو البريد)';

  @override
  String get authAccessPending =>
      'الدخول قيد الانتظار. اطلب من المدير المالي أو المشرف العام ربطك بمصنع.';

  @override
  String get authEmail => 'البريد الإلكتروني';

  @override
  String get authInvalid => 'البريد أو كلمة المرور غير صحيحة.';

  @override
  String get authLocked => 'محاولات كثيرة. حاول لاحقًا.';

  @override
  String get authPassword => 'كلمة المرور';

  @override
  String get authRememberMe => 'تذكرني على هذا الجهاز';

  @override
  String get authSubmit => 'دخول';

  @override
  String get authTitle => 'تسجيل الدخول إلى Flow';

  @override
  String automationCountOne(Object cycles, Object links, Object types) {
    return 'نوع مستند واحد ودورة واحدة وورقة واحدة تصدرها المراحل';
  }

  @override
  String automationCountOther(Object cycles, Object links, Object types) {
    return '$types نوع مستند و$cycles دورة و$links ورقة تصدرها المراحل';
  }

  @override
  String get automationCycle => 'دورة';

  @override
  String get automationEmpty =>
      'لا يوجد شيء بعد. أنشئ نوع مستند ودورة ليظهرا هنا.';

  @override
  String get automationSubtitle =>
      'كل ما أنشأته: كل نوع مستند وكل دورة وكل رابط بينها. افتح أي بطاقة للعمل عليها.';

  @override
  String get automationTitle => 'الأتمتة';

  @override
  String get automationType => 'نوع مستند';

  @override
  String get budgetsAllocated => 'المخصص';

  @override
  String get budgetsClearLimit => 'إلغاء الحد';

  @override
  String get budgetsEdit => 'تحديد المخصص';

  @override
  String get budgetsEditableHint =>
      'حدد كل قسم مسموح له يصرف قد إيه لكل نوع مستند. ومسح المبلغ يلغي حده.';

  @override
  String get budgetsInvalidAmount =>
      'ادخل مبلغ صفر أو أكتر، أو سيبه فاضي عشان يبقى بلا حد.';

  @override
  String get budgetsConsumed => 'المحجوز';

  @override
  String get budgetsEmpty => 'مفيش سطور ميزانية للسنة دي لسه';

  @override
  String get budgetsEmptyHint => 'حدد مبلغ لقسم ونوع مستند عشان يبدأ التتبع.';

  @override
  String get budgetsNextYear => 'السنة التالية';

  @override
  String get budgetsNotSet => 'غير محدد';

  @override
  String get budgetsPreviousYear => 'السنة السابقة';

  @override
  String get budgetsRemaining => 'المتبقي';

  @override
  String get budgetsSaved => 'الميزانية اتحفظت';

  @override
  String budgetsSetAllocated(Object type) {
    return 'المبلغ المخصص لـ $type';
  }

  @override
  String get budgetsSpent => 'المدفوع';

  @override
  String get budgetsSubtitle =>
      'كل قسم مسموح له يصرف قد إيه لكل نوع مستند، وصرف فعلاً قد إيه.';

  @override
  String get budgetsTitle => 'ميزانية الأقسام';

  @override
  String get canvasAction => 'الإجراء';

  @override
  String get canvasAdd => 'إضافة';

  @override
  String get canvasAddSpawn => 'إضافة ورقة';

  @override
  String get canvasAttachmentHint => 'كل ملف يضيفه مقدم الطلب يفتح خانة أخرى.';

  @override
  String get canvasAttachmentsLabel => 'المرفقات';

  @override
  String get canvasBranchFalse => 'وإلا';

  @override
  String get canvasBranchTrue => 'إذا تحقق الشرط';

  @override
  String get canvasBranchFull =>
      'هذه المرحلة لها طرفا القرار مرسومان بالفعل. احذف أحد الخطين قبل إضافة غيره.';

  @override
  String get canvasBranchNone => 'لا مكان';

  @override
  String get canvasCancelConnect => 'إلغاء';

  @override
  String get canvasCondition => 'تفرّع حسب الورقة';

  @override
  String get canvasConditionAdd => 'إضافة تفرّع';

  @override
  String get canvasConditionField => 'الحقل';

  @override
  String get canvasConditionFieldHint => 'amount، أو مفتاح أحد حقول النوع';

  @override
  String get canvasConditionOp => 'المقارنة';

  @override
  String get canvasConditionRemove => 'إزالة التفرّع';

  @override
  String get canvasConditionValue => 'القيمة';

  @override
  String get canvasConnect => 'ربط';

  @override
  String get canvasConnectHint => 'اختر البطاقة التي تليها.';

  @override
  String get canvasCycle => 'دورة الاعتماد';

  @override
  String get canvasCycleLabel => 'دورة الاعتماد';

  @override
  String get canvasCycles => 'دورات الاعتماد';

  @override
  String get canvasCyclesSubtitle =>
      'كل دورة هي مسار الورقة بين الأشخاص. اسحب البطاقات واربطها، وتسير الاعتمادات بهذا الترتيب.';

  @override
  String get canvasCyclesTitle => 'دورات الاعتماد';

  @override
  String get canvasDelete => 'حذف';

  @override
  String get canvasDeleteEdge => 'حذف هذا الرابط';

  @override
  String get canvasDiscard => 'لديك تغييرات غير محفوظة. هل تريد تجاهلها؟';

  @override
  String get canvasEmpty => 'أضف بطاقة للبدء.';

  @override
  String canvasFieldCount(Object count) {
    return '$count حقول';
  }

  @override
  String get canvasFieldsLabel => 'حقول النموذج';

  @override
  String get canvasFit => 'ملاءمة';

  @override
  String get canvasKindAction => 'إجراء';

  @override
  String get canvasKindApproval => 'اعتماد';

  @override
  String get canvasKindAttachment => 'المرفقات';

  @override
  String get canvasKindCycleLink => 'الدورة';

  @override
  String get canvasKindFieldGroup => 'الحقول';

  @override
  String get canvasKindTrigger => 'البداية';

  @override
  String get canvasLabel => 'الاسم';

  @override
  String canvasMinCount(Object count) {
    return '$count على الأقل';
  }

  @override
  String get canvasNoCycle => 'بدون دورة';

  @override
  String get canvasNoOwner => 'لا أحد بعد';

  @override
  String get canvasOpContains => 'يحتوي';

  @override
  String get canvasOpEq => 'يساوي';

  @override
  String get canvasOpGt => 'أكبر من';

  @override
  String get canvasOpGte => 'لا يقل عن';

  @override
  String get canvasOpLt => 'أقل من';

  @override
  String get canvasOpLte => 'لا يزيد عن';

  @override
  String get canvasOpNeq => 'لا يساوي';

  @override
  String get canvasOpen => 'عرض اللوحة';

  @override
  String get canvasOwnerRole => 'من يتولاها';

  @override
  String get canvasRejoin => 'يلتقي الطرفان هنا';

  @override
  String get canvasRequired => 'مطلوب';

  @override
  String get canvasReturnTo => 'يعود الرفض إلى';

  @override
  String get canvasSave => 'حفظ اللوحة';

  @override
  String get canvasSaved => 'تم حفظ اللوحة';

  @override
  String get canvasSavedShort => 'محفوظة';

  @override
  String get canvasSpawnNone => 'بلا';

  @override
  String get canvasSpawnRequired => 'مطلوبة قبل إغلاق هذه الورقة';

  @override
  String get canvasSpawnType => 'نوع المستند';

  @override
  String get canvasSpawns => 'أوراق تصدرها هذه المرحلة';

  @override
  String canvasStageCount(Object count) {
    return '$count مراحل';
  }

  @override
  String canvasStageNo(Object n) {
    return 'المرحلة $n';
  }

  @override
  String get canvasSuperseded => 'نسخة أقدم';

  @override
  String get canvasTidy => 'ترتيب';

  @override
  String get canvasTriggerLabel => 'تم رفع الورقة';

  @override
  String get canvasTypeHint =>
      'حفظ اللوحة يحدّث النموذج والدورة التي يراها مقدم الطلب.';

  @override
  String get canvasTypeSubtitle =>
      'ما تحمله الورقة: حقولها ومرفقاتها والدورة التي تسلكها.';

  @override
  String get canvasTypeTitle => 'لوحة الورقة';

  @override
  String get canvasWhoPrints => 'من يحق له طباعة هذه الورقة';

  @override
  String get canvasWhoPrintsHint =>
      'حق الطباعة يُمنح لكل شخص من شاشة صلاحيات الورق.';

  @override
  String get canvasZoomIn => 'تكبير';

  @override
  String get canvasZoomOut => 'تصغير';

  @override
  String capabilitiesExpiresOn(Object date) {
    return 'حتى $date';
  }

  @override
  String get capabilitiesExpiryDay => 'يوم واحد';

  @override
  String get capabilitiesExpiryMonth => '30 يومًا';

  @override
  String get capabilitiesExpiryNone => 'حتى الإزالة';

  @override
  String get capabilitiesExpiryWeek => '7 أيام';

  @override
  String get chatEdited => 'معدّلة';

  @override
  String get chatEmpty => 'لا توجد رسائل بعد. ابدأ المحادثة حول هذا المستند.';

  @override
  String get chatPlaceholder => 'اكتب رسالة';

  @override
  String get chatSend => 'إرسال';

  @override
  String get commonActive => 'نشط';

  @override
  String get commonAdd => 'إضافة';

  @override
  String get commonAll => 'الكل';

  @override
  String get commonAmount => 'المبلغ';

  @override
  String get commonBackHome => 'الرجوع للرئيسية';

  @override
  String get commonCancel => 'إلغاء';

  @override
  String get commonChoose => 'اختر…';

  @override
  String get commonClose => 'إغلاق';

  @override
  String get commonCode => 'الرمز';

  @override
  String get commonConfirm => 'تأكيد';

  @override
  String get commonCreate => 'إنشاء';

  @override
  String get commonCreator => 'أنشأه';

  @override
  String get commonCurrency => 'العملة';

  @override
  String get commonDelete => 'حذف';

  @override
  String get commonDraftNumber => 'مسودة';

  @override
  String get commonError => 'حدث خطأ. حاول مرة أخرى.';

  @override
  String get commonFactory => 'المصنع';

  @override
  String get commonHidePassword => 'إخفاء كلمة المرور';

  @override
  String get commonHolder => 'في انتظار';

  @override
  String get commonInactive => 'غير نشط';

  @override
  String get commonLoading => 'جارٍ التحميل';

  @override
  String get commonName => 'الاسم';

  @override
  String get commonNext => 'التالي';

  @override
  String get commonNo => 'لا';

  @override
  String get commonNoAccessPage => 'ليس لديك صلاحية لفتح هذه الصفحة.';

  @override
  String get commonNone => 'لا شيء';

  @override
  String get commonNumber => 'الرقم';

  @override
  String get commonRequired => 'مطلوب';

  @override
  String get commonOptional => 'اختياري';

  @override
  String commonPageSummary(Object from, Object to, Object total) {
    return '$from إلى $to من $total';
  }

  @override
  String get commonPrevious => 'السابق';

  @override
  String get commonRetry => 'حاول مرة أخرى';

  @override
  String get commonSave => 'حفظ';

  @override
  String get commonSearch => 'بحث';

  @override
  String get commonShowPassword => 'إظهار كلمة المرور';

  @override
  String get commonStatus => 'الحالة';

  @override
  String commonStep(Object step) {
    return 'المرحلة $step';
  }

  @override
  String get commonSummary => 'الملخص';

  @override
  String get commonType => 'النوع';

  @override
  String get commonUpdated => 'آخر تحديث';

  @override
  String get commonVersion => 'النسخة';

  @override
  String get commonYes => 'نعم';

  @override
  String get configTransferAccountsBody =>
      'ملف الإعدادات لا يحمل كلمات مرور، لذلك أُنشئت هذه الحسابات معطّلة. عيّن كلمة مرور لكل منها ثم فعّل الحساب.';

  @override
  String get configTransferAccountsTitle => 'حسابات أُنشئت بدون كلمة مرور';

  @override
  String get configTransferActor => 'بواسطة';

  @override
  String get configTransferApplied => 'تم استيراد الإعدادات';

  @override
  String get configTransferAppliedBody =>
      'تم تطبيق الاستيراد وتسجيله في سجل التدقيق.';

  @override
  String get configTransferAppliedTitle => 'ما غيّره هذا الاستيراد';

  @override
  String get configTransferApplyAction => 'تطبيق هذا الاستيراد';

  @override
  String get configTransferApplying => 'جارٍ التطبيق…';

  @override
  String get configTransferChecking => 'جارٍ فحص الملف…';

  @override
  String get configTransferChecksum => 'بصمة الملف';

  @override
  String get configTransferChooseFile => 'ملف الإعدادات';

  @override
  String configTransferChosen(Object name) {
    return 'الملف المختار: $name';
  }

  @override
  String get configTransferCreated => 'أُنشئ';

  @override
  String get configTransferEntitiesAccess => 'الصلاحيات والأنواع';

  @override
  String get configTransferEntitiesArchivePolicy => 'سياسة الأرشفة';

  @override
  String get configTransferEntitiesAutomation => 'الأتمتة';

  @override
  String get configTransferEntitiesEtaTaxCode => 'أكواد ضرائب ETA';

  @override
  String get configTransferEntitiesAccount => 'الحسابات';

  @override
  String get configTransferEntitiesBudget => 'الميزانيات';

  @override
  String get configTransferEntitiesCycle => 'الدورات';

  @override
  String get configTransferEntitiesDepartment => 'الأقسام';

  @override
  String get configTransferEntitiesDocumentType => 'أنواع المستندات';

  @override
  String get configTransferEntitiesFactory => 'المصانع';

  @override
  String get configTransferEntitiesRole => 'تعريفات الأدوار';

  @override
  String get configTransferEntitiesPaperPermission => 'صلاحيات الأوراق';

  @override
  String get configTransferEntitiesDelegation => 'التفويضات';

  @override
  String get configTransferEntitiesAccessRule => 'قواعد الوصول';

  @override
  String get configTransferEntitiesRecurringPaper => 'الأوراق المتكررة';

  @override
  String get configTransferEntitiesSavedFilter => 'المرشحات المحفوظة';

  @override
  String get configTransferEntity => 'الإعداد';

  @override
  String get configTransferExportAction => 'تصدير الإعدادات';

  @override
  String get configTransferExportBody =>
      'ينزّل ملف JSON واحدًا بكل الإعدادات: المصانع والأقسام ومديريها والدورات ومراحلها، وأنواع المستندات بحقولها وقوائم حالاتها، والحسابات النشطة بأدوارها ومصانعها وأنواعها وصلاحياتها، وميزانيات الأقسام وأكواد ضرائب ETA وتعريفات الأدوار بحزم صلاحياتها وصلاحيات الأوراق لكل شخص والتفويضات السارية وقواعد الوصول اليدوية والأوراق المتكررة والمرشحات المحفوظة ووجهات الاتصال الخارجية (تصل بانتظار الاعتماد) وقواعد فصل المهام وساعات هدوء التنبيهات وكتمها. لا يحمل كلمات مرور ولا مستندات.';

  @override
  String get configTransferExportTitle => 'التصدير';

  @override
  String get canvasKindSign => 'توقيع';

  @override
  String get canvasKindReview => 'مراجعة';

  @override
  String get canvasOutcomeTrue => 'لو اتوافق عليه، يروح لـ';

  @override
  String get canvasOutcomeFalse => 'لو اترجع، يروح لـ';

  @override
  String get canvasPaper => 'الورقة اللي الكارت ده بيطلعها';

  @override
  String get canvasChoosePaper => 'اختار ورقة';

  @override
  String get canvasNoPapers => 'لسه ماعملتش نوع ورقة، فمفيش حاجة تطلعها.';

  @override
  String get canvasKindPaper => 'ورقة';

  @override
  String get canvasPaperUnusedSide =>
      'الكارت ده كان كارت استدعاء ورقة: بيتستخدم جانب الموافقة بس، والخط التاني سايبه زي ما اترسم.';

  @override
  String get configTransferExported => 'تم تصدير الإعدادات';

  @override
  String get configTransferExporting => 'جارٍ التصدير…';

  @override
  String get configTransferHistoryEmpty => 'لم يُنقل ملف إعدادات بعد.';

  @override
  String get configTransferHistoryTitle => 'أحدث عمليات النقل';

  @override
  String get configTransferImportBody =>
      'اختر ملف الإعدادات. يُفحص أولًا: لا يُكتب شيء حتى تؤكد التغييرات التي يعرضها.';

  @override
  String get configTransferImportTitle => 'الاستيراد';

  @override
  String get configTransferKind => 'الاتجاه';

  @override
  String get configTransferKindsExport => 'تصدير';

  @override
  String get configTransferKindsImport => 'استيراد';

  @override
  String get configTransferNotJson => 'هذا الملف ليس JSON.';

  @override
  String get configTransferPreviewBody =>
      'لم يُكتب شيء بعد. هذه هي التغييرات التي سيطبقها الاستيراد.';

  @override
  String get configTransferPreviewTitle => 'ما سيغيّره هذا الاستيراد';

  @override
  String configTransferShowAll(Object count) {
    return 'عرض الكل ($count)';
  }

  @override
  String get configTransferShowLess => 'عرض أقل';

  @override
  String get configTransferSkipped => 'تُخطّي';

  @override
  String get configTransferStatusesApplied => 'مطبَّق';

  @override
  String get configTransferStatusesFailed => 'فشل';

  @override
  String get configTransferStatusesPreview => 'معاينة';

  @override
  String get configTransferSubtitle =>
      'انقل الإعدادات كلها، من أنواع المستندات والدورات إلى الحسابات والمصانع والميزانيات، في ملف واحد.';

  @override
  String get configTransferTitle => 'تصدير واستيراد الإعدادات';

  @override
  String get configTransferUnchanged => 'بلا تغيير';

  @override
  String get configTransferUpdated => 'حُدِّث';

  @override
  String get configTransferWarningsTitle => 'ما تُخطّي وسببه';

  @override
  String get configTransferWhen => 'الوقت';

  @override
  String get dashboardAvgByStage => 'متوسط وقت الاعتماد حسب المرحلة';

  @override
  String get dashboardByDepartment => 'حسب القسم';

  @override
  String get dashboardByMonth => 'المقدَّم شهريًا';

  @override
  String get dashboardByType => 'حسب نوع المستند';

  @override
  String get dashboardEmpty => 'لا يوجد ما يعرض بعد.';

  @override
  String get dashboardExport => 'تصدير';

  @override
  String dashboardHoursValue(Object hours) {
    return '$hours ساعة';
  }

  @override
  String get dashboardKpiAvgDecision => 'متوسط وقت القرار';

  @override
  String get dashboardKpiAvgDecisionNote => 'لكل مرحلة، للخطوات المنتهية';

  @override
  String get dashboardKpiPending => 'بانتظار قرار';

  @override
  String get dashboardKpiPendingNote => 'عبر كل المراحل';

  @override
  String get dashboardKpiReturned => 'معدل الإرجاع';

  @override
  String get dashboardKpiReturnedNote => 'من المستندات المُقدَّمة';

  @override
  String get dashboardKpiSubmitted => 'المُقدَّمة';

  @override
  String get dashboardKpiSubmittedNote => 'آخر ٦ شهور';

  @override
  String get dashboardKpiTotal => 'إجمالي المستندات';

  @override
  String get dashboardKpiTotalNote => 'في نطاق صلاحياتك';

  @override
  String get dashboardLessThanHour => 'أقل من ساعة';

  @override
  String get dashboardMeasureAmount => 'المبلغ';

  @override
  String get dashboardMeasureCount => 'العدد';

  @override
  String get dashboardPendingByStage => 'المعلّق حسب المرحلة';

  @override
  String dashboardReturnedNote(Object returned, Object submitted) {
    return '$returned من $submitted مستندًا مقدَّمًا أُعيد مرة واحدة على الأقل.';
  }

  @override
  String get dashboardReturnedRate => 'نسبة المرتجعات';

  @override
  String get dashboardStage => 'المرحلة';

  @override
  String get dashboardSubtitle => 'المستندات في نطاقك، مجمّعة كل خمس دقائق.';

  @override
  String get delegationEmpty =>
      'لا توجد تفويضات بعد. أنشئ تفويضًا عندما يغيب مدير.';

  @override
  String get delegationWindow => 'الفترة';

  @override
  String detailActingOnBehalf(Object name) {
    return 'تتصرف نيابة عن $name';
  }

  @override
  String get detailColumnsAction => 'الإجراء';

  @override
  String get detailColumnsBy => 'بواسطة';

  @override
  String get detailColumnsComment => 'التعليق';

  @override
  String get detailColumnsDecision => 'القرار';

  @override
  String get detailColumnsReason => 'السبب';

  @override
  String get detailColumnsSignature => 'التوقيع';

  @override
  String get detailColumnsStage => 'المرحلة';

  @override
  String get detailColumnsWhen => 'الوقت';

  @override
  String get detailCreatedAt => 'تاريخ الإنشاء';

  @override
  String detailCreatedBy(Object name) {
    return 'أنشأه $name';
  }

  @override
  String get detailDecisionApproved => 'تم الاعتماد';

  @override
  String get detailDecisionReturned => 'تم الإرجاع';

  @override
  String get detailHandoverEmpty => 'لا توجد حركات بعد.';

  @override
  String detailInStage(Object role, Object step) {
    return 'في المرحلة $step: $role';
  }

  @override
  String get detailKindApprove => 'تم الاعتماد';

  @override
  String get detailKindCancel => 'أُلغي';

  @override
  String get detailKindPay => 'صُرف';

  @override
  String get detailKindPurchase => 'تم الشراء';

  @override
  String get detailKindReceive => 'تم الاستلام';

  @override
  String get detailKindRelay => 'تم التحويل إلى المنشئ';

  @override
  String get detailKindReturn => 'تم الإرجاع';

  @override
  String get detailKindSubmit => 'تم الإرسال';

  @override
  String get detailKindWithdraw => 'تم السحب';

  @override
  String get detailNameSep => '، ';

  @override
  String get detailNoHolder => 'لا يوجد شخص يشغل هذا الدور حاليًا';

  @override
  String get detailNotSigned => 'مفيش توقيع';

  @override
  String detailOnBehalfOf(Object name) {
    return 'نيابة عن $name';
  }

  @override
  String get detailOverview => 'نظرة عامة';

  @override
  String get detailPaidAt => 'تاريخ الصرف';

  @override
  String get detailPaidBy => 'صُرف بواسطة';

  @override
  String get detailPendingDecision => 'قيد الانتظار';

  @override
  String detailReturnDueAt(Object date) {
    return 'عدّله وأرسله مرة أخرى قبل $date.';
  }

  @override
  String detailReturnOverdue(Object hours) {
    return 'كان يجب إرجاع هذا المستند منذ $hours ساعة وما زال معك.';
  }

  @override
  String get detailReturnedBanner => 'تم الإرجاع مع هذا التعليق';

  @override
  String detailRevision(Object revision) {
    return 'النسخة $revision';
  }

  @override
  String get detailSignature => 'التوقيع';

  @override
  String get detailStage => 'المرحلة';

  @override
  String detailStageDueAt(Object date) {
    return 'الموعد النهائي $date';
  }

  @override
  String detailStageOverdue(Object hours) {
    return 'تجاوز موعده بـ $hours ساعة';
  }

  @override
  String get detailStatusList => 'الورقة واقفة فين';

  @override
  String get detailStatusNow => 'الحالة دلوقتي';

  @override
  String get detailTabsAttachments => 'المرفقات';

  @override
  String get detailTabsChat => 'المحادثة';

  @override
  String get detailTabsDetails => 'التفاصيل';

  @override
  String get detailTabsFlow => 'الحركة';

  @override
  String get detailTabsHandover => 'التسليم';

  @override
  String get detailTabsTimeline => 'الجدول الزمني';

  @override
  String get detailTimelineEmpty => 'لا توجد قرارات بعد.';

  @override
  String get detailWaiting => 'مدة الانتظار';

  @override
  String detailWaitingFor(Object names) {
    return 'في انتظار $names';
  }

  @override
  String get detailWaitingRelay =>
      'في انتظار أدمن الحسابات لتحويل هذا المرتجع إلى المنشئ.';

  @override
  String detailWithPeople(Object names) {
    return 'عند: $names';
  }

  @override
  String get docTypesCDV => 'إذن صرف نقدية';

  @override
  String get docTypesPCV => 'إذن صرف عهدة';

  @override
  String get docTypesPR => 'طلب شراء';

  @override
  String get docadminAllowSelfPayment => 'هل يحق للمعتمد إنه يدفع؟';

  @override
  String get docadminAllowSelfPaymentHint =>
      'لما تكون مقفولة، اللي اعتمد مرحلة ميقدرش يسجّل دفع نفس المستند. المدير المالي التنفيذي أو المدير العام أو المشرف العام يحددها لكل نوع مستند.';

  @override
  String docadminAttachmentsNeededOne(Object count) {
    return 'أرفق ملفاً واحداً على الأقل قبل الإرسال.';
  }

  @override
  String docadminAttachmentsNeededOther(Object count) {
    return 'أرفق $count ملفاً على الأقل قبل الإرسال.';
  }

  @override
  String get docadminDemo => 'نموذج تجريبي وليس نموذجاً حقيقياً';

  @override
  String docadminNeedsAttachmentsOne(Object count) {
    return 'هذا النوع يحتاج مرفقاً واحداً. احفظ المسودة وأرفق الملف في صفحة الورقة ثم أرسلها.';
  }

  @override
  String docadminNeedsAttachmentsOther(Object count) {
    return 'هذا النوع يحتاج $count مرفقاً. احفظ المسودة وأرفق الملفات في صفحة الورقة ثم أرسلها.';
  }

  @override
  String get docadminRequiresSignature => 'كل اعتماد محتاج توقيع';

  @override
  String get docadminRequiresSignatureHint =>
      'لو مفعّل، كل مرحلة في السايكل بتطلب توقيع اللي بيعتمدها.';

  @override
  String get docadminReturnAccountsAdmin => 'الحسابات الأول، وبعدها اللي كتبها';

  @override
  String get docadminReturnCreator => 'اللي كتب الورقة';

  @override
  String get docadminReturnTo => 'الرجوع يروح لمين';

  @override
  String get docadminStageSignature => 'توقيع مطلوب';

  @override
  String get docadminStatusOrder => 'الترتيب';

  @override
  String get docadminStatuses => 'حالات الورقة اللي الكل بيشوفها';

  @override
  String get docadminStatusesHint =>
      'سمّي الحالات ورتّبها بالترتيب اللي الناس بتقرا بيه. كل حالة بتفضل في الليستة.';

  @override
  String get documentsAllTitle => 'كل المستندات';

  @override
  String get documentsChooseFactory => 'المصنع';

  @override
  String get documentsChooseType => 'نوع المستند';

  @override
  String get documentsEmpty => 'لا توجد مستندات تطابق هذه الفلاتر.';

  @override
  String get documentsEmptyHint => 'أنشئ مستندًا أو غيّر الفلاتر.';

  @override
  String get documentsFilterDeleted => 'تم حذف الفلتر';

  @override
  String get documentsFilterName => 'اسم الفلتر';

  @override
  String get documentsFilterSaved => 'تم حفظ الفلتر';

  @override
  String documentsFormCode(Object code) {
    return 'نموذج $code';
  }

  @override
  String get documentsMineTitle => 'مستنداتي';

  @override
  String get documentsNewTitle => 'مستند جديد';

  @override
  String get documentsNoTypes => 'صلاحياتك لا تسمح بإنشاء مستندات.';

  @override
  String get documentsSaveAndSubmit => 'حفظ وإرسال';

  @override
  String get documentsSaveDraft => 'حفظ كمسودة';

  @override
  String get documentsSaveFilter => 'حفظ الفلتر';

  @override
  String get documentsSaveFilterTitle => 'حفظ الفلاتر الحالية';

  @override
  String get documentsSavedFilters => 'الفلاتر المحفوظة';

  @override
  String get documentsSavedFiltersPlaceholder => 'تطبيق فلتر محفوظ';

  @override
  String get documentsSearchPlaceholder => 'الرقم أو الملخص';

  @override
  String get documentsSortLabel => 'الترتيب';

  @override
  String get documentsSortUpdated => 'الأحدث تحديثًا';

  @override
  String get documentsSortWaiting => 'الأطول انتظارًا';

  @override
  String get errorsConflict =>
      'تغيّر هذا المستند أثناء عرضك له. تم تحميل أحدث نسخة.';

  @override
  String get errorsDetailBulkNothing => 'لم يُعتمد أي من المستندات المحددة.';

  @override
  String get errorsDetailHasParent =>
      'هذا المستند أنشأه مستند آخر ويحمل رقمه بالفعل. اسحبه بدل حذفه.';

  @override
  String get errorsDetailNoApproval =>
      'لا يمكن حفظ دورة بلا مرحلة اعتماد واحدة على الأقل.';

  @override
  String errorsDetailManagerUnset(String stage) {
    return 'لن تصل المرحلة $stage إلى أحد: لم يُعيّن مدير لقسم منشئ المستند. اطلب من المدير العام أو المدير المالي تعيينه.';
  }

  @override
  String errorsDetailHolderRuleAmount(
    String stage,
    String amount,
    String rule,
  ) {
    return 'لن تصل المرحلة $stage إلى أحد: القاعدة «$rule» تمنع المسؤول الوحيد عن المرحلة من اعتماد مبلغ $amount. اطلب من المدير العام أو المدير المالي مراجعة القاعدة أو تعيين مسؤول مؤهل آخر.';
  }

  @override
  String errorsDetailHoldersRuleAmount(
    String stage,
    String amount,
    String rule,
  ) {
    return 'لن تصل المرحلة $stage إلى أحد: لا يستطيع أي من المسؤولين المحتملين اعتماد مبلغ $amount. القواعد المانعة: $rule. اطلب من المدير العام أو المدير المالي مراجعتها أو تعيين مسؤول مؤهل آخر.';
  }

  @override
  String errorsDetailHolderRule(String stage, String rule) {
    return 'لن تصل المرحلة $stage إلى أحد: القاعدة «$rule» تمنع المسؤول الوحيد عن المرحلة من الاعتماد. اطلب من المدير العام أو المدير المالي مراجعة القاعدة أو تعيين مسؤول مؤهل آخر.';
  }

  @override
  String errorsDetailHoldersRule(String stage, String rule) {
    return 'لن تصل المرحلة $stage إلى أحد: لا يستطيع أي من المسؤولين المحتملين اعتماد المستند. القواعد المانعة: $rule. اطلب من المدير العام أو المدير المالي مراجعتها أو تعيين مسؤول مؤهل آخر.';
  }

  @override
  String errorsDetailHoldersIneligible(String stage) {
    return 'لن تصل المرحلة $stage إلى أحد: لا يستطيع أي من المسؤولين المحددين اعتماد المستند. اطلب من المدير العام أو المدير المالي مراجعة المسؤولين عن المرحلة.';
  }

  @override
  String get errorsDetailNoHolder =>
      'لا يوجد من يستلم هذه المرحلة. عيّن مدير القسم أو من يحمل الدور في المصنع ثم أعد الإرسال.';

  @override
  String get errorsDetailNoType =>
      'هناك مرحلة مضبوطة على إنشاء مستند دون تحديد نوعه. يمكن للمدير العام أو المدير المالي التنفيذي أو المشرف العام إصلاح الدورة ثم تتحرك المرحلة.';

  @override
  String get errorsDetailNotOpen =>
      'هذه المرحلة لم تعد مفتوحة على المستند، فلم يُسجَّل شيء. أعد تحميل المستند وحاول مرة أخرى.';

  @override
  String get errorsDetailNotYours =>
      'هذه المرحلة ليست لك: فهي تخص دوراً آخر في الدورة.';

  @override
  String get errorsDetailUnknownType =>
      'هناك مرحلة مضبوطة على إنشاء مستند من نوع غير موجود. يمكن للمدير العام أو المدير المالي التنفيذي أو المشرف العام إصلاح الدورة ثم تتحرك المرحلة.';

  @override
  String get errorsFieldInvalid => 'هذه القيمة غير صحيحة.';

  @override
  String get errorsFieldLength => 'الطول خارج النطاق.';

  @override
  String get errorsFieldRequired => 'هذا الحقل مطلوب.';

  @override
  String get errorsForbidden => 'غير مسموح لك بهذا الإجراء.';

  @override
  String get errorsInternal => 'حدث خطأ من جانبنا.';

  @override
  String get errorsLocked => 'محاولات كثيرة. حاول لاحقًا.';

  @override
  String get errorsNetwork => 'تعذر الوصول إلى الخادم.';

  @override
  String get errorsNotFound => 'لم يتم العثور على العنصر.';

  @override
  String get errorsRateLimited => 'طلبات كثيرة. انتظر قليلًا.';

  @override
  String get errorsUnauthorized => 'انتهت الجلسة. سجّل الدخول مرة أخرى.';

  @override
  String get errorsUnknown =>
      'حدث خطأ ولم يذكر الخادم سببه. لم يُحفظ شيء؛ حاول مرة أخرى.';

  @override
  String get errorsValidationFailed =>
      'رُفضت بعض القيم. صحّحها وحاول مرة أخرى.';

  @override
  String get flowAmount => 'المبلغ';

  @override
  String flowApprovedBy(Object name) {
    return 'اعتمدها $name';
  }

  @override
  String get flowApprovers => 'مين اعتمد';

  @override
  String get flowDate => 'التاريخ';

  @override
  String get flowDaysAtStage => 'أيام في المرحلة دي';

  @override
  String get flowDaysInCycle => 'أيام في الدورة';

  @override
  String get flowDone => 'خلصت';

  @override
  String get flowDotsLabel => 'المسار اللي قطعته الورقة، مرحلة بمرحلة';

  @override
  String get flowEyebrow => 'الورقة واقفة فين';

  @override
  String get flowGraphLabel => 'المراحل كشبكة';

  @override
  String get flowMonth => 'الشهر';

  @override
  String get flowNeedsSignature => 'توقيع';

  @override
  String get flowNoSection => 'من غير قسم';

  @override
  String get flowNotReached => 'لسه ما وصلتش';

  @override
  String get flowNumber => 'الرقم';

  @override
  String flowOfTotal(Object done, Object total) {
    return '$done من $total مرحلة';
  }

  @override
  String get flowPaper => 'الورقة';

  @override
  String get flowProjected => 'الباقي';

  @override
  String get flowReturned => 'راجعة';

  @override
  String get flowSection => 'القسم';

  @override
  String flowStage(Object n) {
    return 'مرحلة $n';
  }

  @override
  String get flowStagesApproved => 'مراحل معتمدة';

  @override
  String get flowTimelineLabel => 'الورقة ماشية في مراحلها';

  @override
  String get flowTitle => 'حركة الورقة';

  @override
  String get flowType => 'النوع';

  @override
  String get flowViaAccounts => 'الرجوع عن طريق الحسابات';

  @override
  String get flowWaiting => 'مستنية هنا دلوقتي';

  @override
  String get flowCycleTitle => 'السايكل اللي الورقة بتمشي فيه';

  @override
  String get flowGraphCurrent => 'هنا دلوقتي';

  @override
  String get flowGraphCompleted => 'اكتملت';

  @override
  String get flowGraphUpcoming => 'لسه جاية';

  @override
  String get flowGraphNotTaken => 'فرع ما اتاخدش';

  @override
  String get flowGraphHint => 'اسحب لتحريك الرسم، وقرّب صباعين للتكبير';

  @override
  String get canvasFullscreen => 'ملء الشاشة';

  @override
  String get canvasExitFullscreen => 'الخروج من ملء الشاشة';

  @override
  String get flowYear => 'السنة';

  @override
  String get formsCdvPayee => 'المستفيد';

  @override
  String get formsCdvPaymentMethod => 'طريقة الدفع';

  @override
  String get formsCdvPurpose => 'الغرض';

  @override
  String get formsOptionsCash => 'نقدًا';

  @override
  String get formsOptionsCheque => 'شيك';

  @override
  String get formsOptionsTransfer => 'تحويل بنكي';

  @override
  String get formsPcvPayee => 'المستفيد';

  @override
  String get formsPcvPurpose => 'الغرض';

  @override
  String get formsPrDescription => 'المطلوب';

  @override
  String get formsPrJustification => 'المبررات';

  @override
  String get formsPrRequiredBy => 'مطلوب قبل';

  @override
  String get granularActive => 'نشط';

  @override
  String get granularActivitySubtitle => 'ما فعلته في النظام. أفعالك أنت فقط.';

  @override
  String get granularActivityTitle => 'نشاطي';

  @override
  String get granularAllCompany => 'الشركة كلها';

  @override
  String get granularAnnounce => 'إعلان';

  @override
  String get granularAnnounceSubject => 'الموضوع';

  @override
  String get granularAnnounceTitle => 'إرسال إعلان';

  @override
  String granularAnnounced(Object count) {
    return 'أُرسل إلى $count أشخاص';
  }

  @override
  String get granularAudience => 'الجمهور';

  @override
  String get granularChoose => 'اختر شخصًا';

  @override
  String granularConfirmDelete(Object name) {
    return 'حذف $name؟';
  }

  @override
  String granularConfirmReactivate(Object name) {
    return 'إعادة تفعيل $name؟';
  }

  @override
  String granularConfirmReset(Object name) {
    return 'إعادة تعيين كلمة مرور $name؟';
  }

  @override
  String granularConfirmSessions(Object name) {
    return 'إنهاء كل جلسات $name؟';
  }

  @override
  String granularConfirmSuspend(Object name) {
    return 'إيقاف $name؟';
  }

  @override
  String get granularConfirmBodyDelete =>
      'يُحذف الحساب نهائيًا وتنتهي جلساته فورًا ويتحرر أي دور محجوز. لا يمكن التراجع.';

  @override
  String get granularConfirmBodyReactivate => 'يستطيع الدخول مرة أخرى.';

  @override
  String get granularConfirmBodyReset =>
      'تظهر كلمة مرور مؤقتة مرة واحدة. تنتهي جلساته الآن.';

  @override
  String get granularConfirmBodySessions =>
      'يُسجَّل خروجه من كل مكان ويجب أن يدخل من جديد.';

  @override
  String get granularConfirmBodySuspend =>
      'لن يستطيع الدخول حتى تعيد تفعيل الحساب. تنتهي جلساته الآن.';

  @override
  String get granularDeleteAccount => 'حذف الحساب';

  @override
  String get granularDeleteBody => 'تُحذف المسودة نهائيًا.';

  @override
  String get granularDeleteDraft => 'حذف المسودة';

  @override
  String get granularDeleteTitle => 'حذف هذه المسودة؟';

  @override
  String get granularDeleted => 'تم حذف المسودة';

  @override
  String get granularDone => 'تم';

  @override
  String get granularDownloadAll => 'تنزيل الكل (zip)';

  @override
  String get granularEndSessions => 'إنهاء الجلسات';

  @override
  String get granularForward => 'مشاركة';

  @override
  String get granularForwardBody =>
      'يستطيع الشخص فتح المستند وقراءته ويصله إشعار. لا يتغير شيء آخر.';

  @override
  String get granularForwardTitle => 'مشاركة هذا المستند';

  @override
  String get granularForwarded => 'تمت المشاركة';

  @override
  String get granularGlassBody =>
      'افتح هذا المستند خارج نطاقك المعتاد. السبب إلزامي ويُسجَّل، ويصل إشعار فوري للرئيس المالي والمدير العام.';

  @override
  String get granularGlassOpen => 'فتح بوصول طارئ';

  @override
  String get granularGlassOpened => 'سُجّل الوصول الطارئ';

  @override
  String get granularGlassTitle => 'وصول طارئ';

  @override
  String get granularNote => 'الرسالة';

  @override
  String get granularOnBehalf => 'إنشاء نيابة عن (اختياري)';

  @override
  String get granularPerson => 'الشخص';

  @override
  String get granularReactivate => 'إعادة تفعيل';

  @override
  String get granularReason => 'السبب';

  @override
  String get granularReasonHint => '10 أحرف على الأقل';

  @override
  String get granularReassign => 'تحويل إلى زميل';

  @override
  String get granularReassignBody =>
      'اختر شخصًا يستطيع العمل على هذه الخطوة. يصله إشعار ويُسجَّل التحويل.';

  @override
  String get granularReassignTitle => 'تحويل هذه الخطوة إلى زميل';

  @override
  String get granularReassigned => 'تم التحويل';

  @override
  String get granularRemind => 'تذكير الحاملين';

  @override
  String granularReminded(Object count) {
    return 'أُرسل التذكير إلى $count أشخاص';
  }

  @override
  String get granularRequestDelegation => 'طلب تفويض';

  @override
  String get granularRequestDelegationBody =>
      'يصل إشعار لمن يستطيع إعداد التفويض. لا يُنشأ شيء حتى ينفذه أحدهم.';

  @override
  String get granularRequested => 'أُرسل الطلب';

  @override
  String get granularResetPassword => 'إعادة تعيين كلمة المرور';

  @override
  String get granularSend => 'إرسال';

  @override
  String get granularSuspend => 'إيقاف';

  @override
  String get granularSuspended => 'موقوف';

  @override
  String get granularTempPasswordNote =>
      'أعطها للشخص الآن. تظهر مرة واحدة فقط.';

  @override
  String get granularTempPasswordTitle => 'كلمة مرور مؤقتة';

  @override
  String get granularTransfer => 'تسليم الورق';

  @override
  String get granularTransferBody =>
      'يصبح الشخص حامل الأصل المسجّل ويصله إشعار.';

  @override
  String get granularTransferTitle => 'تسليم الأصل الورقي';

  @override
  String get granularTransferred => 'تم تسليم الورق';

  @override
  String homeGreeting(Object name) {
    return 'مرحبًا، $name';
  }

  @override
  String get homeNoSubmittedYet =>
      'لم يُقدَّم أي مستند بعد، فلا يوجد معدل إرجاع لعرضه.';

  @override
  String get homeOpen => 'فتح';

  @override
  String get inboxComposer => 'اكتب رسالة';

  @override
  String get inboxEmptyHint =>
      'تبدأ المحادثة عندما يراسلك مدير أو مسؤول، أو عندما تراسل مديرك بخصوص مستند مُرجَع.';

  @override
  String get inboxNew => 'محادثة جديدة';

  @override
  String get inboxNoMessages => 'لا توجد رسائل بعد';

  @override
  String get inboxPick => 'اختر محادثة لقراءتها.';

  @override
  String get inboxSearch => 'ابحث في الأشخاص أو الرسائل';

  @override
  String get inboxSearchPeople => 'ابحث في الأشخاص';

  @override
  String get inboxSend => 'إرسال';

  @override
  String get inboxSubtitle =>
      'رسائل مباشرة مع المديرين والمسؤولين بخصوص مستنداتك.';

  @override
  String inboxUnread(Object count) {
    return '$count غير مقروءة';
  }

  @override
  String get integrationsAttempt => 'المحاولة';

  @override
  String get integrationsBody => 'قالب المحتوى';

  @override
  String integrationsCounts(Object endpoints, Object mappings, Object tokens) {
    return '$endpoints · $tokens · $mappings';
  }

  @override
  String get integrationsDirection => 'الاتجاه';

  @override
  String get integrationsDirectionKindInbound => 'وارد';

  @override
  String get integrationsDirectionKindOutbound => 'صادر';

  @override
  String get integrationsEndpoint => 'العنوان';

  @override
  String integrationsEndpointsOne(Object count) {
    return 'عنوان واحد';
  }

  @override
  String integrationsEndpointsOther(Object count) {
    return '$count عنوان';
  }

  @override
  String get integrationsError => 'الخطأ';

  @override
  String get integrationsEvent => 'الحدث';

  @override
  String get integrationsEventKindChangeStatus => 'يغيّر الحالة';

  @override
  String get integrationsEventKindCreateDocument => 'ينشئ ورقة';

  @override
  String get integrationsEventKindStageApproved => 'اعتُمدت مرحلة';

  @override
  String get integrationsHasSecret => 'السر محفوظ';

  @override
  String get integrationsInbound => 'الوارد من الخارج';

  @override
  String get integrationsIssueToken => 'إصدار رمز';

  @override
  String get integrationsLatency => 'الزمن';

  @override
  String get integrationsList => 'الأنظمة المرتبطة';

  @override
  String get integrationsLog => 'سجل الاتصالات';

  @override
  String get integrationsLogSubtitle =>
      'كل اتصال في الاتجاهين مع الخطأ الحقيقي. ويمكن إعادة إرسال اتصال فاشل.';

  @override
  String integrationsMappingsOne(Object count) {
    return 'تحويل واحد';
  }

  @override
  String integrationsMappingsOther(Object count) {
    return '$count تحويل';
  }

  @override
  String get integrationsMethod => 'الطريقة';

  @override
  String get integrationsNew => 'ربط جديد';

  @override
  String get integrationsNoCalls => 'لا اتصالات بعد.';

  @override
  String get integrationsNode => 'المرحلة التي تُطلقها';

  @override
  String get integrationsNodeAny => 'كل المراحل';

  @override
  String get integrationsNodeHint => 'اتركه فارغاً لتصل كل المراحل.';

  @override
  String get integrationsNone => 'لا يوجد ربط بعد.';

  @override
  String get integrationsOneNode => 'مرحلة واحدة';

  @override
  String get integrationsOutbound => 'الاتصالات الصادرة';

  @override
  String get integrationsReplay => 'إعادة إرسال';

  @override
  String get integrationsReplayed => 'أُعيد إلى قائمة الإرسال';

  @override
  String get integrationsRevoked => 'ملغى';

  @override
  String get integrationsSecret => 'السر';

  @override
  String get integrationsSecretHint => 'يُخزَّن مشفَّراً ولا يُعرض مرة أخرى.';

  @override
  String integrationsStage(Object n) {
    return 'المرحلة $n';
  }

  @override
  String get integrationsStateKindDead => 'توقف';

  @override
  String get integrationsStateKindDelivered => 'وصل';

  @override
  String get integrationsStateKindFailed => 'فشل وسيعاد';

  @override
  String get integrationsStateKindPending => 'في الانتظار';

  @override
  String get integrationsSubtitle =>
      'اربط فلو بالأنظمة المحيطة به. كل ربط إعداد: عنوان، ورمز، وما يتحول إليه ما يصل منه.';

  @override
  String get integrationsTimeout => 'المهلة (مللي ثانية)';

  @override
  String get integrationsTitle => 'الربط مع الأنظمة';

  @override
  String get integrationsTokenHint =>
      'الرمز هو وسيلة التحقق في عنوان الوارد، ويُعرض مرة واحدة.';

  @override
  String get integrationsTokenOnce => 'انسخه الآن، فلن يُعرض مرة أخرى.';

  @override
  String integrationsTokensOne(Object count) {
    return 'رمز واحد';
  }

  @override
  String integrationsTokensOther(Object count) {
    return '$count رمز';
  }

  @override
  String get integrationsUrl => 'العنوان';

  @override
  String get integrationsWhen => 'الوقت';

  @override
  String get linksFrom => 'هذه الورقة صادرة من';

  @override
  String get linksInformational => 'للعلم';

  @override
  String get linksNoNumber => 'بلا رقم بعد';

  @override
  String get linksProduced => 'أوراق صادرة عن هذه الورقة';

  @override
  String get linksRequired => 'مطلوبة';

  @override
  String get linksTitle => 'الأوراق المرتبطة';

  @override
  String get monitoringCurrencyNote =>
      'تُعرض المبالغ لكل عملة على حدة ولا تُجمع عملات مختلفة معًا. الورقة المرفوعة بدون مبلغ تُحسب في عدد الأوراق وتُستبعد من المبالغ.';

  @override
  String get monitoringDecision => 'متوسط القرار';

  @override
  String get monitoringDecisionHint =>
      'متوسط الساعات بين وصول الورقة إلى هذا الشخص وقراره فيها.';

  @override
  String monitoringDecisionHours(Object value) {
    return '$value ساعة';
  }

  @override
  String monitoringDecisionMinutesFew(Object count) {
    return '$count دقائق';
  }

  @override
  String monitoringDecisionMinutesMany(Object count) {
    return '$count دقيقة';
  }

  @override
  String monitoringDecisionMinutesOne(Object count) {
    return 'دقيقة واحدة';
  }

  @override
  String monitoringDecisionMinutesOther(Object count) {
    return '$count دقيقة';
  }

  @override
  String monitoringDecisionMinutesTwo(Object count) {
    return 'دقيقتان';
  }

  @override
  String get monitoringDecisionMinutesZero => 'أقل من دقيقة';

  @override
  String get monitoringDefinitionsTitle => 'ماذا يقيس كل عمود';

  @override
  String get monitoringEmpty => 'لا أوراق لهذه السنة بعد';

  @override
  String get monitoringEmptyHint => 'بعد رفع الأوراق تظهر أرقام كل شخص هنا.';

  @override
  String get monitoringLessThanMinute => 'أقل من دقيقة';

  @override
  String get monitoringNextYear => 'السنة التالية';

  @override
  String get monitoringNoAmount => 'بدون مبلغ';

  @override
  String get monitoringNoDecision => 'لا قرار بعد';

  @override
  String get monitoringOnlyActive =>
      'تظهر فقط من رفع ورقة هذه السنة أو ينتظر قراره في ورقة.';

  @override
  String get monitoringPaid => 'الصرف';

  @override
  String get monitoringPaidHint =>
      'الأوراق التي رفعها هذا الشخص وسجّلت الخزينة دفعها، أي أن المال خرج.';

  @override
  String monitoringPaperCountFew(Object count) {
    return '$count ورقات';
  }

  @override
  String monitoringPaperCountMany(Object count) {
    return '$count ورقة';
  }

  @override
  String monitoringPaperCountOne(Object count) {
    return 'ورقة واحدة';
  }

  @override
  String monitoringPaperCountOther(Object count) {
    return '$count ورقة';
  }

  @override
  String monitoringPaperCountTwo(Object count) {
    return 'ورقتان';
  }

  @override
  String get monitoringPaperCountZero => 'لا أوراق';

  @override
  String get monitoringPerson => 'الشخص';

  @override
  String get monitoringPreviousYear => 'السنة السابقة';

  @override
  String get monitoringPurchasing => 'الشراء';

  @override
  String get monitoringPurchasingHint =>
      'الأوراق التي رفعها هذا الشخص وتنتهي دورتها عند الشراء ووصلت إلى هذه المرحلة أو تجاوزتها.';

  @override
  String get monitoringRaised => 'أوراق مرفوعة';

  @override
  String get monitoringRaisedHint =>
      'الأوراق التي أنشأها هذا الشخص وأرسلها للاعتماد. المسودة لا تُحسب بعد.';

  @override
  String get monitoringSubtitle =>
      'ما رفعه كل شخص وسحبه وصرفه واشتراه، مقروءًا من المستندات نفسها.';

  @override
  String get monitoringTitle => 'متابعة الأشخاص';

  @override
  String get monitoringWaiting => 'بانتظار قراره';

  @override
  String get monitoringWaitingHint => 'الأوراق المنتظرة قرار هذا الشخص الآن.';

  @override
  String get monitoringWithdrawn => 'السحب';

  @override
  String get monitoringWithdrawnHint =>
      'الأوراق التي سحبها هذا الشخص (ألغاها) قبل اعتمادها.';

  @override
  String get navAllDocuments => 'كل المستندات';

  @override
  String get navAutomation => 'الأتمتة';

  @override
  String get navBudgets => 'ميزانية الأقسام';

  @override
  String get navCollapse => 'تبديل القائمة';

  @override
  String get navConfigTransfer => 'ملف الإعدادات';

  @override
  String get navCycles => 'دورات الاعتماد';

  @override
  String get navDashboards => 'لوحات المتابعة';

  @override
  String get navInbox => 'الرسائل';

  @override
  String get navIntegrations => 'الربط مع الأنظمة';

  @override
  String get navMonitoring => 'متابعة الأشخاص';

  @override
  String get navMyActivity => 'نشاطي';

  @override
  String get navMyDocuments => 'مستنداتي';

  @override
  String get navNew => 'جديد';

  @override
  String get navNewDocument => 'مستند جديد';

  @override
  String get navNotificationPrefs => 'تفضيلات الإشعارات';

  @override
  String get navPaperPermissions => 'صلاحيات الأوراق';

  @override
  String get navSearch => 'بحث بالرقم أو الملخص';

  @override
  String get notificationsEmpty => 'لا توجد إشعارات جديدة.';

  @override
  String notificationsEventsAccessGranted(Object types) {
    return 'تم تحديث صلاحيات حسابك. يمكنك إنشاء: $types';
  }

  @override
  String notificationsEventsAccessRequestApproved(Object note) {
    return 'تمت الموافقة على طلب الصلاحيات الخاص بك. $note';
  }

  @override
  String notificationsEventsAccessRequestRejected(Object note) {
    return 'تم رفض طلب الصلاحيات الخاص بك. $note';
  }

  @override
  String notificationsEventsAccessRequestSubmitted(Object sender) {
    return '$sender يطلب صلاحية وصول';
  }

  @override
  String notificationsEventsAnnouncement(Object title) {
    return '$title';
  }

  @override
  String notificationsEventsApproved(Object type) {
    return 'تم اعتماد $type الخاص بك';
  }

  @override
  String notificationsEventsAtPurchasing(Object type) {
    return 'وصل $type الخاص بك إلى المشتريات';
  }

  @override
  String notificationsEventsAwaitingAction(Object type) {
    return '$type في انتظار إجرائك';
  }

  @override
  String notificationsEventsBreakGlass(Object reason) {
    return 'وصول طارئ إلى مستند: $reason';
  }

  @override
  String notificationsEventsCancelled(Object type) {
    return 'تم إلغاء $type الخاص بك';
  }

  @override
  String notificationsEventsCycleCreated(Object name) {
    return 'تمت إضافة دورة الاعتماد $name';
  }

  @override
  String notificationsEventsDelegationRequested(Object from, Object note) {
    return '$from طلب تفويضًا: $note';
  }

  @override
  String notificationsEventsDelegationStarted(Object endsAt) {
    return 'فُوِّضت إليك صلاحية الاعتماد حتى $endsAt';
  }

  @override
  String notificationsEventsDmMessage(Object excerpt, Object sender) {
    return '$sender: $excerpt';
  }

  @override
  String notificationsEventsDocumentCreated(Object number, Object type) {
    return 'مستند جديد $number بدأ مساره';
  }

  @override
  String notificationsEventsDocumentForwarded(Object type) {
    return 'شُورك معك مستند $type';
  }

  @override
  String notificationsEventsDocumentReassigned(Object type) {
    return 'حُوّلت إليك خطوة في $type';
  }

  @override
  String notificationsEventsDraftCreatedForYou(Object type) {
    return 'أُنشئت لك مسودة $type';
  }

  @override
  String notificationsEventsPaid(Object type) {
    return 'تم صرف $type الخاص بك';
  }

  @override
  String get notificationsEventsPaperTransferred => 'أصبحت تحمل أصلًا ورقيًا';

  @override
  String notificationsEventsPurchased(Object type) {
    return 'تم شراء $type الخاص بك';
  }

  @override
  String notificationsEventsResubmitDueSoon(Object due, Object type) {
    return 'مستندك المرتجع $type يجب إرجاعه قبل $due';
  }

  @override
  String notificationsEventsResubmitOverdue(Object due, Object type) {
    return 'مستندك المرتجع $type كان يجب إرجاعه قبل $due وما زال معك';
  }

  @override
  String notificationsEventsReturnToRelay(Object type) {
    return '$type مُرتجع يحتاج تحويلك';
  }

  @override
  String notificationsEventsReturned(Object type) {
    return 'تم إرجاع $type الخاص بك';
  }

  @override
  String notificationsEventsStepEscalated(
    Object hours,
    Object step,
    Object type,
  ) {
    return '$type متوقف عند المرحلة $step منذ $hours ساعة';
  }

  @override
  String notificationsEventsStepReminder(Object hours, Object type) {
    return '$type في انتظارك منذ $hours ساعة';
  }

  @override
  String get notificationsMarkAll => 'تحديد الكل كمقروء';

  @override
  String get notificationsTitle => 'الإشعارات';

  @override
  String get notifprefsEventAccessRequestApproved =>
      'الموافقة على طلب الصلاحيات';

  @override
  String get notifprefsEventAccessRequestRejected => 'رفض طلب الصلاحيات';

  @override
  String get notifprefsEventAccessRequestSubmitted =>
      'طلبات صلاحيات للرد عليها';

  @override
  String get notifprefsEventCycleCreated => 'دورات اعتماد جديدة';

  @override
  String get notifprefsEventDocumentCreated => 'مستندات جديدة على مساري';

  @override
  String get notifprefsEventResubmitDueSoon =>
      'تذكير: موعد إرجاع مستندي المرتجع';

  @override
  String get notifprefsEventResubmitOverdue => 'مستندي المرتجع تجاوز موعده';

  @override
  String paperEditFor(Object name) {
    return 'صلاحيات الأوراق لـ $name';
  }

  @override
  String get paperFactories => 'المصانع';

  @override
  String get paperHint =>
      'الصلاحية تخص الشخص لا الدور: قد يطبع الحساب في مصنع ولا يطبع في الآخر.';

  @override
  String get paperKindPapersCreate => 'إنشاء';

  @override
  String get paperKindPapersPrint => 'طباعة';

  @override
  String get paperKindPapersReceive => 'استلام';

  @override
  String get paperKindPapersSend => 'إرسال';

  @override
  String get paperNoFactory =>
      'امنح الحساب مصنعًا من شاشة الوصول أولًا، ثم حدّد صلاحيات الأوراق من هنا.';

  @override
  String get paperNoUsers => 'لا توجد حسابات بعد.';

  @override
  String get paperPerson => 'الشخص';

  @override
  String get paperRights => 'الصلاحيات';

  @override
  String paperSendFrom(Object code) {
    return 'الإرسال من $code إلى';
  }

  @override
  String get paperSubtitle =>
      'من ينشئ الورقة ويرسلها ويستلمها ويطبعها، مصنعًا مصنعًا. المدير المالي والمدير المالي التنفيذي والمدير العام والمشرف العام.';

  @override
  String get printAmount => 'المبلغ';

  @override
  String get printApprovals => 'الاعتمادات';

  @override
  String get printAt => 'في';

  @override
  String get printBack => 'رجوع إلى الورقة';

  @override
  String get printButton => 'طباعة';

  @override
  String get printCreatedAt => 'تاريخ الإنشاء';

  @override
  String get printCreatedBy => 'أنشأها';

  @override
  String get printDecidedBy => 'اعتمدها';

  @override
  String get printDecision => 'القرار';

  @override
  String get printDecisionKindApproved => 'معتمد';

  @override
  String get printDecisionKindReceived => 'مستلم';

  @override
  String get printDecisionKindReturned => 'مُرتجع';

  @override
  String get printGenerated => 'أُنشئت بواسطة Flow';

  @override
  String get printHard => 'طباعة هذه الصفحة';

  @override
  String get printHardDone => 'أُرسلت إلى الطابعة وسُجّلت';

  @override
  String get printNotAllowed => 'الطباعة غير مسموحة لحسابك في هذا المصنع.';

  @override
  String get printPending => 'معلّق';

  @override
  String get printRecorded => 'كل نسخة تُسحب تُسجَّل باسمك.';

  @override
  String get printRole => 'الدور';

  @override
  String get printSignature => 'التوقيع';

  @override
  String get printSoft => 'نسخة إلكترونية';

  @override
  String get printStage => 'المرحلة';

  @override
  String get printSummary => 'البيان';

  @override
  String get printWhereSet => 'افتح صلاحيات الورق';

  @override
  String get printWhoMayPrint =>
      'حق الطباعة يُمنح لكل شخص ولكل مصنع من شاشة صلاحيات الورق، ويضبطه المدير المالي والمدير المالي التنفيذي والمدير العام والمشرف العام.';

  @override
  String get receiptsBody =>
      'من فتح هذا المستند ومتى. المدير العام والمدير المالي التنفيذي وفريق المالية يرون إيصالات بعضهم.';

  @override
  String get receiptsEmpty => 'لم يفتح أحد من هذه المجموعة المستند بعد.';

  @override
  String receiptsFirst(Object at) {
    return 'أول فتح $at';
  }

  @override
  String receiptsLast(Object at) {
    return 'آخر فتح $at';
  }

  @override
  String get receiptsOpensOne => 'فُتحت مرة واحدة';

  @override
  String receiptsOpensOther(Object count) {
    return 'فُتحت $count مرة';
  }

  @override
  String get receiptsTitle => 'من فتح المستند';

  @override
  String get registerActivationCode => 'كود التفعيل';

  @override
  String get registerActivationCodeHint =>
      'يظهر مرة واحدة في سجلات api عند أول تشغيل.';

  @override
  String get registerCodeWrong => 'كود التفعيل مفقود أو غير صحيح.';

  @override
  String get registerConfirm => 'تأكيد كلمة المرور';

  @override
  String get registerDepartment => 'القسم';

  @override
  String get registerDepartmentPlaceholder => 'اختر قسمك';

  @override
  String get registerDepartmentRequired => 'اختر قسمك';

  @override
  String get registerExists => 'يوجد حساب بهذا البريد بالفعل.';

  @override
  String get registerFactory => 'المصنع';

  @override
  String get registerFactoryPlaceholder => 'اختر المصنع';

  @override
  String get registerFirstAdminNote =>
      'لا يوجد مدير نظام في هذا التنصيب بعد، لذلك تم اختيار الدور «مدير النظام». أدخل رمز الإعداد الذي طبعه الخادم عند أول تشغيل.';

  @override
  String get registerHave => 'لديك حساب؟ سجّل الدخول';

  @override
  String get registerMismatch => 'كلمتا المرور غير متطابقتين.';

  @override
  String get registerNew => 'مستخدم جديد؟ أنشئ حسابًا';

  @override
  String get registerNote =>
      'الحساب الجديد بلا صلاحيات. المدير المالي التنفيذي يمنحك الصلاحيات بعد ذلك.';

  @override
  String get registerPosition => 'المنصب';

  @override
  String get registerPositionRequired => 'أدخل منصبك';

  @override
  String get registerRole => 'الدور';

  @override
  String get registerRoleTaken => 'هذا الدور محجوز للتو. اختر دورًا آخر.';

  @override
  String get registerSubmit => 'إنشاء الحساب';

  @override
  String get registerTitle => 'أنشئ حسابك في Flow';

  @override
  String get registerWeak => 'استخدم 8 أحرف على الأقل.';

  @override
  String get rolesAccountant => 'محاسب';

  @override
  String get rolesAccountsAdmin => 'أدمن الحسابات';

  @override
  String get rolesAccountsManager => 'مدير الحسابات';

  @override
  String get rolesAccountsSupervisor => 'مشرف الحسابات';

  @override
  String get rolesAdministrator => 'المشرف العام';

  @override
  String get rolesCfo => 'المدير المالي التنفيذي';

  @override
  String get rolesDeptManager => 'مدير القسم';

  @override
  String get rolesFactoryManager => 'مدير المصنع';

  @override
  String get rolesFinanceManager => 'المدير المالي';

  @override
  String get rolesGm => 'المدير العام';

  @override
  String get rolesPurchasingManager => 'مدير المشتريات';

  @override
  String get rolesPurchasingOfficer => 'مسؤول مشتريات';

  @override
  String get rolesStandardUser => 'مستخدم';

  @override
  String get rolesSystemAdmin => 'مسؤول النظام';

  @override
  String get rolesTreasuryManager => 'مدير الخزينة';

  @override
  String get rolesTreasuryOfficer => 'مسؤول الخزينة';

  @override
  String get scopeShowingAll => 'تعرض كل المصانع';

  @override
  String scopeShowingFactory(Object factory) {
    return 'تعرض $factory';
  }

  @override
  String get settingsChooseFactory => 'اختر المصنع';

  @override
  String get settingsCreateUserNeeds =>
      'يحتاج اسمًا وبريدًا صحيحًا وكلمة مرور من ٨ أحرف على الأقل ودورًا واحدًا على الأقل.';

  @override
  String get settingsDepartmentManager => 'مدير القسم';

  @override
  String get settingsDepartmentsSubtitle =>
      'لكل قسم مدير، وهو من تصل إليه ورقة القسم في مرحلتها.';

  @override
  String get settingsDepartmentsTitle => 'الأقسام';

  @override
  String get settingsEmail => 'البريد الإلكتروني';

  @override
  String get settingsFactory => 'المصنع';

  @override
  String get settingsNewDepartment => 'قسم جديد';

  @override
  String get settingsNoAccess =>
      'إدارة المصانع للمدير المالي التنفيذي أو المشرف العام فقط.';

  @override
  String get settingsNoAccessUsers =>
      'إدارة المستخدمين وأدوارهم للمدير المالي التنفيذي أو المدير العام أو المشرف العام فقط.';

  @override
  String get settingsNoDepartments => 'لا توجد أقسام بعد';

  @override
  String get settingsNoManagerYet => 'بدون مدير بعد';

  @override
  String get settingsUsersSubtitle => 'حدد المصانع التي يعمل فيها كل شخص.';

  @override
  String get settingsUsersTitle => 'صلاحية المصانع';

  @override
  String get statusAPPROVED => 'معتمد';

  @override
  String get statusATPURCHASING => 'لدى المشتريات';

  @override
  String get statusCANCELLED => 'ملغي';

  @override
  String get statusDRAFT => 'مسودة';

  @override
  String get statusINREVIEW => 'قيد المراجعة';

  @override
  String get statusPAID => 'مدفوع';

  @override
  String get statusRETURNED => 'مُرتجع';

  @override
  String get statusRETURNEDTOADMIN => 'مُرتجع إلى أدمن الحسابات';

  @override
  String get themeHint => 'الشكل اللي بتشوفه في كل الشاشات، ومحفوظ مع حسابك.';

  @override
  String get themeNameLight => 'ستوديو';

  @override
  String get themeNameReference => 'ورق';

  @override
  String get themeNoteLight => 'الشكل الرمادي النضيف اللي التطبيق بدأ بيه.';

  @override
  String get themeNoteReference => 'كريمي وحبر وتركواز، بعناوين سيريف.';

  @override
  String get themeSaved => 'اتحفظ الثيم';

  @override
  String get themeTitle => 'الثيم';

  @override
  String get topbarAllFactories => 'كل المصانع';

  @override
  String get topbarFactory => 'المصنع';

  @override
  String get topbarLanguage => 'تبديل اللغة';

  @override
  String get topbarNotifications => 'الإشعارات';

  @override
  String get topbarSignOut => 'تسجيل الخروج';

  @override
  String trackingAfterGap(Object waited) {
    return 'بعد $waited';
  }

  @override
  String trackingAtStage(Object role, Object step) {
    return 'في المرحلة $step: $role';
  }

  @override
  String get trackingChooseFactory => 'اختار مصنع';

  @override
  String get trackingConfirmReceipt => 'تأكيد الاستلام';

  @override
  String trackingDaysWaitedOne(Object count) {
    return 'يوم واحد';
  }

  @override
  String trackingDaysWaitedOther(Object count) {
    return '$count أيام';
  }

  @override
  String trackingFromFactory(Object code) {
    return 'من $code';
  }

  @override
  String trackingHeldBy(Object names) {
    return 'لدى $names';
  }

  @override
  String trackingHoursWaitedOne(Object count) {
    return 'ساعة واحدة';
  }

  @override
  String trackingHoursWaitedOther(Object count) {
    return '$count ساعات';
  }

  @override
  String get trackingInTransit => 'في الطريق، لسه ما اتستلمتش';

  @override
  String get trackingJustNow => 'الآن';

  @override
  String get trackingKindApproved => 'اعتماد';

  @override
  String get trackingKindArrived => 'وصل إلى المرحلة';

  @override
  String get trackingKindReceived => 'استلام الورقة';

  @override
  String get trackingKindRelay => 'إعادة توجيه';

  @override
  String get trackingKindReturned => 'إرجاع';

  @override
  String get trackingKindSubmit => 'تقديم';

  @override
  String get trackingKindWithdraw => 'سحب';

  @override
  String get trackingMovementNote => 'ملاحظة مع الورقة';

  @override
  String get trackingMovementReceived => 'اتسجل الاستلام';

  @override
  String get trackingMovementSent => 'الورقة في الطريق';

  @override
  String get trackingMovements => 'الورقة بين المصانع';

  @override
  String get trackingNoMovements => 'الورقة لسه ما خرجتش من مصنعها.';

  @override
  String get trackingNobody => 'لا يوجد من يملك الإجراء';

  @override
  String get trackingNumber => 'الرقم';

  @override
  String get trackingPaperEdit => 'تعديل';

  @override
  String get trackingPaperFactory => 'تبع مصنع';

  @override
  String get trackingPaperHolder => 'لدى';

  @override
  String get trackingPaperLocation => 'الورقة عند';

  @override
  String get trackingPaperNone => 'لم يسجّل أحد أين الورقة.';

  @override
  String get trackingPaperRecord => 'تسجيل';

  @override
  String get trackingPaperSaved => 'حُفظ موضع الورقة';

  @override
  String get trackingPaperTitle => 'أين الورقة';

  @override
  String trackingPaperUpdated(Object at, Object name) {
    return 'حدّثه $name · $at';
  }

  @override
  String get trackingPapers => 'المستندات';

  @override
  String get trackingPerson => 'الشخص';

  @override
  String trackingReceivedBy(Object at, Object name) {
    return 'اتستلمت من $name · $at';
  }

  @override
  String get trackingSendPaper => 'ابعت الورقة';

  @override
  String get trackingSendPaperBody =>
      'الورقة بتفضل في الطريق لحد ما حد في المصنع التاني يستلمها ويأكد.';

  @override
  String get trackingSendPaperTitle => 'ابعت الورقة لمصنع تاني';

  @override
  String trackingSentBy(Object at, Object name) {
    return 'اتبعتت من $name · $at';
  }

  @override
  String trackingSinceFor(Object waited) {
    return 'منذ $waited';
  }

  @override
  String get trackingStage => 'المرحلة';

  @override
  String get trackingSummary => 'الملخص';

  @override
  String get trackingToFactory => 'المصنع';

  @override
  String get trackingTrailTitle => 'مسار التسليم';

  @override
  String get trackingWaiting => 'مدة الانتظار';

  @override
  String get trackingWhereNow => 'مكانه الآن';

  @override
  String get workflowsFULL9 => 'اعتماد كامل من تسع مراحل';

  @override
  String get workflowsPR2 => 'طلب شراء بمرحلتين ثم المشتريات';

  @override
  String get paperEdit => 'تحديد الصلاحيات';

  @override
  String get paperNone => 'لا توجد صلاحيات';

  @override
  String get paperSaved => 'تم حفظ صلاحيات الأوراق';

  @override
  String get paperTitle => 'صلاحيات الأوراق';

  @override
  String get attachmentsPickerUnavailable =>
      'هذا الجهاز لم يفتح منتقي الملفات، فلا يمكن اختيار المرفق من هنا. أضفه من الويب.';

  @override
  String accessTopRoleLocked(Object roles) {
    return 'لا تُمنح من هنا: $roles تُطالب عند التسجيل أو يمنحها المشرف العام.';
  }

  @override
  String get adminDescAccess =>
      'أي أوراق وأي مصانع يستخدمها كل حساب، والقسم الذي يُسجَّل تحته.';

  @override
  String get adminDescAccessRequests =>
      'طلبات من أشخاص يحتاجون صلاحيات، في انتظار من يبتّ فيها.';

  @override
  String get adminDescAudit => 'كل تغيير جرى في هذا التنصيب، ومن أجره ومتى.';

  @override
  String get adminDescAutomation =>
      'مسارات تعمل على الورقة من تلقاء نفسها، وسجل كل تشغيل.';

  @override
  String get adminDescConfigTransfer =>
      'إخراج الإعدادات كلها في ملف، أو إدخال ملف إعدادات.';

  @override
  String get adminDescCycles =>
      'مسار الاعتماد لكل ورقة: من يعتمد في كل مرحلة، والفروع.';

  @override
  String get adminDescDelegations => 'من ينوب عن من أثناء غيابه، وإلى متى.';

  @override
  String get adminDescDocTypes =>
      'الأوراق التي يعمل بها المصنع: حقولها ومرفقاتها ومن يستطيع إنشاءها.';

  @override
  String get adminDescFactories => 'المصانع، والأقسام داخل كل مصنع مع مديريها.';

  @override
  String get adminDescIntegrations =>
      'الأنظمة خارج Flow، ونقاط الاتصال التي تناديها، ورموزها، وسجل نداءاتها.';

  @override
  String get adminDescMyActivity => 'أفعالك أنت، دون بقية التنصيب.';

  @override
  String get adminDescPaperPermissions =>
      'من ينشئ الورقة ويرسلها ويستلمها ويطبعها، مصنعًا مصنعًا.';

  @override
  String get adminDescUsers =>
      'الأشخاص الذين لهم حساب هنا، وأدوارهم، وحالة دخولهم.';

  @override
  String get adminSubtitle =>
      'الشاشات التي تُعِدّ هذا التنصيب: الأشخاص وصلاحياتهم، والمصانع، والأوراق التي يعمل بها المصنع، وما يربطه بالأنظمة الأخرى.';

  @override
  String get adminTitle => 'الإدارة';

  @override
  String get detailBranchSideFalse => 'لم يسلك الفرع';

  @override
  String get detailBranchSideTrue => 'سلك الفرع';

  @override
  String get navAdministration => 'الإدارة';

  @override
  String get navGroupAccount => 'حسابك';

  @override
  String get navGroupAdministration => 'الإدارة';

  @override
  String get navGroupInsight => 'المؤشرات';

  @override
  String get navGroupWork => 'العمل';

  @override
  String get printSkipped => 'تم تجاوزها (فرع)';

  @override
  String get cycleBoardNote =>
      'الدورة كما تسير. كل مرحلة وفرعها وإلى أين يؤدي كل جانب — عدّل بطاقة لتغيير صاحبها وفرعها وعدد موافقيها والأوراق التي تصدرها وصلاحيات مرحلتها، ثم احفظ.';

  @override
  String get cycleNeedsSignature => 'يحتاج توقيعًا';

  @override
  String get integrationsEmpty => 'لا توجد اتصالات بعد.';

  @override
  String get integrationsPhoneNote =>
      'الاتصالات وما عبر منها. إضافة نقطة نهاية أو ربط تحتاج الويب، لذا تبقى هناك؛ وإعادة إرسال نداء فاشل تعمل من هنا.';

  @override
  String get integrationsReceived => 'ما وصل ردًّا';

  @override
  String get integrationsSent => 'ما أرسله';

  @override
  String get integrationsStatePending => 'بالانتظار';

  @override
  String get adminDescRules =>
      'كل قاعدة تحدد من يفعل ماذا، ولماذا رُفض شخص، ومن غيّر قاعدة.';

  @override
  String get automationActionAssignStage => 'تعيين حامل المرحلة';

  @override
  String get automationActionCreatePaper => 'إنشاء ورقة';

  @override
  String get automationActionDecide => 'اعتماد أو إرجاع';

  @override
  String get automationActionNotify => 'تبليغ أشخاص';

  @override
  String get automationActionSetField => 'ضبط حقل';

  @override
  String get automationActionStartWorkflow => 'بدء مسار آخر';

  @override
  String get automationActionWebhook => 'نداء نظام خارجي';

  @override
  String get automationAudienceCreator => 'من كتب الورقة';

  @override
  String get automationAudienceOwner => 'من يُبلَّغ عند الفشل';

  @override
  String get automationAudienceRole => 'دور';

  @override
  String get automationAudienceStepHolder => 'من يحمل المرحلة الآن';

  @override
  String get automationAudienceUser => 'شخص واحد';

  @override
  String get automationCanvasActionType => 'ما الذي يفعله';

  @override
  String get automationCanvasAmount => 'المبلغ';

  @override
  String get automationCanvasApprove => 'اعتماد';

  @override
  String get automationCanvasAudience => 'من';

  @override
  String get automationCanvasBody => 'المحتوى';

  @override
  String get automationCanvasBodyAr => 'الرسالة بالعربية';

  @override
  String get automationCanvasBodyEn => 'الرسالة بالإنجليزية';

  @override
  String get automationCanvasComment => 'تعليق (مطلوب عند الإرجاع)';

  @override
  String get automationCanvasConditionOptional =>
      'واختياريًا، فقط عندما يتحقق هذا:';

  @override
  String get automationCanvasCreatedPaper => 'الورقة التي أنشأها';

  @override
  String get automationCanvasDailyAt => 'كل يوم الساعة';

  @override
  String get automationCanvasDecideHint =>
      'يمر بنفس طريق الشخص: الحساب الذي يعمل باسمه المسار يحتاج الإذن، ويُسجَّل القرار، ويقول سجل التدقيق إنه تصرّف بصفة الأتمتة.';

  @override
  String get automationCanvasDecision => 'القرار';

  @override
  String get automationCanvasDocumentType => 'نوع المستند';

  @override
  String get setupCode => 'رمز التهيئة';

  @override
  String get setupCodeHint => 'الرمز الذي طبعه الخادم عند أول تشغيل.';

  @override
  String get codeRequired => 'أدخل رمز التهيئة.';

  @override
  String get adminDoorNote =>
      'هذه الشاشة تنشئ المدير مرة واحدة. بعد ذلك ينشئ المدير كل حساب من داخل النظام.';

  @override
  String get adminExists =>
      'حساب المدير موجود بالفعل. اطلب من المدير أن ينشئ لك حسابًا.';

  @override
  String get regTitle => 'إنشاء حساب المدير';

  @override
  String get regSubmit => 'أنشئ حساب المدير';

  @override
  String get regNote =>
      'الحسابات ينشئها المدير من داخل النظام. هذه الشاشة مرة واحدة، للحساب الذي يصبح أول مدير.';

  @override
  String get newHere => 'تهيئة النظام';

  @override
  String automationCanvasDraftOpen(Object version) {
    return 'الإصدار $version مفتوح كمسودة';
  }

  @override
  String get automationCanvasEveryMinutes => 'كل عدد من الدقائق';

  @override
  String get automationCanvasField => 'الحقل';

  @override
  String get automationCanvasKindAction => 'إجراء';

  @override
  String get automationCanvasKindCondition => 'شرط';

  @override
  String get automationCanvasKindEnd => 'نهاية';

  @override
  String get automationCanvasKindLoop => 'تكرار';

  @override
  String get automationCanvasKindTrigger => 'مُشغِّل';

  @override
  String get automationCanvasKindWait => 'انتظار';

  @override
  String get automationCanvasKindHintAction =>
      'شيء واحد يفعله التشغيل: إنشاء ورقة، ضبط حقل، تعيين مرحلة، اعتماد أو إرجاع، نداء نظام خارجي، أو تبليغ أشخاص.';

  @override
  String get automationCanvasKindHintCondition =>
      'مخرجان: الجهة التي تُسلك عند التحقق، والجهة التي تُسلك عند عدمه.';

  @override
  String get automationCanvasKindHintEnd => 'حيث ينتهي المسار.';

  @override
  String get automationCanvasKindHintLoop =>
      'يكرر البطاقات في جسمه، بحد أقصى العدد المضبوط على البطاقة.';

  @override
  String get automationCanvasKindHintTrigger =>
      'واحد لكل مسار. يحدد متى يبدأ التشغيل.';

  @override
  String get automationCanvasKindHintWait =>
      'يتوقف التشغيل هنا ويكمل عند حلول الوقت، حتى بعد إعادة التشغيل.';

  @override
  String get automationCanvasLabelAr => 'اسم البطاقة بالعربية';

  @override
  String get automationCanvasLabelEn => 'اسم البطاقة بالإنجليزية';

  @override
  String get automationCanvasLoopHint =>
      'بطاقة التكرار هي الحد. اربط آخر بطاقة في الجسم بها، واربط بطاقة التكرار بما يحدث بعدها.';

  @override
  String get automationCanvasLoopItems => 'القائمة المكرَّرة';

  @override
  String get automationCanvasLoopItemsHint =>
      'اكتب مسار الحقل الذي يتكرّر عليه، مثل مسار حقل الورقة';

  @override
  String get automationCanvasLoopMax => 'أقصى عدد للتكرار';

  @override
  String get automationCanvasMethod => 'الطريقة';

  @override
  String get automationCanvasMinutes => 'الدقائق';

  @override
  String get automationCanvasNeedsAttention => 'يحتاج مراجعة';

  @override
  String get automationCanvasNeverPublished => 'لم يُنشر';

  @override
  String automationCanvasOnVersion(Object version) {
    return 'يعمل على الإصدار $version';
  }

  @override
  String get automationCanvasPublish => 'نشر';

  @override
  String automationCanvasPublishedVersion(Object version) {
    return 'نُشر كالإصدار $version';
  }

  @override
  String get automationCanvasRefusals => 'لماذا لا يعمل بعد';

  @override
  String automationCanvasRefusedCount(Object count) {
    return '$count رفض';
  }

  @override
  String get automationCanvasReturn => 'إرجاع';

  @override
  String get automationCanvasRole => 'الدور';

  @override
  String get automationCanvasRoleHint =>
      'الدور الذي يستلم أول حامله في المصنع هذه المرحلة.';

  @override
  String get automationCanvasSaveDraft => 'حفظ كمسودة';

  @override
  String get automationCanvasScheduleKind => 'كل كم';

  @override
  String get automationCanvasStatuses => 'الحالات المحتسبة';

  @override
  String get automationCanvasStatusesHint =>
      'أكواد حالات أنواع مستنداتك، مفصولة بفاصلة. النشر يرفض كودًا غير موجود.';

  @override
  String get automationCanvasSubjectAr => 'العنوان بالعربية';

  @override
  String get automationCanvasSubjectEn => 'العنوان بالإنجليزية';

  @override
  String get automationCanvasSubmitIt => 'أرسلها في نفس الخطوة';

  @override
  String get automationCanvasSubtitle =>
      'المُشغِّل، والشروط التي يفحصها، وما يفعله. اسحب البطاقات واربطها، والأسهم تُظهر اتجاه سير التشغيل.';

  @override
  String get automationCanvasSummary => 'الملخص';

  @override
  String get automationCanvasTarget => 'أي ورقة';

  @override
  String get automationCanvasTemplateHint =>
      'استخدم «paper.amount» أو «paper.field.key» لقراءة الورقة.';

  @override
  String get automationCanvasTime => 'الوقت (سس:دد)';

  @override
  String get automationCanvasTimeout => 'المهلة بالمللي ثانية';

  @override
  String get automationCanvasTriggerPaper => 'الورقة التي بدأت التشغيل';

  @override
  String get automationCanvasTriggerType => 'ما الذي يبدأه';

  @override
  String get automationCanvasUrl => 'الرابط';

  @override
  String get automationCanvasValue => 'القيمة';

  @override
  String get automationCanvasValuesHint =>
      'قيم الورقة الجديدة. أي شيء بين «قوسين» يُقرأ من المُشغِّل.';

  @override
  String automationCanvasWaitAt(Object braces) {
    return 'حتى (تاريخ، أو شيء بين «قوسين»)';
  }

  @override
  String get automationCanvasWaitDuration => 'مدة زمنية';

  @override
  String get automationCanvasWaitKind => 'الانتظار';

  @override
  String get automationCanvasWaitSeconds => 'الثواني';

  @override
  String get automationCanvasWaitUntil => 'حتى وقت محدد';

  @override
  String get automationCanvasWholeWorkflow => 'المسار';

  @override
  String get automationCanvasWorkflowId => 'معرّف المسار';

  @override
  String get automationCanvasWorkflowIdHint =>
      'معرّف مسار آخر يبدأه هذا المسار.';

  @override
  String get automationCompareContains => 'يحتوي';

  @override
  String get automationCompareEmpty => 'فارغ';

  @override
  String get automationCompareEq => 'يساوي';

  @override
  String get automationCompareGt => 'أكبر من';

  @override
  String get automationCompareGte => 'على الأقل';

  @override
  String get automationCompareIn => 'من ضمن';

  @override
  String get automationCompareLt => 'أقل من';

  @override
  String get automationCompareLte => 'على الأكثر';

  @override
  String get automationCompareNeq => 'لا يساوي';

  @override
  String get automationCompareNotEmpty => 'غير فارغ';

  @override
  String automationFieldOwnField(Object name) {
    return 'حقل: $name';
  }

  @override
  String get automationFieldPaperAmount => 'المبلغ';

  @override
  String get automationFieldPaperCurrency => 'العملة';

  @override
  String get automationFieldPaperNumber => 'رقم الورقة';

  @override
  String get automationFieldPaperStatus => 'الحالة';

  @override
  String get automationFieldPaperStep => 'رقم المرحلة';

  @override
  String get automationFieldPaperSummary => 'الملخص';

  @override
  String get automationFieldPaperTypeCode => 'نوع المستند';

  @override
  String get automationNodeKindAction => 'ينفّذ';

  @override
  String get automationNodeKindCondition => 'يتحقّق';

  @override
  String get automationNodeKindEnd => 'ينتهي';

  @override
  String get automationNodeKindLoop => 'يكرّر';

  @override
  String get automationNodeKindTrigger => 'يبدأ';

  @override
  String get automationNodeKindWait => 'ينتظر';

  @override
  String get automationRunStatusCancelled => 'أُوقف';

  @override
  String get automationRunStatusFailed => 'فشل';

  @override
  String get automationRunStatusQueued => 'في الطابور';

  @override
  String get automationRunStatusRunning => 'جارٍ';

  @override
  String get automationRunStatusSucceeded => 'نجح';

  @override
  String get automationRunStatusWaiting => 'منتظر';

  @override
  String get automationRunsActsAs => 'تعمل باسم';

  @override
  String get automationRunsAnyStatus => 'أي حالة';

  @override
  String get automationRunsAnyWorkflow => 'أي مسار';

  @override
  String get automationRunsCancel => 'أوقف هذا التشغيل';

  @override
  String get automationRunsCancelled => 'أُوقف التشغيل.';

  @override
  String get automationRunsColumnsAttempt => 'المحاولة';

  @override
  String get automationRunsColumnsBack => 'عاد (الردّ الخام)';

  @override
  String get automationRunsColumnsError => 'الخطأ';

  @override
  String get automationRunsColumnsEvent => 'الحدث';

  @override
  String get automationRunsColumnsKind => 'النوع';

  @override
  String get automationRunsColumnsNode => 'الخطوة';

  @override
  String get automationRunsColumnsPaper => 'الورقة';

  @override
  String get automationRunsColumnsSent => 'أرسلت';

  @override
  String get automationRunsColumnsStarted => 'بدأ';

  @override
  String get automationRunsColumnsTook => 'استغرق';

  @override
  String get automationRunsColumnsWhy => 'السبب';

  @override
  String get automationRunsColumnsWorkflow => 'المسار';

  @override
  String get automationRunsDetailTitle => 'التشغيل';

  @override
  String get automationRunsDidNothing => 'لم تُرسل شيئًا';

  @override
  String get automationRunsDidRaisePaper => 'أنشأت ورقة';

  @override
  String get automationRunsDidStart => 'بدأت التشغيلة';

  @override
  String automationRunsDidWait(Object until) {
    return 'انتظرت حتى $until';
  }

  @override
  String get automationRunsDidWaitShort => 'انتظرت';

  @override
  String get automationRunsDraftPaper => 'ورقة مسوّدة';

  @override
  String automationRunsDurationMinutes(Object value) {
    return '$value د';
  }

  @override
  String automationRunsDurationMs(Object value) {
    return '$value م.ث';
  }

  @override
  String automationRunsDurationSeconds(Object value) {
    return '$value ث';
  }

  @override
  String get automationRunsEmpty => 'لم يجرِ أي تشغيل بعد.';

  @override
  String automationRunsLeftOut(Object fields) {
    return 'لم يُرسل: $fields';
  }

  @override
  String get automationRunsLeftOutHint =>
      'هذا الحقل لم يكن في الطلب لأن قاعدة تحجبه عن الحساب الذي تعمل باسمه الأتمتة، أو لأن التشغيلة لم تحمله. الخطوة نُفِّذت مع ذلك.';

  @override
  String get automationRunsNoSteps => 'لم تُنفَّذ أي خطوة بعد.';

  @override
  String get automationRunsNodeGone => 'خطوة لم تعد على اللوحة';

  @override
  String get automationRunsOpen => 'افتح';

  @override
  String automationRunsPapersRaised(Object count) {
    return '$count أوراق';
  }

  @override
  String get automationRunsReasonUnknown => 'لم يذكر المحرّك السبب.';

  @override
  String get automationRunsReplay => 'أعد المحاولة';

  @override
  String get automationRunsReplayed => 'أُعيدت الخطوة إلى الطابور.';

  @override
  String get automationRunsStep => 'الخطوة';

  @override
  String get automationRunsSubtitle =>
      'ما فعلته الأتمتة فعلًا: كل تشغيل، والخطوة التي فشلت ولماذا، وما يمكن عمله بشأنها.';

  @override
  String get automationRunsVerdictCancelled => 'أُلغيت. لن ينفَّذ شيء آخر.';

  @override
  String automationRunsVerdictCancelledBy(Object name) {
    return 'ألغاها $name. لن ينفَّذ شيء آخر.';
  }

  @override
  String automationRunsVerdictFailed(Object where) {
    return 'توقفت عند $where';
  }

  @override
  String get automationRunsVerdictReplay =>
      'أعد تشغيل هذه الخطوة للمحاولة مرة أخرى.';

  @override
  String get automationRunsVerdictRunning => 'تعمل الآن.';

  @override
  String get automationRunsVerdictSucceeded =>
      'انتهت. لا شيء ينتظر هذه التشغيلة.';

  @override
  String automationRunsVerdictWaiting(Object where) {
    return 'تنتظر عند $where';
  }

  @override
  String automationRunsVerdictWaitingUntil(Object until) {
    return 'حتى $until.';
  }

  @override
  String get automationRunsWorkflowGone => 'سير عمل لم يعد موجودًا';

  @override
  String get automationStepStatusCancelled => 'أُوقف';

  @override
  String get automationStepStatusDead => 'متعطّل';

  @override
  String get automationStepStatusFailed => 'فشل';

  @override
  String get automationStepStatusPending => 'في الانتظار';

  @override
  String get automationStepStatusRunning => 'جارٍ';

  @override
  String get automationStepStatusSkipped => 'تم تجاوزه';

  @override
  String get automationStepStatusSucceeded => 'نجح';

  @override
  String get automationStepStatusWaiting => 'منتظر';

  @override
  String get automationTabsBoard => 'اللوحة';

  @override
  String get automationTabsRuns => 'التشغيلات';

  @override
  String get automationTabsWorkflows => 'مسارات الأتمتة';

  @override
  String get automationTriggerKindDeadlinePassed => 'انتهاء مهلة';

  @override
  String get automationTriggerKindFieldChanged => 'تغيّر حقل';

  @override
  String get automationTriggerKindPaperCreated => 'إنشاء ورقة';

  @override
  String get automationTriggerKindPaperStatus => 'وصول الورقة إلى حالة';

  @override
  String get automationTriggerKindPaperSubmitted => 'إرسال ورقة';

  @override
  String get automationTriggerKindSchedule => 'موعد مجدول';

  @override
  String get automationTriggerKindStageApproved => 'اعتماد مرحلة';

  @override
  String get automationTriggerKindStageReturned => 'إرجاع مرحلة';

  @override
  String get automationTriggerKindWebhook => 'وصول نداء خارجي';

  @override
  String get automationWorkflowsActingAccount => 'يعمل باسم';

  @override
  String get automationWorkflowsActingHint =>
      'يعمل المسار باسم هذا الحساب. كل صلاحية وحق ورقي وإذن يملكه هذا الحساب ينطبق عليه، ولا شيء أكثر.';

  @override
  String get automationWorkflowsAllFactories => 'كل المصانع';

  @override
  String get automationWorkflowsArchive => 'أرشفة';

  @override
  String get automationWorkflowsArchived => 'تمت أرشفة المسار';

  @override
  String get automationWorkflowsCreate => 'إنشاء';

  @override
  String get automationWorkflowsEmpty => 'لا يوجد مسار أتمتة بعد';

  @override
  String get automationWorkflowsEmptyBody =>
      'المسار يبدأ بمُشغِّل - إرسال ورقة، اعتماد مرحلة، نداء خارجي، أو موعد - ثم يفعل شيئًا: ينشئ ورقة، يضبط حقلًا، يعيّن مرحلة، يعتمد أو يُرجع بنفس طريق الشخص، ينادي نظامًا خارجيًا، أو يُبلّغ أشخاصًا. أنشئ مسارًا بالأسفل ثم ابنه على اللوحة.';

  @override
  String get automationWorkflowsFactory => 'المصنع';

  @override
  String automationWorkflowsFailedCount(Object count) {
    return '$count فشل';
  }

  @override
  String get automationWorkflowsHealth => 'الجاهزية';

  @override
  String get automationWorkflowsHealthy => 'جاهز';

  @override
  String get automationWorkflowsName => 'المسار';

  @override
  String get automationWorkflowsNameAr => 'الاسم بالعربية';

  @override
  String get automationWorkflowsNameEn => 'الاسم بالإنجليزية';

  @override
  String get automationWorkflowsNeverPublished => 'لم يُنشر';

  @override
  String get automationWorkflowsNew => 'مسار أتمتة جديد';

  @override
  String get automationWorkflowsOpen => 'فتح';

  @override
  String automationWorkflowsOverviewDead(Object count) {
    return '$count خطوة استسلمت';
  }

  @override
  String automationWorkflowsOverviewLive(Object count) {
    return '$count يعمل';
  }

  @override
  String automationWorkflowsOverviewRuns(Object count) {
    return '$count تشغيل اليوم';
  }

  @override
  String automationWorkflowsOverviewWorkflows(Object count) {
    return '$count مسار';
  }

  @override
  String get automationWorkflowsOwner => 'من يُبلَّغ عند الفشل';

  @override
  String get automationWorkflowsPause => 'إيقاف مؤقت';

  @override
  String get automationWorkflowsPaused => 'تم إيقاف المسار مؤقتًا';

  @override
  String get automationWorkflowsPublish => 'نشر';

  @override
  String get automationWorkflowsPublished => 'تم نشر المسار';

  @override
  String get automationWorkflowsResume => 'استئناف';

  @override
  String get automationWorkflowsResumed => 'تم استئناف المسار';

  @override
  String get automationWorkflowsRuns24h => 'تشغيلات اليوم';

  @override
  String get automationWorkflowsStateDraft => 'مسودة';

  @override
  String get automationWorkflowsStateLive => 'يعمل';

  @override
  String get automationWorkflowsStatePaused => 'موقوف';

  @override
  String get automationWorkflowsSubtitle =>
      'ما يعمل من تلقاء نفسه: مُشغِّل واحد، والشروط التي يفحصها، وما يفعله. المسار إعدادات لا كود، ولا شيء عن أنواع مستنداتك مكتوب فيه.';

  @override
  String get automationWorkflowsTitle => 'مسارات الأتمتة';

  @override
  String get automationWorkflowsTrigger => 'المُشغِّل';

  @override
  String get automationWorkflowsVersion => 'الإصدار';

  @override
  String get commonBack => 'رجوع';

  @override
  String get commonEdit => 'تعديل';

  @override
  String get detailOrAnyoneGranted => '، أو أي شخص مُنح هذه المرحلة';

  @override
  String get errorsDetailAccountUnknown => 'حساب يذكره هذا المسار غير موجود.';

  @override
  String get errorsDetailActingAccountNotAllowed =>
      'الحساب الذي يعمل باسمه هذا المسار لم يعد يملك ما تحتاجه هذه الخطوة. امنحه إياه، أو وجّه المسار إلى حساب آخر.';

  @override
  String get errorsDetailActingAccountUnavailable =>
      'الحساب الذي يعمل باسمه هذا المسار معطّل أو موقوف أو مطالب بتغيير كلمة مروره، لذلك توقفت الخطوة.';

  @override
  String get errorsDetailActionUnknown =>
      'بطاقة مضبوطة على فعل غير مكتمل الإعداد.';

  @override
  String get errorsDetailAssignmentRefused =>
      'لم تُعيَّن المرحلة: الحساب الذي يعمل باسمه المسار لا يستطيع تسليمها، أو هذا الشخص لا يستطيع حملها.';

  @override
  String get errorsDetailAttemptExhausted =>
      'فشلت كل المحاولات، فاستسلمت الخطوة.';

  @override
  String get errorsDetailAutomationReadRefused =>
      'الحساب الذي تعمل باسمه هذه الأتمتة لا يملك قراءة هذه الورقة عبر الأتمتة، فلم تُنفَّذ الخطوة.';

  @override
  String get errorsDetailBranchIncomplete =>
      'الشرط يحتاج المخرجين: الجهة عند التحقق والجهة عند عدمه.';

  @override
  String get errorsDetailConditionNotMet => 'الشرط لم يتحقق، فلم يُفعل شيء.';

  @override
  String get errorsDetailDefinitionInvalid =>
      'هذا المسار ليس شكلًا يستطيع المحرّك تشغيله. راجع البطاقات والروابط بينها.';

  @override
  String get errorsDetailEdgeInvalid =>
      'رابط في هذا المسار غير صالح: لا يشير إلى شيء، أو يعود على نفسه، أو يُغلق دائرة.';

  @override
  String get errorsDetailEventWriteFailed =>
      'تعذّر تسجيل الحدث الذي تتبعه هذه التشغيلة، فلم تبدأ.';

  @override
  String get errorsDetailFieldUnknown =>
      'حقل يذكره هذا المسار لا يتبع نوع المستند الذي يستخدمه.';

  @override
  String get errorsDetailForbidden =>
      'هذا الحق لا يُمنح من هنا: هو للرئيس المالي أو المدير العام أو مسؤول النظام، ولا يمنحه إلا من يملكه.';

  @override
  String get errorsDetailInternalError =>
      'حدث فشل داخل المحرّك. الخطأ في السجل.';

  @override
  String get errorsDetailLoopLimitReached =>
      'القائمة أطول مما يسمح به التكرار.';

  @override
  String get errorsDetailLoopNested => 'لا يمكن وضع تكرار داخل تكرار آخر.';

  @override
  String get errorsDetailLoopUnbounded =>
      'التكرار يحتاج جسمًا ومخرجًا وطريقًا للعودة إلى نفسه، حتى يكون عدد تكراره محدودًا.';

  @override
  String get errorsDetailNodeUnknown =>
      'بطاقة في هذا المسار ليست من نوع يعرفه المحرّك.';

  @override
  String get errorsDetailNodeUnreachable =>
      'بطاقة لا يمكن الوصول إليها من المُشغِّل، فلن يشغّلها شيء.';

  @override
  String get errorsDetailNotificationRefused => 'لم يُوجد أحد لإبلاغه.';

  @override
  String get errorsDetailOutboundHttpError => 'النظام الخارجي أجاب بخطأ.';

  @override
  String get errorsDetailOutboundNetworkError =>
      'تعذّر الوصول إلى النظام الخارجي.';

  @override
  String get errorsDetailOutboundTimeout =>
      'النظام الخارجي لم يجب في الوقت المحدد.';

  @override
  String get errorsDetailPaperCreateRefused =>
      'لم تُنشأ الورقة: الحساب الذي يعمل باسمه المسار غير مسموح له بإنشائها.';

  @override
  String get errorsDetailPaperNotDecidable =>
      'الورقة ليست في مرحلة قابلة للبت فيها.';

  @override
  String get errorsDetailPaperNotFound =>
      'الورقة التي تعمل عليها هذه الخطوة غير موجودة.';

  @override
  String get errorsDetailPayloadInvalid => 'المحتوى ليس ما يتوقعه هذا الطرف.';

  @override
  String get errorsDetailPayloadTooLarge =>
      'المحتوى أكبر مما يقبله هذا التنصيب.';

  @override
  String get errorsDetailRateLimited =>
      'نداءات كثيرة على هذا الرمز؛ أعد المحاولة بعد دقيقة.';

  @override
  String get errorsDetailRecursionLimit =>
      'هذا سيبدأ مسارات متداخلة أكثر من المسموح.';

  @override
  String get errorsDetailRoleUnknown => 'دور يذكره هذا المسار غير موجود.';

  @override
  String get errorsDetailRunCancelled => 'أوقف شخص هذا التشغيل.';

  @override
  String get errorsDetailStageUnknown =>
      'مرحلة يذكرها هذا المسار لا تتبع الدورة.';

  @override
  String get errorsDetailStaleLeaseRecovered =>
      'العملية التي كانت تحمل هذه الخطوة توقفت؛ أُعيد أخذ الخطوة وتشغيلها.';

  @override
  String get errorsDetailStatusUnknown =>
      'حالة يذكرها هذا المسار لا تتبع نوع المستند.';

  @override
  String get errorsDetailStepNotOpen => 'لا توجد مرحلة مفتوحة على الورقة.';

  @override
  String errorsDetailTemplatePathUnknown(Object braces) {
    return 'شيء بين «قوسين» يشير إلى قيمة غير موجودة.';
  }

  @override
  String get errorsDetailTimeoutOutOfRange => 'المهلة خارج ما يسمح به المحرّك.';

  @override
  String get errorsDetailTokenUnknown => 'رمز النداء هذا ليس من رموزنا.';

  @override
  String get errorsDetailTriggerDuplicate => 'للمسار مُشغِّل واحد، لا اثنان.';

  @override
  String get errorsDetailTriggerMissing => 'المسار يحتاج مُشغِّلًا واحدًا.';

  @override
  String get errorsDetailTriggerUnknown => 'المُشغِّل ينقصه شيء يحتاجه.';

  @override
  String get errorsDetailTypeUnknown => 'نوع مستند يذكره هذا المسار غير موجود.';

  @override
  String get errorsDetailUrlInvalid => 'العنوان ليس رابطًا صالحًا.';

  @override
  String get errorsDetailVersionNotPublished =>
      'لا يوجد إصدار منشور لهذا المسار ليعمل.';

  @override
  String get errorsDetailWaitTooLong => 'الانتظار أطول مما يسمح به المحرّك.';

  @override
  String get errorsDetailWebhookNotForThisWorkflow =>
      'هذا النداء يخص مسار أتمتة آخر، فلم يبدأ هذا المسار.';

  @override
  String get errorsDetailWorkflowArchived => 'هذا المسار مؤرشف.';

  @override
  String get errorsDetailWorkflowUnknown =>
      'المسار الذي تبدأه هذه البطاقة غير موجود.';

  @override
  String get integrationsStateFailed => 'فشل';

  @override
  String get integrationsStateOk => 'أُرسل';

  @override
  String get navRules => 'القواعد';

  @override
  String get rulesChoose => 'اختر';

  @override
  String get rulesCodeLabel => 'رمز القاعدة';

  @override
  String get rulesColumnAction => 'الإجراء';

  @override
  String get rulesColumnEffect => 'الأثر';

  @override
  String get rulesColumnExpires => 'ينتهي';

  @override
  String get rulesColumnOrigin => 'مصدرها';

  @override
  String get rulesColumnPriority => 'الترتيب';

  @override
  String get rulesColumnResource => 'على ماذا';

  @override
  String get rulesColumnSubject => 'من';

  @override
  String get rulesColumnWhen => 'متى';

  @override
  String get rulesConditionAdd => 'أضف شرطًا';

  @override
  String get rulesConditionAll => 'كلها';

  @override
  String get rulesConditionAny => 'أي منها';

  @override
  String get rulesConditionFact => 'ما يُقرأ';

  @override
  String get rulesConditionIntro =>
      'القاعدة بدون شرط تنطبق على كل مستند. الشرط يجعلها عن هذا المستند: مبلغه، نوعه، قسمه، حالته، المرحلة، أو الشخص.';

  @override
  String get rulesConditionListHint => 'افصل القيم بفاصلة';

  @override
  String get rulesConditionMode => 'المطابقة';

  @override
  String get rulesConditionOp => 'مقارنًا بـ';

  @override
  String get rulesConditionRemove => 'احذف';

  @override
  String get rulesConditionTitle => 'متى تنطبق';

  @override
  String get rulesConditionValue => 'القيمة';

  @override
  String get rulesDeleted => 'تم حذف القاعدة';

  @override
  String get rulesEdit => 'تعديل القاعدة';

  @override
  String get rulesEffectAllow => 'سماح';

  @override
  String get rulesEffectDeny => 'منع';

  @override
  String get rulesEffectHardDeny => 'منع قاطع';

  @override
  String get rulesFactNow => 'الوقت الآن';

  @override
  String get rulesFactPaperAmount => 'المبلغ';

  @override
  String get rulesFactPaperCreator => 'من أنشأه';

  @override
  String get rulesFactPaperDepartment => 'قسم المستند';

  @override
  String get rulesFactPaperFactory => 'مصنع المستند';

  @override
  String get rulesFactPaperStatus => 'الحالة';

  @override
  String get rulesFactPaperStep => 'المرحلة';

  @override
  String get rulesFactPaperType => 'نوع المستند';

  @override
  String get rulesFactPersonDepartment => 'قسمه';

  @override
  String get rulesFactPersonFactory => 'مصنعه';

  @override
  String get rulesFactPersonId => 'الشخص';

  @override
  String get rulesFactPersonRole => 'دوره';

  @override
  String get rulesFieldAction => 'الإجراء';

  @override
  String get rulesFieldDenyIsFinal =>
      'المنع هنا لا يمكن تجاوزه بأي قاعدة وعلى أي مستوى. وهو أقوى ما يمكن كتابته.';

  @override
  String get rulesFieldDepartment => 'القسم';

  @override
  String get rulesFieldEffect => 'سماح أو منع';

  @override
  String get rulesFieldExpiry => 'ينتهي في (اختياري)';

  @override
  String get rulesFieldFactory => 'المصنع';

  @override
  String get rulesFieldFieldName => 'مفتاح الحقل';

  @override
  String get rulesFieldFrom => 'من مصنع';

  @override
  String get rulesFieldHardDeny => 'منع قاطع: لا يمكن تجاوزه لأي شخص';

  @override
  String get rulesFieldHardDenyHint =>
      'المنع القاطع يُفحص أولًا. لا قاعدة على شخص تتجاوزه، والشاشة تعرضه كنوع مختلف من الصفوف.';

  @override
  String get rulesFieldNote => 'ملاحظة';

  @override
  String get rulesFieldPaperId => 'رقم المستند';

  @override
  String get rulesFieldPerson => 'الشخص';

  @override
  String get rulesFieldPriority => 'الترتيب بين القواعد المتساوية';

  @override
  String get rulesFieldResource => 'ماذا تغطي';

  @override
  String get rulesFieldRole => 'الدور';

  @override
  String get rulesFieldSoftDeny =>
      'امنع هذه القاعدة فقط من منح أي شيء: يمكن لقاعدة أكثر تحديدًا أن تسمح به';

  @override
  String get rulesFieldSoftDenyHint =>
      'هذا نوع ضعيف من المنع. يقول \"هذه القاعدة لا تمنح شيئًا\" وليس \"لا أحد يستطيع فعل هذا\"، لذلك يمكن لقاعدة على شخص أو مرحلة أن تسمح به.';

  @override
  String get rulesFieldStage => 'مرحلة من دورة';

  @override
  String get rulesFieldSubject => 'عن من القاعدة';

  @override
  String get rulesFieldTo => 'إلى مصنع';

  @override
  String get rulesFieldType => 'نوع المستند';

  @override
  String get rulesGeneratedShown => 'أخفِ القواعد التي تكتبها شاشة الصلاحيات';

  @override
  String rulesGeneratedToggle(Object count) {
    return 'اعرض $count قاعدة تكتبها شاشة الصلاحيات';
  }

  @override
  String rulesHistoryBy(Object name, Object when) {
    return 'بواسطة $name في $when';
  }

  @override
  String rulesHistoryChangedWords(Object after, Object before) {
    return 'تغيّرت من \"$before\" إلى \"$after\"';
  }

  @override
  String get rulesHistoryCreate => 'أُنشئت';

  @override
  String rulesHistoryCreatedWords(Object sentence) {
    return 'أُنشئت: $sentence';
  }

  @override
  String get rulesHistoryDelete => 'حُذفت';

  @override
  String get rulesHistoryEmpty => 'لم تتغير أي قاعدة بعد';

  @override
  String get rulesHistoryIntro => 'كل تغيير على قاعدة، بمن غيّرها ومتى.';

  @override
  String rulesHistoryRemovedWords(Object sentence) {
    return 'أُزيلت: $sentence';
  }

  @override
  String get rulesHistoryTitle => 'سجل التغييرات';

  @override
  String get rulesHistoryUpdate => 'تغيرت';

  @override
  String get rulesIntro => 'كل تحقق في Flow يقرأ قاعدة. لا شيء يمر بدون قاعدة.';

  @override
  String get rulesListTitle => 'القواعد';

  @override
  String get rulesManualOnly =>
      'تُعرض القواعد المكتوبة هنا. لا شيء مكتوب يدويًا بعد.';

  @override
  String get rulesNever => 'لا ينتهي';

  @override
  String get rulesNew => 'قاعدة جديدة';

  @override
  String get rulesOpEq => 'يساوي';

  @override
  String get rulesOpGt => 'أكثر من';

  @override
  String get rulesOpGte => 'على الأقل';

  @override
  String get rulesOpIn => 'واحد من';

  @override
  String get rulesOpIsNull => 'فارغ';

  @override
  String get rulesOpLt => 'أقل من';

  @override
  String get rulesOpLte => 'على الأكثر';

  @override
  String get rulesOpNeq => 'لا يساوي';

  @override
  String get rulesOpNotIn => 'ليس أيًا من';

  @override
  String get rulesOpNotNull => 'غير فارغ';

  @override
  String get rulesOriginGenerated => 'شاشة الصلاحيات';

  @override
  String get rulesOriginManual => 'شاشة القواعد';

  @override
  String get rulesResourceDepartment => 'قسم واحد';

  @override
  String get rulesResourceDocumentType => 'نوع مستند';

  @override
  String get rulesResourceFactory => 'مصنع واحد';

  @override
  String get rulesResourceField => 'حقل واحد';

  @override
  String get rulesResourceGlobal => 'كل شيء';

  @override
  String get rulesResourceOwnDepartment => 'قسمهم';

  @override
  String get rulesResourceOwnFactories => 'مصانعهم';

  @override
  String get rulesResourcePaper => 'مستند واحد';

  @override
  String get rulesResourceReport => 'تقرير';

  @override
  String get rulesResourceRoute => 'مسار بين مصنعين';

  @override
  String get rulesResourceScreen => 'شاشة';

  @override
  String get rulesResourceStep => 'مرحلة من دورة';

  @override
  String get rulesResourceWordAReport => 'تقرير';

  @override
  String get rulesResourceWordAScreen => 'شاشة';

  @override
  String get rulesResourceWordEverything => 'كل شيء';

  @override
  String get rulesResourceWordOneDepartment => 'قسم واحد';

  @override
  String get rulesResourceWordOneFactory => 'مصنع واحد';

  @override
  String rulesResourceWordOneField(Object name) {
    return 'الحقل $name';
  }

  @override
  String get rulesResourceWordOnePaper => 'مستند واحد';

  @override
  String get rulesResourceWordOwnDepartment => 'قسمهم';

  @override
  String get rulesResourceWordOwnFactories => 'مصانعهم';

  @override
  String rulesResourceWordRoute(Object from, Object to) {
    return 'المسار من $from إلى $to';
  }

  @override
  String get rulesResourceWordStep => 'مرحلة من دورة';

  @override
  String rulesResourceWordType(Object name) {
    return '$name';
  }

  @override
  String get rulesSaved => 'تم حفظ القاعدة';

  @override
  String get rulesSearch => 'ابحث عن قاعدة';

  @override
  String get rulesSearchHint => 'إجراء أو رمز قاعدة أو ملاحظة';

  @override
  String rulesSentence(
    Object action,
    Object effect,
    Object resource,
    Object subject,
  ) {
    return '$effect $action على $resource لـ$subject';
  }

  @override
  String rulesSentenceWhen(Object condition, Object sentence) {
    return '$sentence، عندما $condition';
  }

  @override
  String rulesStageNo(Object n) {
    return 'المرحلة $n';
  }

  @override
  String get rulesSubjectDepartment => 'قسم';

  @override
  String get rulesSubjectEveryone => 'الجميع';

  @override
  String get rulesSubjectFactory => 'مصنع';

  @override
  String get rulesSubjectPerson => 'شخص واحد';

  @override
  String get rulesSubjectRole => 'دور';

  @override
  String rulesSubjectWordDepartment(Object name) {
    return 'قسم $name';
  }

  @override
  String get rulesSubjectWordEveryone => 'الجميع';

  @override
  String rulesSubjectWordFactory(Object code) {
    return 'مصنع $code';
  }

  @override
  String rulesSubjectWordPerson(Object name) {
    return '$name';
  }

  @override
  String rulesSubjectWordRole(Object role) {
    return 'دور $role';
  }

  @override
  String get rulesTitle => 'القواعد والصلاحيات';

  @override
  String get rulesWhoAllowed => 'يستطيع';

  @override
  String get rulesWhoAnswer => 'الجواب';

  @override
  String get rulesWhoIntro =>
      'كل إجراء لشخص واحد، مسموحًا أو مرفوضًا، مع القاعدة التي حسمته.';

  @override
  String get rulesWhoRefused => 'لا يستطيع';

  @override
  String get rulesWhoTitle => 'من يستطيع فعل ماذا';

  @override
  String get rulesWhyAction => 'الإجراء';

  @override
  String get rulesWhyAllowed => 'مسموح';

  @override
  String get rulesWhyAsk => 'أجب لماذا';

  @override
  String get rulesWhyDecided => 'حسمت';

  @override
  String get rulesWhyDecidedBy => 'القاعدة الحاسمة';

  @override
  String get rulesWhyEmpty => 'لا شيء لشرحه بعد';

  @override
  String rulesWhyExpired(Object codes) {
    return 'قواعد انتهت صلاحيتها: $codes';
  }

  @override
  String rulesWhyHardDenyNamed(Object sentence) {
    return 'منع قاطع رفض هذا: $sentence. لا قاعدة على الشخص يمكن أن تتجاوزه.';
  }

  @override
  String rulesWhyHardDenySentence(Object code) {
    return 'منع قاطع رفض هذا: $code. لا قاعدة على الشخص يمكن أن تتجاوزه.';
  }

  @override
  String get rulesWhyIntro =>
      'اسأل عن شخص ومستند: أي القواعد انطبقت، بالترتيب، وأيها حسم الأمر.';

  @override
  String get rulesWhyNoRule => 'لا قاعدة سمحت به';

  @override
  String get rulesWhyNoRuleSentence =>
      'لا قاعدة سمحت بهذا. لا شيء يمر بدون قاعدة، لذلك الجواب لا.';

  @override
  String get rulesWhyPaper => 'رقم المستند (اختياري)';

  @override
  String get rulesWhyPaperHint => 'اتركه فارغًا للسؤال عن النظام كله';

  @override
  String get rulesWhyPerson => 'الشخص';

  @override
  String get rulesWhyRefused => 'مرفوض';

  @override
  String rulesWhyRuleSentence(Object code) {
    return 'القاعدة التي حسمت الأمر: $code.';
  }

  @override
  String rulesWhySentenceNamed(Object sentence) {
    return 'القاعدة التي حسمت الأمر: $sentence';
  }

  @override
  String get rulesWhyTitle => 'لماذا';

  @override
  String get automationReadOnlyWorkflows =>
      'للقراءة فقط على الهاتف: ترى كل سير عمل وحالته وآخر ما فعله. أما إنشاء سير العمل وتعديله ونشره فتبقى على الويب.';

  @override
  String get automationReadOnlyRuns =>
      'للقراءة فقط على الهاتف: إلغاء تشغيل وإعادة خطوة تبقى على الويب.';

  @override
  String get budgetsReadOnly =>
      'للقراءة فقط لدورك: ما تبقّى، وما أُنفق، وما هو محجوز. وتحديد المخصص يحتاج صلاحية الميزانيات.';

  @override
  String get dashboardsListOnly =>
      'الأرقام والرسوم البيانية وتصدير CSV نفسها كما على الويب.';

  @override
  String get adminDescEInvoicing =>
      'رقم تسجيل المصنع، ونسبه، والفاتورة التي تحملها الورقة.';

  @override
  String automationRunsVerdictWaitingNoDate(Object where) {
    return 'تنتظر عند $where.';
  }

  @override
  String detailFieldsNotShared(Object fields) {
    return 'غير متاح لك: $fields';
  }

  @override
  String etaAccepted(Object uuid) {
    return 'قُبل للمعالجة، رقم المستند $uuid';
  }

  @override
  String get etaActivityCode => 'كود النشاط';

  @override
  String get etaActivityCodeHint => 'أربعة أرقام، من التسجيل الضريبي';

  @override
  String get etaAddLine => 'إضافة بند';

  @override
  String get etaAddRate => 'إضافة النسبة';

  @override
  String get etaAttempt => 'المحاولة';

  @override
  String get etaAttemptsHint =>
      'كل محاولة محفوظة مع رد المصلحة نفسه. وFlow لا يعيد المحاولة من تلقاء نفسه: الإرسال المطابق خلال عشر دقائق يُعد مكرراً.';

  @override
  String get etaAttemptsTitle => 'ما أُرسل، وما جاء رده';

  @override
  String get etaBackToPaper => 'رجوع إلى الورقة';

  @override
  String get etaBranchId => 'كود الفرع';

  @override
  String get etaBranchIdHint => 'الفرع المسجل لهذا المصنع';

  @override
  String get etaBridgeReady =>
      'جسر التوقيع مضبوط. التوقيع يحدث على الجهاز الذي يحمل التوكن.';

  @override
  String get etaBuildingNumber => 'رقم المبنى';

  @override
  String get etaChooseTax => 'اختر النسبة';

  @override
  String get etaClientId => 'معرّف النظام';

  @override
  String get etaClientIdHint => 'المعرّف الذي أصدرته المصلحة لنظام هذا المصنع';

  @override
  String get etaClientSecret => 'كلمة سر النظام';

  @override
  String get etaClientSecretHint => 'تُكتب مرة واحدة ولا تُعرض بعدها';

  @override
  String get etaClientSecretStored =>
      'توجد كلمة سر محفوظة. اترك الخانة فارغة للإبقاء عليها، أو اكتب واحدة جديدة لتبديلها.';

  @override
  String get etaCode => 'كود الضريبة';

  @override
  String get etaDiscountRate => 'نسبة الخصم';

  @override
  String get etaDocumentStatusAccepted => 'مقبول للمعالجة';

  @override
  String get etaDocumentStatusFailed => 'فشل';

  @override
  String get etaDocumentStatusGenerated => 'مبني، غير موقّع';

  @override
  String get etaDocumentStatusInvalid => 'غير صالح';

  @override
  String get etaDocumentStatusRejected => 'مرفوض';

  @override
  String get etaDocumentStatusSigned => 'موقّع، غير مُرسل';

  @override
  String get etaDocumentStatusSubmitted => 'مُرسل، في انتظار الرد';

  @override
  String get etaEnvironment => 'البيئة';

  @override
  String get etaEnvironmentHint =>
      'بيئة الاختبار بوابة تجريبية، وما يُرسل إليها لا يصل إلى المصلحة.';

  @override
  String get etaEtaUuid => 'معرّف المستند لدى المصلحة';

  @override
  String get etaFactory => 'المصنع';

  @override
  String get etaGenerate => 'بناء الفاتورة';

  @override
  String get etaGenerateHint =>
      'يبني المستند من هذه الورقة ومن إعدادات المصنع، ويتحقق منه مقابل قواعد المصلحة قبل أي توقيع.';

  @override
  String etaGenerated(Object total) {
    return 'تم البناء، الإجمالي $total. لم يُوقّع أو يُرسل شيء بعد.';
  }

  @override
  String get etaGovernate => 'المحافظة';

  @override
  String get etaHash => 'بصمة التوقيع';

  @override
  String get etaHttpStatus => 'الرد';

  @override
  String get etaIdentityTitle => 'بيانات المصنع لدى مصلحة الضرائب';

  @override
  String get etaInvoiceDate => 'تاريخ الفاتورة';

  @override
  String get etaItemCode => 'كود الصنف';

  @override
  String get etaItemType => 'نظام التكويد';

  @override
  String get etaLandmark => 'علامة مميزة';

  @override
  String get etaLegal =>
      'Flow يبني الفاتورة ويوقّعها، ومصلحة الضرائب هي التي تقبلها أو ترفضها. قبول المستند لا يعني تقديم الإقرار.';

  @override
  String get etaLineDescription => 'الوصف';

  @override
  String etaLinesHint(Object amount) {
    return 'إجمالي البنود يجب أن يساوي مبلغ الورقة ($amount). أي اختلاف يُرفض، لأن فاتورة تخالف ورقتها خطأ وليست ورقة جديدة.';
  }

  @override
  String get etaLinesTitle => 'البنود كما هي في الورقة';

  @override
  String get etaMessage => 'الرسالة';

  @override
  String get etaName => 'الاسم';

  @override
  String get etaNameAr => 'الاسم بالعربية';

  @override
  String get etaNameEn => 'الاسم بالإنجليزية';

  @override
  String get etaNoAttempts => 'لم يُرسل شيء بعد';

  @override
  String get etaNoAttemptsBody =>
      'لم يخرج أي شيء يخص هذا المستند من Flow. يظهر سطر هنا بعد توقيعه وإرساله، مع رد المصلحة.';

  @override
  String get etaNoBridge =>
      'لا يوجد جسر توقيع مضبوط على هذا التنصيب، فلا يمكن التوقيع هنا.';

  @override
  String get etaNoCredentials =>
      'لا يوجد لهذا المصنع معرّف نظام وكلمة سر لدى المصلحة بعد، فلا يستطيع Flow إرسال أي شيء من هنا. يُدخلهما المسؤول من شاشة إعدادات الفاتورة الإلكترونية.';

  @override
  String get etaNoDocument => 'لا يوجد مستند مبني بعد';

  @override
  String get etaNoDocumentBody =>
      'املأ بيانات المستلم والبنود، ثم ابنِ الفاتورة لترى بالضبط ما سيُوقّع.';

  @override
  String get etaNoRates => 'لا توجد نسب بعد';

  @override
  String get etaNoRatesBody =>
      'أضف كود الضريبة الذي يحاسب به المصنع ونسبته، قبل أن تُبنى أي فاتورة.';

  @override
  String etaNotAccepted(Object code) {
    return 'لم يُقبل: $code';
  }

  @override
  String get etaNotConfigured =>
      'هذا المصنع ليس له بيانات فاتورة إلكترونية بعد';

  @override
  String get etaNotConfiguredBody =>
      'يجب أن يدخل المسؤول رقم التسجيل وكود النشاط والعنوان، قبل أن تُبنى فاتورة من هذه الورقة.';

  @override
  String get etaNotSignedYet =>
      'تم البناء والفحص، ولم يُوقّع: لم يُرسل، ولم تر المصلحة هذا المستند.';

  @override
  String get etaOpenOnPaper => 'الفاتورة الإلكترونية للورقة';

  @override
  String get etaOpenSettings => 'فتح إعدادات الفاتورة الإلكترونية';

  @override
  String get etaOutcome => 'النتيجة';

  @override
  String get etaPaperTitle => 'الفاتورة الإلكترونية لهذه الورقة';

  @override
  String get etaPaymentTerms => 'شروط السداد';

  @override
  String get etaPostalCode => 'الرمز البريدي';

  @override
  String get etaPreproduction => 'بيئة الاختبار';

  @override
  String get etaPreviewTitle => 'المستند قبل إرسال أي شيء';

  @override
  String get etaProduction => 'بيئة العمل الفعلية';

  @override
  String get etaQr => 'رمز الاستجابة';

  @override
  String get etaQrReasonAwaitingEtaUuid =>
      'يظهر رمز الاستجابة بعد قبول المصلحة للمستند وإعطائه رقماً.';

  @override
  String get etaQrReasonAwaitingLongId =>
      'لم تُرجع المصلحة المعرّف الطويل بعد.';

  @override
  String get etaQrReasonNoTemplate =>
      'لا يوجد رابط تحقق مضبوط لهذا المصنع، فلا يوجد ما يشير إليه الرمز.';

  @override
  String get etaQrReasonTemplateInvalid =>
      'رابط التحقق المضبوط لهذا المصنع لا يحتوي على موضع لرقم المستند.';

  @override
  String get etaQuantity => 'الكمية';

  @override
  String get etaRate => 'النسبة';

  @override
  String get etaRateHint => 'نسبة مئوية، مثل 14';

  @override
  String get etaRatesHint =>
      'كل بند في الفاتورة يختار واحدة من هذه. النسبة تأتي من هنا، لا من الورقة.';

  @override
  String get etaRatesTitle => 'النسب التي يحاسب بها هذا المصنع';

  @override
  String get etaReceiverB => 'شركة في مصر';

  @override
  String get etaReceiverF => 'مشترٍ أجنبي';

  @override
  String get etaReceiverId => 'رقم تسجيل المستلم';

  @override
  String get etaReceiverIdHint => 'تسعة أرقام للشركة، وأربعة عشر للشخص';

  @override
  String get etaReceiverName => 'اسم المستلم';

  @override
  String get etaReceiverP => 'شخص طبيعي';

  @override
  String get etaReceiverTitle => 'الجهة التي تُفوتر';

  @override
  String get etaReceiverType => 'نوع المستلم';

  @override
  String get etaRegionCity => 'المدينة أو المنطقة';

  @override
  String get etaRegisteredName => 'الاسم المسجل';

  @override
  String get etaRemoved => 'تم الحذف';

  @override
  String get etaRin => 'رقم التسجيل';

  @override
  String get etaRinHint => 'تسعة أرقام، كما هو مسجل لدى المصلحة';

  @override
  String get etaSaveData => 'حفظ بيانات الفاتورة';

  @override
  String get etaSaved => 'تم الحفظ';

  @override
  String get etaSecretStored => 'كلمة السر محفوظة';

  @override
  String etaSerialPattern(Object code) {
    return 'Flow يرقّم الورقة بالشكل $code-النوع-السنة-الرقم. والمرجع الذي يُرسل لمصلحة الضرائب هو هذا الرقم، مع البادئة المكتوبة بالأسفل قبله.';
  }

  @override
  String get etaSerialPrefix => 'بادئة المسلسل';

  @override
  String get etaSerialPrefixHint =>
      'تُكتب قبل رقم الورقة في المرجع الذي تحتفظ به المصلحة. اتركها فارغة ليكون الرقم وحده.';

  @override
  String get etaSettingsSubtitle =>
      'ما تعرفه مصلحة الضرائب عن هذا المصنع، والنسب التي يحاسب بها. لا شيء هنا له قيمة افتراضية: بدون رقم تسجيل ونسبة ضريبة لا تصدر فاتورة.';

  @override
  String get etaSettingsTitle => 'الفاتورة الإلكترونية';

  @override
  String get etaSign => 'التوقيع بتوكن الشركة';

  @override
  String get etaSigned => 'تم التوقيع على جهاز المشغّل';

  @override
  String get etaStatus => 'الحالة';

  @override
  String get etaStreet => 'الشارع';

  @override
  String get etaSubmit => 'الإرسال إلى مصلحة الضرائب';

  @override
  String get etaSubtype => 'النوع الفرعي';

  @override
  String get etaSubtypeHint => 'من جدول المصلحة، مثل كود البيع العام';

  @override
  String get etaTaxT1 => 'ضريبة القيمة المضافة';

  @override
  String get etaTaxT10 => 'رسم المحليات';

  @override
  String get etaTaxT11 => 'رسم التأمين الصحي';

  @override
  String get etaTaxT12 => 'رسوم أخرى';

  @override
  String get etaTaxT2 => 'ضريبة الجدول النسبية';

  @override
  String get etaTaxT3 => 'ضريبة الجدول النوعية';

  @override
  String get etaTaxT4 => 'الخصم تحت حساب الضريبة';

  @override
  String get etaTaxT5 => 'ضريبة الدمغة النسبية';

  @override
  String get etaTaxT6 => 'ضريبة الدمغة القطعية';

  @override
  String get etaTaxT7 => 'ضريبة الملاهي';

  @override
  String get etaTaxT8 => 'رسم تنمية الموارد';

  @override
  String get etaTaxT9 => 'رسم خدمة';

  @override
  String get etaTaxLabel => 'النسبة المستخدمة';

  @override
  String get etaUnitPrice => 'سعر الوحدة';

  @override
  String get etaUnitType => 'الوحدة';

  @override
  String get etaVerificationUrl => 'رابط التحقق';

  @override
  String etaVerificationUrlHint(Object longId, Object uuid) {
    return 'العنوان الذي يصل إليه من يمسح رمز الاستجابة، ويُضاف إليه معرّف المستند.';
  }

  @override
  String get etaWhen => 'الوقت';

  @override
  String flowApprovedByNoDate(Object name) {
    return 'اعتمدها $name';
  }

  @override
  String get integrationsCallFallback => 'نداء';

  @override
  String integrationsCallTitle(Object event) {
    return '$event';
  }

  @override
  String get integrationsConnect => 'اربط';

  @override
  String get integrationsConnectOwn => 'اربط حسابك الخاص';

  @override
  String get integrationsConnectOwnHint =>
      'أضف حسابك عند النظام الخارجي. الاتصال ملكك، ولا يُستخدم إلا عندما ترسل ورقة من خلاله، وكل استخدام مكتوب باسمك.';

  @override
  String get integrationsConnection => 'الاتصال';

  @override
  String get integrationsConnectionsSubtitle =>
      'حسابك الخاص عند كل نظام يتكلم معه Flow. السر سرك: لا يستخدمه غيرك إلا إذا شاركته أو سلّمته، ولا يقدر أحد، ولا حتى المشرف العام، أن يقرأه.';

  @override
  String get integrationsConnectionsTitle => 'اتصالاتي';

  @override
  String get integrationsCreatedFor => 'تُرفع لـ';

  @override
  String get integrationsDocumentType => 'نوع المستند';

  @override
  String integrationsEventCode(Object code) {
    return 'كود الحدث: $code';
  }

  @override
  String get integrationsEventKindConnectionTest => 'تم اختبار الاتصال';

  @override
  String get integrationsEventKindDocumentSend => 'أُرسلت ورقة من خلال الاتصال';

  @override
  String get integrationsEventKindSourcePull => 'قُرئت سجلات من الخدمة';

  @override
  String get integrationsEventKindUpdateFields => 'يملأ حقول الورقة';

  @override
  String get integrationsEveryConnection => 'كل الاتصالات في التنصيب';

  @override
  String get integrationsEveryConnectionHint =>
      'ترى أن الاتصال موجود، وصاحبه، وهل هو سليم. لا تقرأ سره ولا تستخدمه، ولا تقرأ بيانات ورقة من خلاله.';

  @override
  String get integrationsFactory => 'مصنع';

  @override
  String get integrationsFieldMap => 'خريطة الحقول';

  @override
  String get integrationsFieldMapHint => 'سطر لكل حقل، رمز الحمل = حقل الورقة.';

  @override
  String get integrationsHealthHealthy => 'سليم';

  @override
  String get integrationsHealthUnhealthy => 'لا يستجيب';

  @override
  String get integrationsHealthUnknown => 'لم يُختبر';

  @override
  String get integrationsIdempotencyField => 'حقل منع التكرار';

  @override
  String get integrationsIdempotencyHint =>
      'حقل الحمل الذي يقرر أن هذا الحدث وصل قبل ذلك. القيمة نفسها مرتين لا تصنع ورقة ثانية.';

  @override
  String integrationsKeyedOn(Object field) {
    return 'المفتاح $field';
  }

  @override
  String get integrationsMappingBecomes => 'الحمل يصبح';

  @override
  String get integrationsMappingRemoved => 'تم حذف التحويل';

  @override
  String get integrationsMappings => 'ماذا يصبح الحمل الوارد';

  @override
  String get integrationsMappingsHint =>
      'كل حمل وارد يتحول إلى ورقة بالتحويل أدناه. لا شيء في شكل الحمل مكتوب في الكود: النوع والمصنع والشخص الذي تُرفع له وخريطة الحقول كلها تُدخل هنا.';

  @override
  String get integrationsMine => 'اتصالاتي';

  @override
  String get integrationsMineShort => 'اتصالي';

  @override
  String get integrationsNoAnswer => 'لم يُسجَّل رد.';

  @override
  String get integrationsNoConnectionHint =>
      'الاتصال يُضاف من الحساب الذي يملك حق إعداد التكاملات.';

  @override
  String get integrationsNoConnectionTitle => 'لا يوجد اتصال بعد';

  @override
  String get integrationsNoFactoriesYet =>
      'لا توجد مصانع بعد. المشرف العام ينشئها من شاشة المصانع، والورقة تحتاج مصنعًا.';

  @override
  String get integrationsNoMappings =>
      'لا يوجد تحويل بعد، فالحمل الوارد لا شيء يصبح إليه.';

  @override
  String get integrationsNoPayload => 'لم يُسجَّل حمل.';

  @override
  String get integrationsNoSealBody =>
      'لا يوجد مفتاح ختم في بيئة الخادم، فلا يمكن ختم سر ولا حفظ أي شيء يحتاجه. المشرف العام يضع مفتاح الختم في بيئة الخادم ويعيد تشغيل الخدمة؛ المفتاح لا يُدخل في هذه الشاشة أبدًا.';

  @override
  String get integrationsNoSealHint =>
      'غير متاح حتى يضع التنصيب مفتاح الختم في بيئة الخادم.';

  @override
  String get integrationsNoSealTitle => 'هذا التنصيب لا يستطيع تخزين سر بعد';

  @override
  String get integrationsNoSendable => 'لا يوجد اتصال لك يرسل هذه الورقة بعد.';

  @override
  String get integrationsNoShares => 'غير مشترك مع أحد.';

  @override
  String get integrationsNoTypesYet =>
      'لا توجد أنواع مستندات بعد. المشرف العام ينشئها من شاشة أنواع المستندات، وبعدها يمكن للحمل أن يصبح ورقة من ذلك النوع.';

  @override
  String get integrationsOwner => 'صاحب الاتصال';

  @override
  String integrationsOwnerIs(Object name) {
    return 'صاحبه: $name';
  }

  @override
  String get integrationsPerson => 'شخص';

  @override
  String get integrationsRawNote =>
      'خام كما سافر بالضبط. لا شيء هنا مترجم أو معاد صياغته.';

  @override
  String get integrationsReachedAs => 'طريقة الوصول';

  @override
  String get integrationsReasonKindConnectionDisabled => 'اتصال مغلق';

  @override
  String get integrationsReasonKindConnectionRevoked => 'اتصال موقوف';

  @override
  String get integrationsReasonKindShareRevoked => 'مشاركة موقوفة';

  @override
  String get integrationsReasonKindTokenRevoked => 'رمز ملغى';

  @override
  String get integrationsRequiredFields => 'حقول مطلوبة';

  @override
  String get integrationsRequiredHint =>
      'مفصولة بفاصلة. الحمل الناقص يُرفض ويُذكر الحقل الناقص.';

  @override
  String get integrationsRevokedNotice => 'تم إيقاف الاتصال';

  @override
  String get integrationsRole => 'دور';

  @override
  String get integrationsSend => 'إرسال من خلال اتصال';

  @override
  String get integrationsSendBody =>
      'الورقة تسافر على حساب صاحب الاتصال. النداء مكتوب بالاسمين.';

  @override
  String integrationsSendOwnedBy(Object name) {
    return 'اتصال $name';
  }

  @override
  String integrationsSendThrough(Object name) {
    return 'أرسل من خلال $name';
  }

  @override
  String get integrationsSendTitle => 'إرسال من خلال اتصال';

  @override
  String get integrationsShare => 'شارك';

  @override
  String get integrationsShareRevoked => 'تم إيقاف المشاركة';

  @override
  String get integrationsShareWith => 'شارك مع';

  @override
  String integrationsSharedBy(Object name) {
    return 'شاركه $name';
  }

  @override
  String get integrationsSharedWithMe => 'مشترك معي';

  @override
  String get integrationsSharedWithMeHint =>
      'أحدهم أعطاك اتصاله. تستخدمه على ورقة تستطيع فتحها، وترى صاحبه في كل مرة.';

  @override
  String get integrationsSharing => 'المشاركة';

  @override
  String get integrationsSharingHint =>
      'لا أحد يرى هذا الاتصال حتى تشاركه. المشاركة تُسحب في أي لحظة، والنداءات المنتظرة عليها تتوقف معها.';

  @override
  String get integrationsStatusCode => 'كود الحالة';

  @override
  String get integrationsStop => 'أوقف هذا الاتصال';

  @override
  String get integrationsStopBody =>
      'رموزه تتوقف، والنداءات المنتظرة تصبح رسائل ميتة تقول السبب، والأوراق التي أنتجها لا تُمس.';

  @override
  String get integrationsStopHint =>
      'الإيقاف ينهي رموزه والنداءات المنتظرة عليه، ويخرجه من كل الشاشات. الأوراق التي أنتجها تبقى كما هي.';

  @override
  String get integrationsStopSharing => 'أوقف المشاركة';

  @override
  String get integrationsStopTitle => 'إيقاف هذا الاتصال؟';

  @override
  String get integrationsSubjectKindRole => 'دور';

  @override
  String get integrationsSubjectKindSite => 'مصنع';

  @override
  String get integrationsSubjectKindUser => 'شخص';

  @override
  String get integrationsTest => 'اختبار';

  @override
  String integrationsTestFailed(Object error) {
    return 'فشل: $error';
  }

  @override
  String integrationsTestOk(Object ms) {
    return 'رد في $ms مللي ثانية';
  }

  @override
  String get integrationsUsedBy => 'استخدمه';

  @override
  String get integrationsViaOwn => 'اتصالي';

  @override
  String get integrationsViaShare => 'اتصال مشترك';

  @override
  String get integrationsWhatCameBack => 'ما جاء في الرد';

  @override
  String get integrationsWhatCameIn => 'ما وصل';

  @override
  String get integrationsWhatWentOut => 'ما خرج';

  @override
  String get navEInvoicing => 'الفاتورة الإلكترونية';

  @override
  String notificationsEventsAutomationRunFailed(Object workflow) {
    return 'توقفت الأتمتة $workflow قبل أن تنتهي';
  }

  @override
  String get notificationsEventsChatMessage => 'رسالة جديدة على ورقة أنت عليها';

  @override
  String notificationsEventsPaperSpawned(
    Object number,
    Object parentNumber,
    Object type,
  ) {
    return 'أُنشئت $type $number من $parentNumber';
  }

  @override
  String notificationsEventsUnknownEvent(Object number, Object type) {
    return 'إشعار عن $type $number';
  }

  @override
  String get workflowsFULLN9 => 'اعتماد كامل من تسع مراحل';

  @override
  String get workflowsPRN2 => 'طلب شراء بمرحلتين ثم المشتريات';

  @override
  String get auditActionPublish => 'نشر المسار';

  @override
  String get auditActionSaveDefinition => 'حفظ تعريف المسار';

  @override
  String get auditActionPause => 'أوقف المسار مؤقتًا';

  @override
  String get auditActionResume => 'استأنف المسار';

  @override
  String get auditActionArchive => 'أرشف المسار';

  @override
  String get auditActionIssueToken => 'أصدر مفتاح المسار';

  @override
  String get auditActionReplay => 'أعاد تشغيل الخطوة';

  @override
  String get auditEntityAutomationWorkflow => 'مسار أتمتة';

  @override
  String get auditEntityAutomationRun => 'تشغيل أتمتة';

  @override
  String get auditEntityAutomationStep => 'خطوة أتمتة';

  @override
  String get archiveDiscard => 'تجاهل';

  @override
  String get archiveDiscardBody => 'ستفقد ما كتبته.';

  @override
  String get archiveDiscardTitle => 'أتريد تجاهل هذا السجل؟';

  @override
  String get archiveKeepEditing => 'متابعة التحرير';

  @override
  String get auditActionAddEndpoint => 'أضاف نقطة اتصال';

  @override
  String get auditActionAddMapping => 'أضاف ربطًا';

  @override
  String get auditActionAddSource => 'أضاف مصدرًا';

  @override
  String get auditActionAdminEndSessions => 'أنهى جلسات';

  @override
  String get auditActionAdminResetPassword => 'أعاد تعيين كلمة مرور';

  @override
  String get auditActionAnnounce => 'أرسل إعلانًا';

  @override
  String get auditActionAutomationSetField => 'ضبط حقلًا بالأتمتة';

  @override
  String get auditActionBreakGlass => 'فتح وصولًا طارئًا';

  @override
  String get auditActionConnect => 'ربط حسابًا';

  @override
  String get auditActionDeleteDraft => 'حذف مسودة';

  @override
  String get auditActionDownloadAll => 'نزّل كل الملفات';

  @override
  String get auditActionExport => 'صدّر';

  @override
  String get auditActionForward => 'حوّل';

  @override
  String get auditActionGenerate => 'أنشأ';

  @override
  String get auditActionImport => 'استورد';

  @override
  String get auditActionManualReminder => 'أرسل تذكيرًا';

  @override
  String get auditActionPaperReceived => 'استلم الأصل الورقي';

  @override
  String get auditActionPaperSent => 'أرسل الأصل الورقي';

  @override
  String get auditActionPaperTransfer => 'سلّم الأصل الورقي';

  @override
  String get auditActionPrinted => 'طبع';

  @override
  String get auditActionReassign => 'أعاد تعيين مرحلة';

  @override
  String get auditActionReferenceUpdated => 'كتب حقل مرجع';

  @override
  String get auditActionRegisterDuplicate => 'سجّل نسخة مكررة';

  @override
  String get auditActionReject => 'رفض';

  @override
  String get auditActionRemoveMapping => 'أزال ربطًا';

  @override
  String get auditActionRemoveSignature => 'أزال توقيعًا';

  @override
  String get auditActionActivateSignature => 'جعل توقيعًا نشطًا';

  @override
  String get auditActionCreateSignature => 'أضاف توقيعًا';

  @override
  String get auditActionReplaceSignature => 'استبدل توقيعه';

  @override
  String get auditActionSetSignature => 'عيّن توقيعه';

  @override
  String get auditActionUpdateSignature => 'غيّر توقيعًا';

  @override
  String get auditActionRequest => 'طلب صلاحية';

  @override
  String get auditActionRevoke => 'أبطل مفتاحًا';

  @override
  String get auditActionRevokeShare => 'ألغى مشاركة';

  @override
  String get auditActionSetBudget => 'ضبط موازنة';

  @override
  String get auditActionShare => 'شارك';

  @override
  String get auditActionSign => 'وقّع';

  @override
  String get auditActionSpawnedFromParent => 'أُنشئ من مستند أصلي';

  @override
  String get auditActionUse => 'استخدم';

  @override
  String get auditActionVersion => 'حفظ نسخة';

  @override
  String get auditEntityAccessRequest => 'طلب صلاحية';

  @override
  String get auditEntityAccessRule => 'قاعدة صلاحية';

  @override
  String get auditEntityAnnouncement => 'إعلان';

  @override
  String get auditEntityArchivePolicy => 'سياسة الأرشفة';

  @override
  String get auditEntityConfiguration => 'إعدادات';

  @override
  String get auditEntityDepartment => 'إدارة';

  @override
  String get auditEntityDepartmentBudget => 'موازنة إدارة';

  @override
  String get auditEntityDocumentInvoice => 'فاتورة';

  @override
  String get auditEntityEtaDocument => 'مستند مصلحة الضرائب';

  @override
  String get auditEntityEtaIssuerProfile => 'ملف مصلحة الضرائب';

  @override
  String get auditEntityEtaSubmission => 'إرسال إلى مصلحة الضرائب';

  @override
  String get auditEntityEtaTaxCode => 'كود ضريبي';

  @override
  String get auditEntityIntegration => 'تكامل';

  @override
  String get auditEntityIntegrationCall => 'نداء تكامل';

  @override
  String get auditEntityUserPaperPermissions => 'صلاحيات الورق';

  @override
  String get auditEntityWorkflow => 'دورة';

  @override
  String auditEntryCountOne(Object n) {
    return 'عنصر واحد';
  }

  @override
  String auditEntryCountOther(Object n) {
    return '$n عناصر';
  }

  @override
  String get auditFieldAddress => 'العنوان';

  @override
  String get auditFieldAllocated => 'المخصص';

  @override
  String get auditFieldAllowSelfPayment => 'الصرف الذاتي';

  @override
  String get auditFieldAutoArchiveDays => 'أيام الأرشفة التلقائية';

  @override
  String get auditFieldAutomation => 'الأتمتة';

  @override
  String get auditFieldBody => 'النص';

  @override
  String get auditFieldBytes => 'الحجم بالبايت';

  @override
  String get auditFieldCapabilityKeys => 'الصلاحيات';

  @override
  String get auditFieldCount => 'العدد';

  @override
  String get auditFieldCounts => 'الأعداد';

  @override
  String get auditFieldCreatorRoles => 'أدوار المنشئ';

  @override
  String get auditFieldDirection => 'الاتجاه';

  @override
  String get auditFieldDueAt => 'الاستحقاق';

  @override
  String get auditFieldEffect => 'الأثر';

  @override
  String get auditFieldEnabled => 'مُفعّل';

  @override
  String get auditFieldEntitySet => 'مجموعة الكيانات';

  @override
  String get auditFieldEnvironment => 'البيئة';

  @override
  String get auditFieldError => 'الخطأ';

  @override
  String get auditFieldErrorCode => 'كود الخطأ';

  @override
  String get auditFieldEvent => 'الحدث';

  @override
  String get auditFieldExpiresAt => 'الانتهاء';

  @override
  String get auditFieldField => 'الحقل';

  @override
  String get auditFieldFiscalYear => 'السنة المالية';

  @override
  String get auditFieldGrants => 'الأذونات';

  @override
  String get auditFieldHasSecret => 'السر مضبوط';

  @override
  String get auditFieldHidden => 'مخفي';

  @override
  String get auditFieldHolders => 'أصحاب المرحلة';

  @override
  String get auditFieldHttpStatus => 'كود الاستجابة';

  @override
  String get auditFieldInvoiceDate => 'تاريخ الفاتورة';

  @override
  String get auditFieldIssues => 'الملاحظات';

  @override
  String get auditFieldJobTitle => 'المسمى الوظيفي';

  @override
  String get auditFieldKey => 'المفتاح';

  @override
  String get auditFieldKind => 'النوع الفرعي';

  @override
  String get auditFieldLines => 'البنود';

  @override
  String get auditFieldMethod => 'الطريقة';

  @override
  String get auditFieldMime => 'نوع الملف';

  @override
  String get auditFieldMinAttachments => 'أقل عدد مرفقات';

  @override
  String get auditFieldNameAr => 'الاسم بالعربية';

  @override
  String get auditFieldNameEn => 'الاسم بالإنجليزية';

  @override
  String get auditFieldNote => 'ملاحظة';

  @override
  String get auditFieldNumber => 'الرقم';

  @override
  String get auditFieldOnBehalfOf => 'بالنيابة عن';

  @override
  String get auditFieldOverrides => 'التجاوزات';

  @override
  String get auditFieldPermission => 'الإذن';

  @override
  String get auditFieldPresent => 'موجود';

  @override
  String get auditFieldReceiver => 'المستلم';

  @override
  String get auditFieldRecipients => 'المستلمون';

  @override
  String get auditFieldReferenceNo => 'رقم المرجع';

  @override
  String get auditFieldRequired => 'مطلوب';

  @override
  String get auditFieldRequiresSignature => 'يتطلب توقيعًا';

  @override
  String get auditFieldRevokedTokens => 'رموز ملغاة';

  @override
  String get auditFieldRoleCode => 'الدور';

  @override
  String get auditFieldRoleCodes => 'الأدوار';

  @override
  String get auditFieldServiceUrl => 'عنوان الخدمة';

  @override
  String get auditFieldSessionsEnded => 'الجلسات المنتهية';

  @override
  String get auditFieldSigned => 'موقّع';

  @override
  String get auditFieldSignedFrom => 'موقّع من';

  @override
  String get auditFieldState => 'الحالة';

  @override
  String get auditFieldStatuses => 'الحالات';

  @override
  String get auditFieldSteps => 'المراحل';

  @override
  String get auditFieldStoppedCalls => 'نداءات موقوفة';

  @override
  String get auditFieldSubjectKind => 'نوع الجهة';

  @override
  String get auditFieldTotal => 'الإجمالي';

  @override
  String get auditFieldType => 'النوع';

  @override
  String get auditFieldTypeCodes => 'أنواع المستندات';

  @override
  String get auditFieldUrl => 'العنوان';

  @override
  String get auditFieldValue => 'القيمة';

  @override
  String get auditFieldVersionNo => 'الإصدار';

  @override
  String get auditFieldVia => 'عبر';

  @override
  String get auditFieldViaAutomation => 'عبر الأتمتة';

  @override
  String get auditFieldViaShare => 'عبر مشاركة';

  @override
  String get auditFieldWarnings => 'التحذيرات';

  @override
  String get automationStepStatusRetrying => 'في انتظار إعادة المحاولة';

  @override
  String get budgetsNoLimit => 'بلا حد';

  @override
  String get budgetsNoLimitHint =>
      'الصفر يعني بلا حد: هذا البند لا يرفض أي مبلغ.';

  @override
  String canvasBranchCondition(Object field, Object op, Object value) {
    return '$field $op $value';
  }

  @override
  String get canvasFieldAmount => 'المبلغ';

  @override
  String get capabilitiesNameAccessRulesManage => 'كتابة القواعد';

  @override
  String get capabilitiesNameAccessRulesView => 'رؤية القواعد';

  @override
  String get capabilitiesNameAdminAutomations => 'ضبط الأتمتة';

  @override
  String get capabilitiesNameAdminBudgets => 'تحديد الموازنات';

  @override
  String get capabilitiesNameAdminConfigTransfer =>
      'نقل الإعدادات بين التركيبات';

  @override
  String get capabilitiesNameAdminEta => 'إعداد فاتورة الضرائب الإلكترونية';

  @override
  String get capabilitiesNameAdminIntegrations => 'ضبط التكاملات';

  @override
  String get capabilitiesNameIntegrationsOwnAccount =>
      'اربط حسابك الخارجي الخاص';

  @override
  String get capabilitiesNameDocumentsEtaInvoice => 'إدخال فاتورة إلكترونية';

  @override
  String get capabilitiesNameDocumentsEtaSubmit => 'التقديم لمصلحة الضرائب';

  @override
  String get capabilitiesNameDocumentsOpenReceipts => 'فتح إيصالات';

  @override
  String get capabilitiesNameDocumentsRelay => 'يرحّل ورقة عائدة';

  @override
  String get capabilitiesNameReportsMonitoring => 'فتح لوحة المتابعة';

  @override
  String get capabilitiesNameUsersDelete => 'حذف الحسابات';

  @override
  String get commonNotTranslated => 'غير متوفر';

  @override
  String get datePick => 'اختر تاريخًا';

  @override
  String get datePickTime => 'اختر التاريخ والوقت';

  @override
  String get datePlaceholder => 'يوم/شهر/سنة';

  @override
  String get dateTimePlaceholder => 'يوم/شهر/سنة ساعة:دقيقة';

  @override
  String get delegationReasonDelegate => 'اختر من يُفوَّض إليه العمل';

  @override
  String get delegationReasonEnd => 'اختر نهاية التفويض';

  @override
  String get delegationReasonOrder => 'النهاية يجب أن تكون بعد البداية';

  @override
  String get delegationReasonStart => 'اختر بداية التفويض';

  @override
  String get delegationReasonTitle => 'لا يمكن الحفظ بعد';

  @override
  String get docadminFieldKeyHint =>
      'حروف وأرقام تبدأ بحرف لاتيني صغير، والحروف الكبيرة بعد الحرف الأول مقبولة.';

  @override
  String get docadminFieldKeyInvalid =>
      'المفتاح يبدأ بحرف لاتيني صغير ولا يحتوي مسافات أو شرطات سفلية.';

  @override
  String get docadminFieldRole => 'من يملأه';

  @override
  String get docadminFieldRoleHint =>
      'حقل المرجع يكتبه نظام خارج فلو، بعد أن يتحرك المستند.';

  @override
  String get docadminReasonCode => 'الكود يحتاج من حرفين إلى ستة حروف كبيرة';

  @override
  String get docadminReasonDuplicateKey => 'حقلان يستخدمان المفتاح نفسه';

  @override
  String docadminReasonFieldKey(Object n) {
    return 'مفتاح الحقل $n يجب أن يبدأ بحرف لاتيني صغير ولا يحتوي مسافات';
  }

  @override
  String docadminReasonFieldLabels(Object n) {
    return 'الحقل $n يحتاج تسمية إنجليزية وعربية';
  }

  @override
  String docadminReasonFieldSelect(Object n) {
    return 'الحقل $n حقل اختيار بلا خيارات';
  }

  @override
  String get docadminReasonNameAr => 'الاسم العربي يحتاج حرفين على الأقل';

  @override
  String get docadminReasonNameEn => 'الاسم الإنجليزي يحتاج حرفين على الأقل';

  @override
  String get docadminReasonRoles => 'دور واحد على الأقل يجب أن ينشئ الورقة';

  @override
  String get docadminReasonSteps => 'الدورة تحتاج مرحلة واحدة على الأقل';

  @override
  String get docadminReasonTitle => 'لا يمكن الحفظ بعد';

  @override
  String get docadminRoleApprover => 'الشخص الذي يملأ النموذج';

  @override
  String get docadminRoleReference => 'نظام خارج فلو';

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
    return 'ميزانية $budgetTypeNameAr لقسم $budgetDepartmentAr في $budgetYear بعملة $currency، وهذا المستند بعملة $paperCurrency. لا يمكن مقارنة المبلغين: اضبط عملة المستند على $currency أو اجعل الميزانية بعملة $paperCurrency.';
  }

  @override
  String errorsDetailLinkedParentNotApproved(
    Object parentNumber,
    Object parentStatus,
  ) {
    return 'هذا المستند مرتبط بالمستند $parentNumber ($parentStatus)، ولم يُعتمد بعد.';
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
    return 'هذا المستند يطلب $amount $currency، وميزانية $budgetTypeNameAr لقسم $budgetDepartmentAr في $budgetYear بقي فيها $remaining $currency. ارفع الميزانية أو قلّل المبلغ ثم أعد الإرسال.';
  }

  @override
  String get errorsDetailPaperOutOfReach =>
      'الورقة خارج المصانع التي يصل إليها هذا الحساب، فلم يُنفَّذ شيء.';

  @override
  String get errorsDetailPaperSubmitRefused =>
      'أُنشئ المستند ولم يُرسل: الحساب الذي يعمل باسمه المسار غير مسموح له بإرساله.';

  @override
  String get errorsDetailRoleTaken =>
      'هذا الدور حصل عليه شخص آخر قبل لحظات. اختر دورًا آخر، أو اطلب من المسؤول منحه له.';

  @override
  String get etaCodeOnly => 'أجابت المصلحة برمز دون رسالة.';

  @override
  String get etaMessageMissing => 'لا توجد رسالة من المصلحة.';

  @override
  String get etaOutcomeAccepted => 'مقبول';

  @override
  String get etaOutcomeFailed => 'فشل';

  @override
  String get etaOutcomeRejected => 'مرفوض';

  @override
  String get etaOutcomeLabel => 'النتيجة';

  @override
  String get etaOutcomeUnknown => 'أُرسل، ولم يُعرف الرد';

  @override
  String get integrationsEventKindPushDocument => 'يرسل المستند ويأخذ رمزه';

  @override
  String get linkAddRule => 'أضف القاعدة';

  @override
  String get linkCodeField => 'الرمز يعود في';

  @override
  String get linkCodeFieldHint =>
      'الحقل الذي يحمل الرمز في الإجابة. اتركه فارغاً إن كانت الإجابة هي السجل نفسه.';

  @override
  String get linkEntitySet => 'مجموعة الكيانات';

  @override
  String get linkFieldMap => 'ما يذهب إلى أين';

  @override
  String get linkFieldMapHint =>
      'سطر لكل حقل: ما في المستند=ما يسميه النظام الآخر.';

  @override
  String get linkFilter => 'تصفية';

  @override
  String get linkFilterHint =>
      'أي السجلات يقرأها فلو. إن تُركت فارغة يقرأ المجموعة كلها.';

  @override
  String get linkKeyField => 'حقل المفتاح';

  @override
  String get linkKeyFieldHint => 'الحقل الذي يميز سجلاً واحداً هناك.';

  @override
  String linkKeyedOn(Object field) {
    return 'المفتاح $field';
  }

  @override
  String get linkNoReferenceField =>
      'هذا النوع لا يعلن حقل مرجع بعد. أضفه في نوع المستند أولاً.';

  @override
  String get linkNoRules => 'لا توجد قاعدة بعد';

  @override
  String get linkNoSources => 'لا يوجد مصدر بعد';

  @override
  String get linkPushHint =>
      'المستند الذي يصل إلى الحالة التي تختارها يُكتب في نظام السجلات، والرمز الذي يجيب به يُوضع على المستند.';

  @override
  String get linkPushNow => 'أرسل المستندات المنتظرة الآن';

  @override
  String get linkPushNowHint => 'الخادم يفعل هذا بجدوله أيضاً.';

  @override
  String linkPushRan(Object codes, Object sent) {
    return '$sent أُرسلت، و$codes رمزاً عاد';
  }

  @override
  String get linkPushRules => 'متى يذهب المستند إلى هناك';

  @override
  String get linkRecordSet => 'مجموعة السجلات';

  @override
  String get linkRecordSetHint => 'المجموعة التي يُكتب فيها السجل الجديد.';

  @override
  String get linkReferenceField => 'الرمز يُكتب في';

  @override
  String get linkReferenceFieldHint =>
      'حقل يعلن نوع المستند أنه يُكتب من نظام آخر.';

  @override
  String get linkRuleSaved => 'تم حفظ القاعدة';

  @override
  String get linkServiceUrl => 'عنوان الخدمة';

  @override
  String get linkServiceUrlHint =>
      'العنوان الذي يجيب عليه النظام، بما فيه جزء الشركة إن وُجد.';

  @override
  String get linkSource => 'عبر';

  @override
  String get linkSourceName => 'الاسم';

  @override
  String get linkSources => 'مكان النظام';

  @override
  String get linkSourcesHint =>
      'العنوان الذي يقرأ منه فلو ويكتب فيه. كل جزء منه مكتوب هنا، ولا شيء عن النظام الآخر مثبت في الكود.';

  @override
  String get linkStatus => 'عندما يصل إلى';

  @override
  String get linkStatusHint => 'الحالة التي تختارها. غير مثبتة في الكود.';

  @override
  String get linkTop => 'سجلات في كل سحب';

  @override
  String get linkUpdateMethod => 'التحديث بـ';

  @override
  String get linkUpdateMethodHint =>
      'ما يقبله النظام الآخر عندما يكون السجل موجوداً بالفعل.';

  @override
  String notificationsEventsAutomationRunFailedPaper(
    Object number,
    Object workflow,
  ) {
    return 'توقفت الأتمتة $workflow عند المستند $number قبل أن تنتهي';
  }

  @override
  String notificationsEventsUnknownNotice(Object number) {
    return 'إشعار عن مستند $number';
  }

  @override
  String get referenceBy => 'بواسطة';

  @override
  String get referenceKind => 'ماذا';

  @override
  String get referenceKindsReferenceWritten => 'كُتب الرمز';

  @override
  String get referenceNotYet => 'لا يوجد رمز بعد. لم يُرسل شيء من أجله.';

  @override
  String referencePushFailed(Object error, Object when) {
    return 'الإرسال لم يتم: $error ($when). سيُعاد، أو يمكن إعادته من الربط.';
  }

  @override
  String get referencePushFailedUnknown => 'لا إجابة';

  @override
  String get referenceSystemNotDecision =>
      'مكتوب من نظام آخر. هذه ليست قرارات على المستند.';

  @override
  String get referenceSystemUpdates => 'ما فعله النظام';

  @override
  String get referenceTitle => 'الرمز من نظام السجلات';

  @override
  String get referenceValue => 'القيمة';

  @override
  String referenceWaiting(Object connection, Object when) {
    return 'أُرسل عبر $connection في $when. في انتظار الرمز.';
  }

  @override
  String referenceWritten(Object connection, Object when) {
    return 'كتبه $connection في $when';
  }

  @override
  String get reqCreateNeedsType =>
      'إنشاء مستند يحتاج نوع مستند يُنشأ فيه: اختر نوعًا بالأعلى، وسيُرسل الاختيار معه.';

  @override
  String get rulesFieldExpiryHint => 'لا تُطبَّق القاعدة بعد هذا الوقت.';

  @override
  String get statusReassignmentRight => 'حق إعادة الإسناد';

  @override
  String get statusStageHolder => 'حامل المرحلة';

  @override
  String get documentsMoreFilters => 'فلاتر إضافية';

  @override
  String get documentsApply => 'تطبيق';

  @override
  String get documentsCreatedFrom => 'أُنشئ من';

  @override
  String get documentsCreatedTo => 'أُنشئ إلى';

  @override
  String get documentsAmountMin => 'المبلغ من';

  @override
  String get documentsAmountMax => 'المبلغ إلى';

  @override
  String get documentsCurrency => 'العملة';

  @override
  String get documentsCreator => 'المنشئ';

  @override
  String get documentsHandler => 'المسؤول الحالي';

  @override
  String get documentsFactory => 'المصنع';

  @override
  String get documentsAllFactories => 'كل المصانع';

  @override
  String get documentsAnyPerson => 'أي شخص';

  @override
  String get documentsClearFilters => 'مسح الفلاتر';

  @override
  String get documentsRenameFilter => 'إعادة تسمية';

  @override
  String get documentsEditFilter => 'تحديث بالفلاتر الحالية';

  @override
  String get documentsShareFilter => 'مشاركة';

  @override
  String get documentsShareFilterTitle => 'مشاركة هذا الفلتر';

  @override
  String get documentsShareWithPerson => 'شخص';

  @override
  String get documentsShareWithRole => 'دور';

  @override
  String get documentsShareWithFactory => 'مصنع';

  @override
  String documentsSharedBy(String name) {
    return 'شاركه $name';
  }

  @override
  String get documentsFilterUpdated => 'تم تحديث الفلتر';

  @override
  String get documentsFilterShared => 'تمت مشاركة الفلتر';

  @override
  String get documentsFilterUnshared => 'أُزيلت المشاركة';

  @override
  String get documentsNoShares => 'غير مشترك مع أحد بعد.';

  @override
  String get documentsShareHint =>
      'يمكنهم تطبيق هذا الفلتر. لا يمنحهم أي صلاحية وصول للمستندات.';

  @override
  String get docadminSlots => 'خانات المرفقات';

  @override
  String get docadminSlotsHint =>
      'سمِّ الملفات التي يجب أن يحملها هذا المستند. الخانة المطلوبة لا تُملأ إلا بملف يُرفع فيها، والخانة الاختيارية مكان مسمّى قد يبقى فارغاً.';

  @override
  String get docadminSlotKey => 'مفتاح الخانة';

  @override
  String get docadminSlotRequired => 'مطلوبة';

  @override
  String get docadminAddSlot => 'إضافة خانة';

  @override
  String get docadminNoSlots =>
      'لا خانات مسمّاة. العدد أعلاه هو قاعدة المرفقات الوحيدة.';

  @override
  String get docadminPlacements => 'موضع التوقيع';

  @override
  String get docadminPlacementsHint =>
      'أين يُطبع كل توقيع على هذا النموذج: لدور أو لشخص مسمّى، في الترويسة أو التذييل أو عند حقل أو في جدول الاعتمادات. موضع الشخص يتقدّم على موضع دوره.';

  @override
  String get docadminPlacementSubject => 'توقيع';

  @override
  String get docadminPlacementRole => 'دور';

  @override
  String get docadminPlacementPerson => 'شخص مسمّى';

  @override
  String get docadminPlacementAnchor => 'يُطبع عند';

  @override
  String get docadminAnchorHeader => 'الترويسة';

  @override
  String get docadminAnchorFooter => 'التذييل';

  @override
  String get docadminAnchorApprovals => 'جدول الاعتمادات';

  @override
  String get docadminAddPlacement => 'إضافة موضع';

  @override
  String get docadminNoPlacements =>
      'لا موضع محدد. كل توقيع يُطبع في جدول الاعتمادات.';

  @override
  String get docadminHolder => 'صاحب المرحلة';

  @override
  String get docadminHolderRole => 'دور';

  @override
  String get docadminHolderPerson => 'شخص مسمّى';

  @override
  String get docadminPerson => 'الشخص';

  @override
  String get docadminChoosePerson => 'اختر شخصاً';

  @override
  String get attachmentsSlotRequired => 'مطلوب';

  @override
  String get attachmentsSlotOptional => 'اختياري';

  @override
  String get attachmentsSlotMissing => 'ما زال مطلوباً';

  @override
  String get attachmentsSlotFilled => 'مرفق';

  @override
  String get attachmentsUploadToSlot => 'رفع';

  @override
  String get attachmentsGeneral => 'ملفات أخرى';

  @override
  String get canvasOwnerKind => 'صاحب المرحلة';

  @override
  String get canvasOwnerPerson => 'شخص مسمّى';

  @override
  String get canvasChoosePerson => 'اختر شخصاً';

  @override
  String get canvasPersonLabel => 'شخص مسمّى';

  @override
  String get archiveDateFrom => 'من تاريخ';

  @override
  String get archiveDateTo => 'إلى تاريخ';

  @override
  String get archiveMineOnly => 'أرشفتها أنا';

  @override
  String get archiveHasFiles => 'بها ملفات';

  @override
  String get archiveSort => 'الترتيب';

  @override
  String get archiveSortDocDate => 'تاريخ المستند';

  @override
  String get archiveSortCreated => 'تاريخ الأرشفة';

  @override
  String get archiveSortTitle => 'العنوان';

  @override
  String get archiveTabLocal => 'الأرشيف';

  @override
  String get archiveTabNavision => 'نافيجن';

  @override
  String get archiveNavHint =>
      'أوراق تُقرأ مباشرة من نافيجن عبر اتصالك. نافيجن يقرر ما يحق لحسابك رؤيته؛ ولا يُنسخ شيء هنا.';

  @override
  String get archiveNavNoSources =>
      'لا يوجد مصدر نافيجن مفتوح لك بعد. اربط واحدًا من «اتصالاتي» أو اطلب من صاحبه مشاركته.';

  @override
  String get archiveNavSource => 'مصدر نافيجن';

  @override
  String get archiveNavMine => 'اتصالك';

  @override
  String get archiveNavTruncated =>
      'أعاد نافيجن صفحة كاملة، فقد توجد أوراق أخرى. ضيّق المرشحات أو مرشح المصدر.';

  @override
  String get archiveNavEmpty => 'لا أوراق مطابقة.';

  @override
  String get archiveNavKey => 'الرقم';

  @override
  String get archiveNavTitle => 'الورقة';

  @override
  String get archiveNavType => 'النوع';

  @override
  String get archiveNavDate => 'التاريخ';

  @override
  String get archiveNoFiles => 'بدون ملفات';

  @override
  String get portalTitle => 'البوابة';

  @override
  String get portalSubtitle => 'أوراقك في بوابة الضرائب، لشركتك.';

  @override
  String get portalLiveNote =>
      'هذه الشاشة مبنية ومختبرة مقابل بوابة ضرائب تجريبية. لم تُستدعَ على البوابة الحقيقية بعد؛ أول تسجيل دخول حقيقي هو الاختبار.';

  @override
  String get portalConnectTitle => 'سجّل الدخول بمستخدم بوابة الضرائب';

  @override
  String get portalUsername => 'اسم مستخدم البوابة';

  @override
  String get portalPassword => 'كلمة مرور البوابة';

  @override
  String get portalPasswordHint =>
      'تُختم على الخادم ولا تُعرض أبدًا، وتُستخدم فقط لقراءة أوراق شركتك.';

  @override
  String get portalEnvironment => 'البيئة';

  @override
  String get portalPreproduction => 'ما قبل الإنتاج';

  @override
  String get portalProduction => 'الإنتاج';

  @override
  String get portalFactory => 'المصنع';

  @override
  String get portalNoFactory => 'بدون مصنع';

  @override
  String get portalConnect => 'تسجيل الدخول';

  @override
  String get portalConnected => 'تم تسجيل الدخول إلى البوابة';

  @override
  String get portalDisconnect => 'قطع الاتصال';

  @override
  String get portalDisconnected => 'أُزيل اتصال البوابة';

  @override
  String get portalNoConnections =>
      'لا يوجد تسجيل دخول للبوابة بعد. سجّل الدخول بمستخدم بوابة الضرائب لترى أوراق شركتك.';

  @override
  String get portalCompany => 'الشركة';

  @override
  String get portalPapers => 'الأوراق';

  @override
  String get portalSearch => 'ابحث في الأوراق';

  @override
  String get portalType => 'النوع';

  @override
  String get portalFrom => 'من';

  @override
  String get portalTo => 'إلى';

  @override
  String get portalNumber => 'الرقم';

  @override
  String get portalReceiver => 'المستلم';

  @override
  String get portalDate => 'التاريخ';

  @override
  String get portalStatus => 'الحالة';

  @override
  String get portalTotal => 'الإجمالي';

  @override
  String get portalOpen => 'فتح';

  @override
  String get portalDownload => 'تنزيل';

  @override
  String get portalPrint => 'طباعة';

  @override
  String get portalEmpty => 'لا أوراق مطابقة.';

  @override
  String get portalSelectConnection => 'تسجيل دخول الشركة';

  @override
  String get portalAccept => 'قبول';

  @override
  String get portalReject => 'رفض';

  @override
  String get portalCancelPaper => 'إلغاء الورقة';

  @override
  String get portalReason => 'السبب';

  @override
  String get portalReasonHint => 'السبب الذي تسجله البوابة لهذا القرار';

  @override
  String get portalActionDone => 'سجلت البوابة قرارك';

  @override
  String get portalControlHint =>
      'تحكم في هذه الورقة من Flow عبر تسجيل دخولك الخاص للبوابة: اقبلها، أو ارفضها أو ألغها مع ذكر السبب.';

  @override
  String get navPortal => 'البوابة';

  @override
  String get auditActionBrowseNavArchive => 'تصفّح أرشيف نافيجن';

  @override
  String get auditActionPortalConnect => 'سجّل الدخول إلى بوابة الضرائب';

  @override
  String get auditActionPortalDisconnect => 'قطع اتصال بوابة الضرائب';

  @override
  String get auditActionPortalListPapers => 'عرض أوراق بوابة الضرائب';

  @override
  String get auditActionPortalOpenPdf => 'فتح ملف PDF من بوابة الضرائب';

  @override
  String get auditActionTestSource => 'اختبر مصدر نافيجن';

  @override
  String get auditEntityPortalConnection => 'اتصال بوابة الضرائب';

  @override
  String get pdfFormPrintFull => 'طباعة الورقة كاملة (نموذج PDF)';

  @override
  String get pdfFormPrintInputs => 'طباعة المدخلات فقط (نموذج مطبوع)';

  @override
  String get pdfFormTitle => 'نموذج PDF المطبوع';

  @override
  String get pdfFormHint =>
      'ارفع نموذج الورقة كملف PDF، أو صوّر الورقة أو امسحها ضوئيًا (PNG أو JPEG). النظام يمسح حقولها — والمسح أو الصورة يُقرأ بقراءة الحروف والعناوين والمربعات الفارغة معًا — وأنت تؤكدها وتحدد مرحلة التوقيع في كل مربع توقيع. أوراق هذا النوع تملأ الحقول هنا وتطبع على النموذج نفسه.';

  @override
  String get pdfFormUpload => 'رفع PDF أو مسح أو صورة';

  @override
  String pdfFormScanned(Object count) {
    return 'تم مسح النموذج: وُجد $count حقل';
  }

  @override
  String get pdfFormScanNote =>
      'هذا الملف مسح ضوئي ولم تُقرأ منه حقول. جرّب صورة أوضح ومستقيمة تشمل الصفحة كاملة، أو ارفع الأصل الرقمي.';

  @override
  String get pdfFormOcrNote =>
      'هذه الحقول مقترحة من قراءة المسح أو الصورة. تأكد أن كل مربع فوق فراغه — اسحبه على معاينة الصفحة أو عدّل أرقامه — ثم احفظ الخريطة.';

  @override
  String pdfFormConfidence(Object percent) {
    return 'ثقة القراءة $percent٪';
  }

  @override
  String get pdfFormConfirmOnWeb =>
      'أكّد خريطة الحقول وعدّلها على الويب، ثم تملأ أوراق هذا النوع وتوقّع في هذه المربعات.';

  @override
  String get pdfFormKindText => 'نص';

  @override
  String get pdfFormKindNumber => 'رقم';

  @override
  String get pdfFormKindDate => 'تاريخ';

  @override
  String get pdfFormKindCheckbox => 'خانة اختيار';

  @override
  String get pdfFormKindSignature => 'توقيع';

  @override
  String get auditActionPdfFormRender => 'طبع الورقة على نموذجها';

  @override
  String get auditActionPdfTemplateMap => 'حفظ خريطة حقول نموذج الورقة';

  @override
  String get auditActionPdfTemplateUpload => 'رفع قالب نموذج الورقة';

  @override
  String get canvasKindSubflow => 'استدعاء ورقة';

  @override
  String get canvasSubflowType => 'نوع الورقة المستدعاة';

  @override
  String get canvasSubflowHint =>
      'تنتظر الورقة هنا بينما تسير ورقة مرتبطة من هذا النوع في دورتها. الاكتمال يسلك الطرف الصحيح، والإرجاع أو الإلغاء يسلك الطرف الآخر.';

  @override
  String get canvasSubflowBranchTrue => 'اكتملت الورقة المرتبطة';

  @override
  String get canvasSubflowBranchFalse => 'لم تكتمل الورقة المرتبطة';

  @override
  String canvasSubflowWaiting(Object type) {
    return 'بانتظار $type';
  }

  @override
  String get detailKindSubflowStart => 'أُصدرت ورقة مرتبطة';

  @override
  String get detailKindSubflowTrue => 'اكتملت الورقة المرتبطة';

  @override
  String get detailKindSubflowFalse => 'لم تكتمل الورقة المرتبطة';

  @override
  String get notifprefsEventDraftCreatedForYou => 'مسودة أُنشئت لي';

  @override
  String get notifprefsEventDocumentForwarded => 'ورقة حُوّلت إليّ';

  @override
  String get notifprefsEventDocumentReassigned => 'ورقة أُعيد إسنادها إليّ';

  @override
  String get notifprefsEventBreakGlass => 'استخدام وصول طارئ';

  @override
  String get notifprefsEventAnnouncement => 'الإعلانات';

  @override
  String get notifprefsEventDelegationRequested => 'طلب تفويض مني';

  @override
  String get notifprefsEventPaperTransferred => 'تسليم أصل ورقة لي';

  @override
  String get notifprefsEventPaperSpawned => 'إنشاء ورقة مرتبطة';

  @override
  String get notifprefsEventAutomationNotify => 'إشعارات الأتمتة';

  @override
  String get notifprefsEventAutomationRunFailed => 'فشل تشغيل أتمتة';

  @override
  String get adminDescPendingChanges =>
      'تغييرات الصلاحيات التي توسّع الوصول، في انتظار شخص ثانٍ يراجعها قبل أن تُطبَّق.';

  @override
  String get navPendingChanges => 'تغييرات في الانتظار';

  @override
  String get pendingChangesAfter => 'بعد';

  @override
  String get pendingChangesAll => 'الكل';

  @override
  String get pendingChangesApprove => 'اعتماد وتطبيق';

  @override
  String get pendingChangesApproveHint =>
      'يُطبَّق التغيير كما هو معروض تمامًا، باسم من اقترحه.';

  @override
  String get pendingChangesApproveTitle => 'اعتماد هذا التغيير؟';

  @override
  String get pendingChangesApproved => 'اعتُمد وطُبِّق.';

  @override
  String get pendingChangesBefore => 'قبل';

  @override
  String get pendingChangesCancelHint =>
      'لا يُطبَّق شيء، ويخرج الاقتراح من قائمة الانتظار.';

  @override
  String get pendingChangesCancelMine => 'سحب';

  @override
  String get pendingChangesCancelTitle => 'سحب هذا التغيير؟';

  @override
  String get pendingChangesCancelled => 'سُحب، ولم يُطبَّق شيء.';

  @override
  String get pendingChangesCheckedBy => 'راجعه';

  @override
  String get pendingChangesClassificationExpansion => 'يوسّع الصلاحيات';

  @override
  String get pendingChangesClassificationNeutral => 'لا تغيير في الصلاحيات';

  @override
  String get pendingChangesClassificationRestrictive => 'يضيّق الصلاحيات';

  @override
  String get pendingChangesClassificationUnclassifiable => 'تعذّر إثبات أمانه';

  @override
  String get pendingChangesDecisionNote => 'ملحوظة القرار';

  @override
  String get pendingChangesDiff => 'ما الذي يتغيّر';

  @override
  String get pendingChangesDirectionExpansion => 'يوسّع';

  @override
  String get pendingChangesDirectionNeutral => 'محايد';

  @override
  String get pendingChangesDirectionRestrictive => 'يضيّق';

  @override
  String get pendingChangesDirectionUnknown => 'غير مؤكد';

  @override
  String get pendingChangesEmpty => 'لا شيء في انتظار المراجعة.';

  @override
  String get pendingChangesEmptyHint =>
      'حين يوسّع تغييرٌ ما الصلاحيات، سيبقى هنا حتى يعتمده شخص ثانٍ.';

  @override
  String get pendingChangesKindAccessRequest => 'طلب صلاحيات';

  @override
  String get pendingChangesKindAccountAccess => 'صلاحيات حساب';

  @override
  String get pendingChangesKindCapability => 'قدرة';

  @override
  String get pendingChangesKindConfigImport => 'استيراد الإعدادات';

  @override
  String get pendingChangesKindPaperPermissions => 'صلاحيات الأوراق';

  @override
  String get pendingChangesKindRole => 'دور';

  @override
  String get pendingChangesKindRules => 'قاعدة';

  @override
  String get pendingChangesLockoutRisk =>
      'قد لا يبقى من يستطيع مراجعة التغييرات';

  @override
  String get pendingChangesMine => 'تغييراتي';

  @override
  String get pendingChangesNoDiff => 'لم يُسجَّل فرق سطرًا بسطر.';

  @override
  String get pendingChangesProposedBy => 'اقترحه';

  @override
  String get pendingChangesReason => 'السبب (اختياري)';

  @override
  String get pendingChangesReasonHint =>
      'يُكتب في السجل ويصل إلى من اقترح التغيير.';

  @override
  String get pendingChangesReasons => 'لماذا ينتظر';

  @override
  String get pendingChangesReject => 'رفض';

  @override
  String get pendingChangesRejectHint => 'لا يُطبَّق شيء، ويُبلَّغ من اقترحه.';

  @override
  String get pendingChangesRejectTitle => 'رفض هذا التغيير؟';

  @override
  String get pendingChangesRejected => 'رُفض، ولم يُطبَّق شيء.';

  @override
  String get pendingChangesSelfBenefit => 'من اقترح التغيير يستفيد منه';

  @override
  String get pendingChangesStatusApproved => 'اعتُمد';

  @override
  String get pendingChangesStatusCancelled => 'سُحب';

  @override
  String get pendingChangesStatusConflict => 'لم يعد قابلًا للتطبيق';

  @override
  String get pendingChangesStatusPending => 'في الانتظار';

  @override
  String get pendingChangesStatusRejected => 'رُفض';

  @override
  String get pendingChangesSubmitted =>
      'لم يُطبَّق بعد: هذا يوسّع الصلاحيات، فهو في انتظار شخص ثانٍ يراجعه في «تغييرات في الانتظار».';

  @override
  String get pendingChangesSubtitle =>
      'التغيير الذي يوسّع ما يستطيع شخص فعله لا يُطبَّق فورًا. يراجعه هنا أولًا شخص غير من اقترحه، وغير من يستفيد منه.';

  @override
  String get pendingChangesTitle => 'تغييرات في الانتظار';

  @override
  String get pendingChangesToCheck => 'للمراجعة';

  @override
  String get destinationsAllowPrivate =>
      'قد يُحلّ هذا العنوان داخل الشبكة المحلية';

  @override
  String get destinationsAllowPrivateAck =>
      'أفهم أن فلو قد يتصل داخل الشبكة المحلية لهذا العنوان بالضبط.';

  @override
  String get destinationsApprove => 'اعتماد';

  @override
  String get destinationsDecided => 'تم الحفظ';

  @override
  String get destinationsEmpty => 'لا عنوان هنا';

  @override
  String get destinationsEndpointWaiting =>
      'حُفظت نقطة الاتصال. عنوانها في انتظار الاعتماد، فلن يناديها فلو بعد.';

  @override
  String get destinationsFilterAll => 'كل العناوين';

  @override
  String get destinationsHint =>
      'لا ينادي فلو إلا عنوانًا اعتمده مسؤول التكاملات كما هو مكتوب تمامًا: البروتوكول والمضيف والمنفذ والمسار. العنوان المنتظر أو الملغي لا يتلقى أي نداء.';

  @override
  String get destinationsNote => 'ملاحظة لمن يعتمد';

  @override
  String get destinationsPendingReason =>
      'في انتظار اعتماد مسؤول لهذا العنوان؛ لا يناديه فلو بعد.';

  @override
  String get destinationsPrivateBadge => 'قد يُحلّ داخل الشبكة المحلية';

  @override
  String get destinationsPurpose => 'لأي غرض';

  @override
  String get destinationsPurposeKindAutomationWebhook => 'خطاف أتمتة';

  @override
  String get destinationsPurposeKindIntegrationEndpoint => 'نقطة اتصال ربط';

  @override
  String get destinationsPurposeKindManual => 'شيء آخر';

  @override
  String get destinationsPurposeKindOdataSource => 'مصدر نظام';

  @override
  String get destinationsQueueHint =>
      'الاعتماد يشمل البروتوكول والمضيف والمنفذ والمسار المعروضة فقط، ولا شيء آخر على ذلك المضيف.';

  @override
  String get destinationsQueueTitle => 'قائمة الاعتماد';

  @override
  String get destinationsReject => 'رفض';

  @override
  String get destinationsRequest => 'اطلب الاعتماد';

  @override
  String get destinationsRequestedApproved => 'هذا العنوان معتمد بالفعل.';

  @override
  String get destinationsRequestedPending =>
      'سُجّل منتظرًا. لن يناديه فلو حتى يعتمده مسؤول.';

  @override
  String get destinationsRequestedRevoked =>
      'هذا العنوان أُلغي. لن يناديه فلو.';

  @override
  String destinationsRequestedBy(Object name) {
    return 'طلبه $name';
  }

  @override
  String get destinationsRevoke => 'إلغاء';

  @override
  String get destinationsRevokedReason =>
      'ألغى مسؤول هذا العنوان؛ لا يناديه فلو.';

  @override
  String get destinationsSelectHint =>
      'اختيار عنوان معتمد يملأ عنوان الخدمة. العنوان الجديد يُسجَّل منتظرًا عند حفظ المصدر.';

  @override
  String get destinationsSelectLabel => 'عنوان معتمد';

  @override
  String get destinationsSelectNew => 'اكتب عنوانًا جديدًا بالأسفل';

  @override
  String get destinationsSourceWaiting =>
      'حُفظ المصدر. عنوانه في انتظار الاعتماد، فلن يناديه فلو بعد.';

  @override
  String get destinationsStatusKindApproved => 'معتمد';

  @override
  String get destinationsStatusKindPending => 'في انتظار الاعتماد';

  @override
  String get destinationsStatusKindRevoked => 'ملغي';

  @override
  String get destinationsTitle => 'العناوين التي يستطيع فلو مناداتها';

  @override
  String get destinationsUrl => 'العنوان';

  @override
  String get destinationsUrlHint =>
      'العنوان كاملاً، بما فيه جزء الشركة إن وُجد. الطلب يسجّله منتظرًا؛ ولا يُنادى حتى يُعتمد.';

  @override
  String get extrasFollow => 'تابع هذا المستند';

  @override
  String get extrasUnfollow => 'تتابعه — أوقف';

  @override
  String extrasFollowers(Object count) {
    return '$count يتابعونه';
  }

  @override
  String get extrasAmountWords => 'المبلغ بالحروف';

  @override
  String get extrasQrHint => 'امسح لفتح هذا المستند في Flow.';

  @override
  String get extrasRecurring => 'اجعله متكرراً';

  @override
  String get extrasRecurringMake => 'ابدأ التكرار';

  @override
  String get extrasCadenceWeekly => 'أسبوعياً';

  @override
  String get extrasCadenceMonthly => 'شهرياً';

  @override
  String get extrasCadenceQuarterly => 'ربع سنوي';

  @override
  String get extrasCadenceYearly => 'سنوياً';

  @override
  String get extrasPaused => 'موقوف';

  @override
  String get extrasPause => 'إيقاف مؤقت';

  @override
  String get extrasResume => 'استئناف';

  @override
  String get extrasDelete => 'حذف';

  @override
  String get extrasFailed => 'لم يتم ذلك. حاول مجدداً.';

  @override
  String extrasBulkSelected(Object count) {
    return 'تم اختيار $count';
  }

  @override
  String extrasBulkConfirm(Object count) {
    return 'اعتماد $count مستنداً؟';
  }

  @override
  String extrasBulkDone(Object count, Object total) {
    return 'اعتُمد $count من $total';
  }

  @override
  String get canvasAutobuild => 'بناء تلقائي للدورة';

  @override
  String get canvasAutobuildHint =>
      'أعد بناء هذه اللوحة من معتمديها بالترتيب، مع معتمد إضافي اختياري فوق مبلغ معين. تصل غير محفوظة للمراجعة.';

  @override
  String get canvasAutobuildThreshold => 'فوق هذا المبلغ، أضف';

  @override
  String get canvasAutobuildThresholdRole => 'معتمد إضافي';

  @override
  String get canvasAutobuildBuild => 'ابنِ';

  @override
  String get canvasAutobuildDone => 'بُنيت اللوحة — راجعها ثم احفظ';

  @override
  String get canvasAutobuildConfirm =>
      'سيستبدل هذا اللوحة المرسومة بالمُولّدة. المستندات على المسار القديم تبقى عليه.';

  @override
  String get canvasCopyCycle => 'انسخ هذه الدورة';

  @override
  String get canvasCopyDone => 'نُسخت الدورة';

  @override
  String get canvasNodeComments => 'تعليقات البطاقة';

  @override
  String notificationsEventsFollowedPaperUpdate(Object type, Object number) {
    return 'تحرك مستند تتابعه: $type $number';
  }

  @override
  String notificationsEventsRecurringPaperCreated(Object type) {
    return 'تم إنشاء مستندك المتكرر $type';
  }

  @override
  String get notifprefsEventFollowedPaperUpdate => 'يتحرك مستند أتابعه';

  @override
  String get notifprefsEventRecurringPaperCreated => 'يُنشأ مستندي المتكرر';

  @override
  String get accountSingleSession => 'جلسة واحدة فقط';

  @override
  String get accountSingleSessionHint =>
      'تسجيل الدخول في أي مكان يسجّل الخروج من كل الأجهزة الأخرى. تفعيل هذا يسجّل الخروج منها الآن.';

  @override
  String get notifprefsEventChatMention => 'يشير إليّ أحدهم في ورقة';

  @override
  String get notificationsEventsChatMention => 'تمت الإشارة إليك في ورقة';

  @override
  String get evChatMention => 'تمت الإشارة إليك في ورقة';

  @override
  String get notifprefsQuietTitle => 'ساعات الهدوء';

  @override
  String get notifprefsQuietHint =>
      'تُحجز الإشعارات الخارجية والتنبيهات المباشرة في هذه الساعات؛ الإشعارات نفسها تصل هنا.';

  @override
  String get notifprefsQuietFrom => 'من';

  @override
  String get notifprefsQuietTo => 'إلى';

  @override
  String get notifprefsQuietSave => 'حفظ ساعات الهدوء';

  @override
  String get notifprefsQuietSnooze => 'كتم الإشعارات مؤقتًا';

  @override
  String get notifprefsQuietSnooze1h => 'ساعة';

  @override
  String get notifprefsQuietSnoozeTomorrow => 'حتى الغد 7:00';

  @override
  String get notifprefsQuietSnoozeOff => 'إلغاء الكتم';

  @override
  String get notifprefsQuietSnoozedUntil => 'مكتومة حتى';

  @override
  String get flowForecast => 'متوقع أن تنتهي بحلول';

  @override
  String flowForecastBasis(String samples) {
    return 'من $samples مرحلة محسومة في هذه الدورة';
  }

  @override
  String get flowWaitingReason => 'منتظرة لأن';

  @override
  String flowWaitingReasonBy(String name) {
    return '— $name';
  }

  @override
  String get flowWaitingReasonLabel => 'لماذا تنتظر هذه الورقة؟';

  @override
  String get flowWaitingReasonPlaceholder => 'مثال: بانتظار فاتورة المورد';

  @override
  String get flowWaitingReasonSave => 'حفظ السبب';

  @override
  String get flowWaitingReasonClear => 'مسح';

  @override
  String get chatMentionLabel => 'الإشارة إلى شخص';

  @override
  String get chatMentionHint =>
      'اكتب @ وجزءًا من الاسم، ثم اختر الشخص. سيصله إشعار. لا يمكن الإشارة إلا لمن يستطيع فتح هذه الورقة.';

  @override
  String get chatMentionNone => 'لا أحد يطابق';

  @override
  String chatMentioned(String names) {
    return 'تمت الإشارة إلى: $names';
  }

  @override
  String get csvImportTitle => 'الاستيراد من جدول بيانات';

  @override
  String get csvImportSubtitle =>
      'استورد حسابات أو أوراقًا من جدول بيانات، بعد فحص كل سطر قبل كتابة أي شيء.';

  @override
  String get csvImportUsers => 'الحسابات';

  @override
  String get csvImportPapers => 'الأوراق';

  @override
  String get csvImportUsersBody =>
      'الأعمدة: email وfull_name، واختياريًا job_title وlocale (en أو ar) وsite_code وdepartment_name. تصل الحسابات معطّلة وبدون أي أدوار أو صلاحيات عدا الدور الأساسي. لا تُستورد كلمات المرور من ملف أبدًا.';

  @override
  String get csvImportPapersBody =>
      'الأعمدة: type_code وsite_code وsummary، واختياريًا amount وcurrency وعمود field_<key> لكل حقل في النموذج (مثل field_payee). تصل الأوراق كمسودات خاصة بك، جاهزة للمراجعة والإرسال.';

  @override
  String get csvImportOrPaste => 'الصق محتوى CSV هنا';

  @override
  String get csvImportPreview => 'فحص الملف';

  @override
  String get csvImportChecking => 'جارٍ الفحص…';

  @override
  String get csvImportCommit => 'استيراد السطور الجاهزة';

  @override
  String get csvImportPreviewTitle => 'ما سيفعله هذا الاستيراد';

  @override
  String get csvImportDoneTitle => 'ما فعله هذا الاستيراد';

  @override
  String csvImportSummary(
    String total,
    String ready,
    String created,
    String failed,
  ) {
    return '$total سطرًا: $ready جاهز، و$created تم إنشاؤه، و$failed به أخطاء.';
  }

  @override
  String get csvImportReady => 'جاهز';

  @override
  String get csvImportCreated => 'تم إنشاؤه';

  @override
  String get csvImportError => 'خطأ';

  @override
  String csvImportImported(String created, String failed) {
    return 'انتهى الاستيراد: تم إنشاء $created، و$failed به أخطاء.';
  }

  @override
  String get globalSearchTitle => 'البحث في الأوراق';

  @override
  String get globalSearchHint => 'الرقم أو الملخص أو المبلغ أو الشخص أو المرفق';

  @override
  String get globalSearchEmpty => 'لا توجد ورقة يمكنك فتحها تطابق ذلك.';

  @override
  String get stagePermissionsTitle => 'صلاحيات المرحلة';

  @override
  String stageViewRoles(String roles) {
    return 'يمكنه العرض: $roles';
  }

  @override
  String stageEditRoles(String roles) {
    return 'يمكنه التعديل: $roles';
  }

  @override
  String stageViewPeople(String count) {
    return 'يمكنه العرض: $count أشخاص';
  }

  @override
  String stageEditPeople(String count) {
    return 'يمكنه التعديل: $count أشخاص';
  }

  @override
  String get stageAccessView => 'يمكنك عرض هذه الورقة في هذه المرحلة';

  @override
  String get stageAccessEdit => 'يمكنك عرض هذه الورقة وتعديلها في هذه المرحلة';

  @override
  String get cycleHealthTitle => 'صحة الدورة';

  @override
  String cycleHealthScore(String score) {
    return 'الدرجة $score / 100';
  }

  @override
  String get cycleHealthNoScore => 'لا توجد مرحلة منتهية بعد';

  @override
  String cycleHealthReturnRate(String rate) {
    return 'معدل الإرجاع $rate%';
  }

  @override
  String cycleHealthAvgStage(String hours) {
    return 'متوسط المرحلة $hours ساعة';
  }

  @override
  String cycleHealthBlocking(String step, String count) {
    return 'المعطِّلة: المرحلة $step، $count تنتظر';
  }

  @override
  String get cycleHealthBlockingNone => 'لا شيء ينتظر';

  @override
  String get csvImportChooseFile => 'اختيار ملف CSV أو Excel ‏(.xlsx) أو PDF';

  @override
  String csvImportChosen(String name) {
    return 'الملف المختار: $name';
  }

  @override
  String get csvImportUnsupportedFile =>
      'اختر ملف CSV أو Excel ‏(.xlsx) أو PDF فيه نص قابل للقراءة. لا يمكن استيراد غيرها كسطور، وملف PDF الممسوح ضوئيًا لا نص فيه يُقرأ.';

  @override
  String get csvImportFileTooLarge =>
      'هذا الملف أكبر من 1 ميغابايت. قسّمه واستورد كل جزء على حدة.';

  @override
  String get demoDataTitle => 'بيانات تجريبية';

  @override
  String get demoDataHint =>
      'أنشئ مسودات تجريبية موسومة بوضوح لاستكشاف Flow، ثم احذفها بإجراء واحد. هي مسوداتك الخاصة ولا تُرسل أبدًا.';

  @override
  String demoDataCount(String count) {
    return '$count مسودة تجريبية';
  }

  @override
  String get demoDataCreate => 'إنشاء أوراق تجريبية';

  @override
  String get demoDataRemove => 'حذف الأوراق التجريبية';

  @override
  String get demoDataDone => 'تم تحديث البيانات التجريبية';

  @override
  String demoDataSkipped(String types) {
    return 'تم تخطي بعض الأنواع: $types';
  }

  @override
  String get demoDataRefused =>
      'إدارة البيانات التجريبية متاحة فقط لأعلى مستوى اعتماد.';

  @override
  String get demoDataTenantOn =>
      'الموقع التجريبي مفعّل: تُنشأ الأوراق التجريبية الجديدة هناك، بعيدًا عن المواقع الحقيقية.';

  @override
  String get demoDataTenantOff =>
      'الموقع التجريبي غير مفعّل: تُنشأ الأوراق التجريبية في موقعك.';

  @override
  String get demoDataTenantTurnOn => 'تفعيل الموقع التجريبي';

  @override
  String get demoDataTenantTurnOff => 'إيقاف الموقع التجريبي';

  @override
  String get emailPaperTitle => 'ورقة من بريد إلكتروني';

  @override
  String get emailPaperHint =>
      'الصق بريدًا أرسلته بنفسك بصيغته الخام. العنوان مثل [CDV] ثم العنوان، وسطور المبلغ والعملة في النص تصبح بيانات الورقة.';

  @override
  String get emailPaperRaw => 'البريد الخام';

  @override
  String get emailPaperAction => 'إنشاء مسودة ورقة';

  @override
  String get emailPaperDone => 'أُنشئت مسودة الورقة من البريد.';

  @override
  String get emailPaperReplayed =>
      'هذا البريد تحوّل إلى ورقة من قبل؛ لم يتكرر شيء.';

  @override
  String emailPaperAttachmentsStored(String count) {
    return 'تم حفظ $count مرفق.';
  }

  @override
  String emailPaperAttachmentsRefused(String count) {
    return 'تم رفض $count مرفق.';
  }

  @override
  String get emailPaperFailed => 'تعذّر تحويل هذا البريد إلى ورقة.';

  @override
  String get whatsappTitle => 'تنبيهات واتساب';

  @override
  String get whatsappHint => 'أرسل رسالة واتساب، أو افتح واتساب للإرسال بنفسك.';

  @override
  String get whatsappPhone => 'رقم الهاتف مع كود الدولة';

  @override
  String get whatsappMessage => 'الرسالة';

  @override
  String get whatsappSend => 'أرسل أو احصل على الرابط';

  @override
  String get whatsappReady => 'الإرسال التلقائي عبر واتساب مُهيأ.';

  @override
  String get whatsappMissing =>
      'الإرسال التلقائي غير مُهيأ؛ افتح الرابط للإرسال من واتساب الخاص بك.';

  @override
  String get whatsappOpened => 'تم فتح واتساب.';

  @override
  String get whatsappInvalidPhone => 'أدخل رقم هاتف مع كود الدولة.';

  @override
  String get whatsappTemplateParameters => 'قيم القالب، قيمة في كل سطر';

  @override
  String get whatsappTemplateParametersHint =>
      'بترتيب القالب، للإرسال التلقائي فقط. اتركها فارغة إذا لم يكن للقالب قيم؛ والرسالة أعلاه للرابط اليدوي.';

  @override
  String get whatsappTemplateParametersTooMany =>
      'بحد أقصى 10 قيم للقالب، كل قيمة 500 حرف على الأكثر.';

  @override
  String get whatsappDeliveries => 'أحدث عمليات التسليم';

  @override
  String get whatsappNoDeliveries =>
      'لا رسائل واتساب أُرسلت من رقم الشركة بعد.';

  @override
  String get whatsappDeliverySent => 'أُرسلت';

  @override
  String get whatsappDeliveryDelivered => 'تم التسليم';

  @override
  String get whatsappDeliveryRead => 'تمت القراءة';

  @override
  String get whatsappDeliveryFailed => 'فشلت';

  @override
  String whatsappDeliveryError(String code) {
    return 'خطأ ميتا $code';
  }

  @override
  String get canvasTestRun => 'تجربة المسار';

  @override
  String get canvasTestRunHint =>
      'جرّب المسار بقيم تجريبية. هذا يمشي على الرسم فقط — لا يُحفظ شيء ولا يُرسل ولا يُعتمد.';

  @override
  String get canvasTestRunGo => 'تشغيل التجربة';

  @override
  String get canvasTestRunClear => 'مسح';

  @override
  String get canvasTestRunStopEnd => 'ينتهي المسار هنا.';

  @override
  String get canvasTestRunStopNoEdge =>
      'يتوقف المسار هنا — لا خط يخرج من هذه البطاقة.';

  @override
  String canvasTestRunStopMissingSide(String side) {
    return 'طرف «$side» بلا خط مرسوم، فيتوقف المسار هنا.';
  }

  @override
  String get canvasTestRunStopLoopLimit =>
      'المسار يدور في حلقة، فتوقفت التجربة.';

  @override
  String get canvasTestRunStopEmpty => 'أضف بطاقة لتجربة مسار.';

  @override
  String get canvasSideTrue => 'تحقّق';

  @override
  String get canvasSideFalse => 'لم يتحقّق';

  @override
  String get canvasSideBody => 'تكرار';

  @override
  String get canvasSideDone => 'انتهى';

  @override
  String get automationCanvasViewSubtitle =>
      'المُشغِّل، والشروط التي يفحصها، وما يفعله. اسحب البطاقات واربطها، والأسهم تُظهر اتجاه سير التشغيل.';

  @override
  String get automationCanvasEmpty =>
      'لا بطاقات في هذا المسار بعد. أضف بطاقة للبدء.';

  @override
  String get biometricTitle => 'قفل البصمة';

  @override
  String get biometricHint => 'اطلب بصمتك أو وجهك عند فتح التطبيق.';

  @override
  String get biometricNotEnrolled =>
      'لا توجد بصمة أو وجه مُعدّ على هذا الهاتف بعد.';

  @override
  String get biometricUnavailable => 'البصمة غير متاحة على هذا الهاتف.';

  @override
  String get biometricUnlock => 'فتح القفل';

  @override
  String get biometricUsePassword => 'استخدام كلمة المرور بدلًا من ذلك';

  @override
  String get biometricReason => 'أكّد هويتك لفتح Flow';

  @override
  String get canvasUndo => 'تراجع';

  @override
  String get canvasRedo => 'إعادة';

  @override
  String canvasConnectSide(Object side) {
    return 'ربط: $side';
  }

  @override
  String canvasConnectHintSide(Object side) {
    return 'ترسم خط «$side» — اضغط البطاقة التي يؤدي إليها.';
  }

  @override
  String canvasSideTaken(Object side) {
    return 'طرف «$side» مربوط بالفعل. احذف ذلك الخط قبل رسم غيره.';
  }

  @override
  String get canvasLinks => 'الروابط';

  @override
  String get automationCanvasUnsaved => 'تغييرات غير محفوظة';

  @override
  String get canvasNodeCommentsEmpty => 'لا تعليقات على هذه البطاقة بعد.';

  @override
  String get canvasNodeCommentHint =>
      'اترك ملحوظة على هذه البطاقة للمدير التالي…';

  @override
  String get canvasNodeCommentAdd => 'أضف تعليقاً';

  @override
  String get canvasQuorum => 'عدد الموافقين المطلوب (بالتوازي)';

  @override
  String get canvasQuorumHint =>
      'كم موافق مختلف تحتاج هذه المرحلة قبل أن تتحرك الورقة. ١ هي الموافقة الفردية المعتادة.';

  @override
  String get canvasStagePermissions => 'صلاحيات المرحلة';

  @override
  String get canvasStagePermissionsHint =>
      'بخلاف صاحب المرحلة: من يمكنه فتح هذه الورقة أثناء وجودها في هذه المرحلة، ومن يمكنه تعديل محتواها هناك. التعديل لا يعني الاعتماد أبدًا.';

  @override
  String get canvasStageViewRoles => 'يمكنه العرض — الأدوار';

  @override
  String get canvasStageEditRoles => 'يمكنه التعديل — الأدوار';

  @override
  String get canvasStageViewPeople => 'يمكنه العرض — الأشخاص';

  @override
  String get canvasStageEditPeople => 'يمكنه التعديل — الأشخاص';

  @override
  String get canvasStagePermissionsNone => 'لا أحد إضافي';

  @override
  String get canvasLeadsTo => 'يؤدي إلى';

  @override
  String get canvasNeedsStage =>
      'تحتاج الدورة إلى مرحلة اعتماد أو استدعاء ورقة واحدة على الأقل.';

  @override
  String get canvasNodeNeedsLabel => 'كل بطاقة تحتاج إلى اسم.';

  @override
  String get canvasSubflowNeedsType =>
      'مرحلة استدعاء الورقة تحتاج إلى نوع الورقة التي تستدعيها.';

  @override
  String get canvasQuorumPerson =>
      'المرحلة الممنوحة لشخص مسمّى واحد لا يمكن أن تحتاج إلى عدد موافقين.';

  @override
  String get canvasConditionInvalid =>
      'شرط التفرّع يحتاج إلى مفتاح حقل ومقارنة وقيمة.';

  @override
  String canvasValidationNoHolder(String label) {
    return '$label ليس لها مسؤول بعد';
  }

  @override
  String get canvasUnsavedChanges => 'تغييرات غير محفوظة';

  @override
  String get canvasDiscardChanges => 'تجاهل التغييرات';

  @override
  String get canvasPublishDraft => 'نشر المسودة';

  @override
  String get canvasRollback => 'الرجوع لهذه النسخة';

  @override
  String canvasHeldByRole(String role) {
    return '$role';
  }

  @override
  String canvasHeldByNamed(String names) {
    return 'وأيضًا ممنوحة لـ $names';
  }

  @override
  String get canvasHeldByNobody => 'لا يوجد من يحملها بعد';

  @override
  String get canvasGrantOnePerson => 'أعطِ هذه المرحلة لشخص محدد';

  @override
  String get canvasOpenGrantRule => 'افتح القاعدة التي تمنحها';

  @override
  String get canvasNameSeparator => '، ';

  @override
  String get canvasNodeLabelTooLong => 'اسم البطاقة ٨٠ حرفًا على الأكثر.';

  @override
  String get canvasTooManyCards => 'الدورة تحمل ٨٠ بطاقة و٢٠٠ وصلة على الأكثر.';

  @override
  String get canvasTemplates => 'قوالب الدورات';

  @override
  String get canvasTemplatesHint =>
      'نقطة بداية مسماة، تُبنى على اللوحة لتراجعها قبل الحفظ.';

  @override
  String get canvasTemplateSimple => 'اعتماد بسيط';

  @override
  String get canvasTemplatePayment => 'سند صرف';

  @override
  String get canvasTemplatePurchase => 'طلب شراء';

  @override
  String get canvasTemplateExecutive => 'اعتماد تنفيذي';

  @override
  String get canvasValidationTitle => 'فحص مباشر';

  @override
  String get canvasValidationOk => 'لا توجد مشاكل في هذه اللوحة';

  @override
  String canvasValidationDuplicateId(String label) {
    return 'بطاقتان تحملان نفس المعرف: $label';
  }

  @override
  String canvasValidationDuplicateEdge(String label) {
    return 'نفس الوصلة مرسومة مرتين من $label';
  }

  @override
  String get canvasValidationDanglingEdge =>
      'وصلة تشير إلى بطاقة غير موجودة على اللوحة';

  @override
  String canvasValidationSelfEdge(String label) {
    return '$label تشير إلى نفسها';
  }

  @override
  String canvasValidationBranchSides(String label) {
    return '$label تحتاج وصلة صحيحة واحدة ووصلة خاطئة واحدة بالضبط';
  }

  @override
  String canvasValidationBranchWithoutCondition(String label) {
    return '$label لديها وصلة صح/خطأ بدون شرط';
  }

  @override
  String canvasValidationTooManyOutgoing(String label) {
    return '$label تشير إلى أكثر من مرحلة تالية واحدة';
  }

  @override
  String canvasValidationUnreachable(String label) {
    return 'لا يمكن الوصول إلى $label من البداية';
  }

  @override
  String canvasOwnerWorkload(String count) {
    return '$count مستند بانتظار هذا المسؤول';
  }

  @override
  String get configTransferEntitiesOutboundDestination =>
      'وجهات الاتصال الخارجية (بانتظار الاعتماد)';

  @override
  String get configTransferEntitiesSodRule => 'قواعد فصل المهام';

  @override
  String get configTransferEntitiesNotificationPrefs =>
      'ساعات هدوء التنبيهات وكتمها';

  @override
  String get configTransferEntitiesDepartmentManager => 'مديرو الأقسام';

  @override
  String get nameField => 'الاسم';

  @override
  String get errorsBadRequest =>
      'تعذّرت قراءة الطلب. لم يُحفظ شيء؛ راجع القيم وحاول مرة أخرى.';

  @override
  String get errorsPasswordChangeRequired => 'غيّر كلمة المرور قبل أن تكمل.';

  @override
  String get errorsTooBusy =>
      'النظام مشغول بعملية أخرى. انتظر قليلًا وحاول مرة أخرى.';

  @override
  String get errorsFieldNoDigits => 'الاسم لا يحتوي أرقامًا.';

  @override
  String get errorsFieldNoControl => 'احذف محارف التحكم المخفية.';

  @override
  String get errorsFieldEmailShape => 'اكتب العنوان بالشكل name@domain.';

  @override
  String get errorsFieldEmailDomain =>
      'العنوان يجب أن يكون عنوان الشركة وينتهي بـ @flow.';

  @override
  String get errorsFieldNoLetters => 'هذا الحقل أرقام فقط.';

  @override
  String get errorsFieldNumberFormat =>
      'اكتب الرقم بأرقام فقط، بدون حروف أو رموز.';

  @override
  String get errorsFieldInvalidChoice => 'اختر إحدى القيم المدرجة.';

  @override
  String get errorsFieldUnknownField => 'هذا الحقل ليس جزءًا من هذا الطلب.';

  @override
  String get errorsFieldDuplicate => 'قيمة مستخدمة بالفعل في سجل آخر.';

  @override
  String get errorsFieldUnknownReference => 'هذا يشير إلى شيء غير موجود.';

  @override
  String get errorsDetailFieldNotWritableInState =>
      'المستند في حالة لا يجوز لهذا المسار تغيير حقل فيها.';

  @override
  String get errorsDetailFieldRefusedByRule =>
      'قاعدة تمنع هذا المسار من كتابة هذا الحقل.';

  @override
  String get errorsDetailNoLocationAccess => 'حسابك غير مُسنَد إلى هذا الموقع.';

  @override
  String get errorsDetailNoDocumentAccess =>
      'هذا المستند خارج ما يستطيع حسابك رؤيته.';

  @override
  String get errorsDetailNotTheCreator =>
      'الشخص الذي كتب المستند فقط هو من يستطيع ذلك.';

  @override
  String get errorsDetailOwnRequest => 'لا يمكنك الرد على طلب وصولك أنت.';

  @override
  String get errorsDetailOwnAccount => 'لا يمكنك تغيير حسابك بهذه الطريقة.';

  @override
  String get errorsDetailTopRoleProtected =>
      'لا يمكن تغيير دور اعتماد أعلى ما دام آخر من يحمله.';

  @override
  String get errorsDetailNeedsTopApprover =>
      'لا يغيّر حسابًا يحمل دور اعتماد إلا معتمد أعلى.';

  @override
  String get errorsDetailCannotCheckChange => 'هذا التغيير ليس لك أن تفحصه.';

  @override
  String get errorsDetailApprovedItYourself =>
      'اعتمدت مرحلة في هذا المستند، فيسجّل الدفع شخص آخر.';

  @override
  String get errorsDetailDraftNotForwardable =>
      'لا يمكن تمرير مسودة. أرسلها للاعتماد أولًا.';

  @override
  String get errorsDetailColleagueOutsideLocation =>
      'هذا الزميل غير مُسنَد إلى هذا الموقع.';

  @override
  String get errorsDetailNotYourDraft => 'لا تُحذف إلا مسودتك أنت.';

  @override
  String get errorsDetailTypeNotGranted => 'لم يُمنح حسابك هذا النوع من الورق.';

  @override
  String get errorsDetailCannotPay => 'تسجيل الدفع غير متاح لحسابك.';

  @override
  String get errorsDetailCannotCancel =>
      'إلغاء مستند قيد المراجعة غير متاح لحسابك.';

  @override
  String get errorsDetailCannotForward => 'تمرير المستندات غير متاح لحسابك.';

  @override
  String get errorsDetailCannotDeleteDraft => 'حذف المسودات غير متاح لحسابك.';

  @override
  String get errorsDetailCannotBulkApprove =>
      'الاعتماد الجماعي غير متاح لحسابك.';

  @override
  String get errorsDetailCannotCreate => 'إنشاء المستندات غير متاح لحسابك.';

  @override
  String get errorsDetailCannotExport => 'التصدير غير متاح لحسابك.';

  @override
  String get errorsDetailCannotViewAudit =>
      'قراءة سجل التدقيق غير متاحة لحسابك.';

  @override
  String get errorsDetailCannotDownloadReport =>
      'تنزيل التقارير غير متاح لحسابك.';

  @override
  String get errorsDetailCannotUploadArchive =>
      'الإضافة إلى الأرشيف غير متاحة لحسابك.';

  @override
  String get errorsDetailCannotDownloadArchive =>
      'التنزيل من الأرشيف غير متاح لحسابك.';

  @override
  String get errorsDetailCannotDeleteArchive =>
      'الحذف من الأرشيف غير متاح لحسابك.';

  @override
  String get errorsDetailCannotLinkArchive =>
      'ربط سجلات الأرشيف غير متاح لحسابك.';

  @override
  String get errorsDetailCannotAnnounce => 'إرسال تعميم غير متاح لحسابك.';

  @override
  String get errorsDetailCannotReassign =>
      'إعادة إسناد مرحلة غير متاحة لحسابك.';

  @override
  String get errorsDetailCannotViewDirectory =>
      'دليل الموظفين غير متاح لحسابك.';

  @override
  String get errorsDetailCannotViewDelivery =>
      'حالة تسليم الرسائل غير متاحة لحسابك.';

  @override
  String get errorsDetailCannotViewMailbox =>
      'حالة سحب البريد غير متاحة لحسابك.';

  @override
  String get errorsFieldAddressShape =>
      'ده مش عنوان. اكتب العنوان كامل زي المثال اللي في الخانة.';

  @override
  String get errorsFieldAddressScheme =>
      'العنوان لازم يبدأ ببروتوكول الويب (إتش تي تي بي) أو البروتوكول الآمن (إتش تي تي بي إس).';

  @override
  String get errorsFieldAddressCredentials =>
      'متحطش اسم مستخدم أو كلمة سر في العنوان؛ السر له خانته.';

  @override
  String get errorsFieldAddressMetadata =>
      'العنوان ده بتاع بيانات السيرفر السحابي، وأي مصدر ممنوع يروح له.';

  @override
  String get imapTitle => 'صندوق بريد الأوراق';

  @override
  String imapPolling(String seconds) {
    return 'فحص صندوق البريد مفعّل: يفحص Flow صندوق أوراق البريد كل $seconds ثانية ويحوّل كل بريد موثّق من حساب صاحبه إلى مسودة ورقة له.';
  }

  @override
  String get imapConfiguredOff =>
      'صندوق بريد الأوراق مُهيأ لكن الفحص متوقف. يفعّله المشغّل بضبط EMAIL_IMAP_ENABLED.';

  @override
  String imapMissing(String missing) {
    return 'فحص صندوق البريد غير مُهيأ. يضبط المشغّل: $missing. لصق البريد الخام أعلاه ما زال يعمل.';
  }

  @override
  String imapLastPoll(String at) {
    return 'آخر فحص لصندوق البريد: $at';
  }

  @override
  String imapLastResult(String created, String replayed, String failed) {
    return 'أنشأ آخر فحص $created ورقة، وأعاد $replayed منشأة من قبل، ورفض $failed (يبقى البريد المرفوض غير مقروء).';
  }

  @override
  String imapLastError(String category) {
    return 'آخر مشكلة في صندوق البريد: $category';
  }

  @override
  String get imapErrorConnect => 'تعذّر الوصول إلى خادم البريد';

  @override
  String get imapErrorTls => 'فشل الاتصال الآمن بصندوق البريد';

  @override
  String get imapErrorAuth => 'رُفض تسجيل الدخول إلى صندوق البريد';

  @override
  String get imapErrorMailbox =>
      'تعذّر فتح صندوق البريد لتعليم الرسائل كمقروءة';

  @override
  String get imapErrorProtocol => 'ردّ خادم البريد بشكل غير متوقع';

  @override
  String get imapErrorTimeout => 'لم يردّ خادم البريد في الوقت المحدد';

  @override
  String get imapErrorOversize => 'كانت رسالة أكبر من الحد المضبوط';

  @override
  String get imapErrorUnreadable => 'تعذّرت قراءة رسالة كورقة';

  @override
  String get imapErrorSenderUnknown => 'مرسِل ليس حسابًا نشطًا في Flow';

  @override
  String get imapErrorSenderUnverified => 'تعذّر التحقق من مرسِل (DMARC/DKIM)';

  @override
  String get imapErrorSenderMismatch => 'مرسِل لا يطابق حسابه';

  @override
  String get imapErrorMissingType =>
      'رسالة لم تسمِّ نوع الورقة، مثل [CDV] في العنوان';

  @override
  String get imapErrorMissingSite => 'رسالة لم تسمِّ الموقع (سطر site:)';

  @override
  String get imapErrorRefused => 'رُفضت ورقة بقواعد الإنشاء المعتادة';

  @override
  String get imapErrorMarkSeen =>
      'أُنشئت ورقة لكن تعذّر تعليم الرسالة كمقروءة؛ ستُعاد بأمان';

  @override
  String get imapErrorUnknown => 'مشكلة غير متوقعة؛ راجع سجل الخادم';

  @override
  String get rolesAdminTitle => 'الأدوار';

  @override
  String get rolesAdminSubtitle =>
      'الأدوار الوظيفية بيانات: أنشئ دورًا وحدد خصائصه وما يستطيع فعله افتراضيًا، فيعمل فورًا.';

  @override
  String get rolesAdminNewRole => 'دور جديد';

  @override
  String rolesAdminEditRole(Object name) {
    return 'تعديل الدور — $name';
  }

  @override
  String get rolesAdminCodeHint =>
      'حروف صغيرة وأرقام وشرطات سفلية. لا يتغير الرمز بعد الإنشاء.';

  @override
  String get rolesAdminFlags => 'الخصائص';

  @override
  String get rolesAdminBundle => 'الصلاحيات الافتراضية';

  @override
  String get rolesAdminHolders => 'الحاملون';

  @override
  String get rolesAdminSystem => 'نظامي';

  @override
  String get rolesAdminBundleHint =>
      'ما يستطيع حامل هذا الدور فعله افتراضيًا. تظل الاستثناءات الفردية في شاشة الوصول سارية فوقه.';

  @override
  String get rolesAdminActiveHint =>
      'الدور غير النشط لا يمكن إسناده ويتوقف عن الاحتساب لمن يحملونه.';

  @override
  String get rolesAdminClaimScope => 'الاستحقاق';

  @override
  String get rolesAdminFlagAllSites => 'كل المصانع';

  @override
  String get rolesAdminFlagSiteWideView => 'رؤية شاملة للمصنع';

  @override
  String get rolesAdminFlagTopApprover => 'معتمد أعلى';

  @override
  String get rolesAdminFlagAdminGrantOnly => 'يمنحه المشرف العام فقط';

  @override
  String get rolesAdminFlagSignupOffered => 'يُعرض عند التسجيل';

  @override
  String get rolesAdminFlagHintAllSites =>
      'يصل حاملوه إلى كل مصنع، مُسندًا إليهم أم لا.';

  @override
  String get rolesAdminFlagHintSiteWideView =>
      'يرى حاملوه كل مستندات المصانع التي يصلون إليها.';

  @override
  String get rolesAdminFlagHintTopApprover =>
      'يعتمد حاملوه في أعلى سلسلة أي مصنع.';

  @override
  String get rolesAdminFlagHintAdminGrantOnly =>
      'المشرف العام وحده يمنح هذا الدور؛ لا يستطيع من دونه.';

  @override
  String get rolesAdminFlagHintSignupOffered =>
      'يظهر في نموذج التسجيل ما دام استحقاقه شاغرًا.';

  @override
  String get rolesAdminClaimNone => 'يُحمل بحرية';

  @override
  String get rolesAdminClaimGlobal => 'مرة واحدة على مستوى الشركة';

  @override
  String get rolesAdminClaimFactory => 'مرة واحدة لكل مصنع';

  @override
  String get rolesAdminClaimDepartment => 'مرة واحدة لكل قسم';

  @override
  String get navRoles => 'الأدوار';

  @override
  String get etaFloor => 'الطابق';

  @override
  String get etaRoom => 'الغرفة';

  @override
  String get etaAdditionalInformation => 'معلومات إضافية';

  @override
  String get adminDescGuide =>
      'كيف يعمل كل شيء هنا لدورك: ماذا تفعل كل شاشة وأين تُنجز كل مهمة.';

  @override
  String get adminDescRoles =>
      'الأدوار الوظيفية نفسها: خصائصها وما يستطيع كل دور فعله افتراضيًا.';

  @override
  String get adminDescCsvImport =>
      'استيراد حسابات أو أوراق من ملف CSV، بعد فحص كل سطر أولًا.';

  @override
  String get cyclesEmpty =>
      'لا توجد دورات اعتماد بعد. أنشئ نوع مستند وستظهر دورته هنا.';

  @override
  String get notifprefsEventPrivilegeChangeSubmitted =>
      'تغيير صلاحية بانتظار مراجع';

  @override
  String get notifprefsEventPrivilegeChangeApproved =>
      'الموافقة على تغيير صلاحية';

  @override
  String get notifprefsEventPrivilegeChangeRejected => 'رفض تغيير صلاحية';

  @override
  String get notifprefsEventPrivilegeChangeCancelled => 'إلغاء تغيير صلاحية';

  @override
  String get notifprefsEventPrivilegeChangeConflict =>
      'تغيير صلاحية يحتاج إعادة تقديم';

  @override
  String get notificationsEventsPrivilegeChangeSubmitted =>
      'يوجد تغيير صلاحية بانتظار مراجع';

  @override
  String get notificationsEventsPrivilegeChangeApproved =>
      'تمت الموافقة على تغيير صلاحية';

  @override
  String get notificationsEventsPrivilegeChangeRejected =>
      'تم رفض تغيير صلاحية';

  @override
  String get notificationsEventsPrivilegeChangeCancelled =>
      'تم إلغاء تغيير صلاحية';

  @override
  String get notificationsEventsPrivilegeChangeConflict =>
      'يحتاج تغيير صلاحية إلى إعادة تقديم';

  @override
  String get accountTwoFactor => 'التحقق بخطوتين';

  @override
  String get accountTwoFactorHint =>
      'خطوة ثانية عند الدخول: رمز من تطبيق المصادقة. وأكواد الاستعادة تغطي فقدان الهاتف.';

  @override
  String get accountTwoFactorOff => 'التحقق بخطوتين متوقف.';

  @override
  String get accountTwoFactorOnNow => 'التحقق بخطوتين مفعّل.';

  @override
  String accountTwoFactorOn(String at) {
    return 'مفعّل منذ $at';
  }

  @override
  String accountTwoFactorCodesLeft(String count) {
    return 'أكواد الاستعادة المتبقية: $count';
  }

  @override
  String get accountTwoFactorEnable => 'تفعيل';

  @override
  String get accountTwoFactorDisable => 'إيقاف';

  @override
  String get accountTwoFactorRegenerate => 'أكواد استعادة جديدة';

  @override
  String get accountTwoFactorCancel => 'إلغاء';

  @override
  String get accountTwoFactorConfirm => 'تأكيد';

  @override
  String get accountTwoFactorCode => 'الرمز من التطبيق';

  @override
  String get accountTwoFactorPasswordHint =>
      'اكتب كلمة المرور للبدء. لا يتغير شيء حتى تؤكد رمزًا.';

  @override
  String get accountTwoFactorScan =>
      'امسح هذا بتطبيق المصادقة، ثم اكتب الرمز المكوّن من ستة أرقام.';

  @override
  String get accountTwoFactorSecret => 'أو اكتب هذا المفتاح:';

  @override
  String get accountTwoFactorRecoveryTitle => 'أكواد الاستعادة';

  @override
  String get accountTwoFactorRecoveryNote =>
      'كل كود يعمل مرة واحدة. احتفظ بها في مكان آمن دون اتصال؛ تُعرض الآن فقط.';

  @override
  String get accountTwoFactorRecoveryDone => 'تم';

  @override
  String get accountTwoFactorDisableHint =>
      'اكتب كلمة المرور ورمزًا حاليًا لإيقافه.';

  @override
  String get accountTwoFactorRegenerateHint =>
      'اكتب كلمة المرور ورمزًا حاليًا لاستبدال كل أكواد الاستعادة.';

  @override
  String get accountTwoFactorEnabled => 'تم تفعيل التحقق بخطوتين';

  @override
  String get accountTwoFactorDisabled => 'تم إيقاف التحقق بخطوتين';

  @override
  String get accountTwoFactorCodesIssued => 'تم إصدار أكواد استعادة جديدة';

  @override
  String get accountTwoFactorUnavailable =>
      'التحقق بخطوتين غير متاح على هذا التنصيب.';

  @override
  String get pinTitle => 'الرقم السري';

  @override
  String get pinHint =>
      'أدخل الرقم السري الذي ضبطته في حسابك، وليس كلمة المرور.';

  @override
  String get pinLabel => 'الرقم السري';

  @override
  String get pinSubmit => 'تسجيل الدخول';

  @override
  String get pinInvalid =>
      'الرقم السري غير صحيح. راجع الأرقام وحاول تاني، أو اطلب من المسؤول إعادة ضبطه.';

  @override
  String get pinBack => 'عودة إلى تسجيل الدخول';

  @override
  String get accountPin => 'الرقم السري للدخول';

  @override
  String get accountPinHint =>
      'ستة أرقام تختارها أنت، وتُطلب بعد كلمة المرور عند تسجيل الدخول.';

  @override
  String get accountPinOn =>
      'مفعّل. يُطلب منك كلمة المرور والرقم السري عند الدخول.';

  @override
  String get accountPinOff => 'غير مفعّل. كلمة المرور وحدها تدخلك.';

  @override
  String get accountPinSet => 'اضبط رقمًا سريًا';

  @override
  String get accountPinSetHint =>
      'أدخل كلمة المرور، ثم اختر ستة أرقام تفتكرها. مش متسلسلة زي 123456.';

  @override
  String get accountPinNew => 'الرقم السري الجديد';

  @override
  String get accountPinCurrent => 'الرقم السري الحالي';

  @override
  String get accountPinChange => 'تغيير الرقم السري';

  @override
  String get accountPinChangeHint => 'أدخل الرقم السري الحالي، ثم الجديد.';

  @override
  String get accountPinCancel => 'إلغاء';

  @override
  String get accountPinSaved => 'تم ضبط الرقم السري.';

  @override
  String get accountPinChanged => 'تم تغيير الرقم السري.';

  @override
  String get accountPinLocked =>
      'محاولات غلط كثيرة. الدخول بالرقم السري مقفول مؤقتًا.';

  @override
  String get accountPinUnavailable => 'السيرفر ده لسه مش بيدعم رقم سري للدخول.';

  @override
  String get custodyLabel => 'عهدة على شخص، وليست على ميزانية الإدارة';

  @override
  String get custodyHint =>
      'اختر هذا عندما يكون المبلغ في ذمة شخص عليه تسويته، حتى لو كان المستند إدارياً أو سلفة غير عهدة. عندها لا تُخصم من ميزانية الإدارة.';

  @override
  String get paidFrom => 'الدفع من';

  @override
  String paidFromCustody(Object name) {
    return 'عهدة على $name: عليه تسويتها';
  }

  @override
  String get paidFromBudget => 'ميزانية الإدارة';
}
