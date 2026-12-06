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
  String get newHere => 'مستخدم جديد؟ أنشئ حسابًا';

  @override
  String get haveAccount => 'لديك حساب؟ سجّل الدخول';

  @override
  String get regTitle => 'أنشئ حسابك في Flow';

  @override
  String get regNote =>
      'الحساب الجديد بلا صلاحيات. المدير المالي التنفيذي يمنحك الصلاحيات بعد ذلك.';

  @override
  String get regSubmit => 'إنشاء الحساب';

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
  String get network => 'تعذر الوصول إلى الخادم.';

  @override
  String get rateLimited => 'محاولات كثيرة. انتظر بضع دقائق ثم حاول مرة أخرى.';

  @override
  String get sessionEnded => 'انتهت جلستك. سجّل الدخول مرة أخرى.';

  @override
  String get serverProblem => 'الخادم يواجه مشكلة. حاول لاحقًا.';

  @override
  String get failed => 'حدث خطأ. حاول مرة أخرى.';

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
  String get noHolder => 'لا يوجد من يملك الإجراء';

  @override
  String get onBehalf => 'نيابة عن';

  @override
  String get paperTitle => 'الأصل الورقي';

  @override
  String get paperHolder => 'لدى';

  @override
  String get paperLocation => 'مكان الحفظ';

  @override
  String get paperNone => 'لم يُسجَّل بعد.';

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
      'المدير المالي أو المدير المالي التنفيذي أو المدير العام يمنحك الصلاحيات. تستطيع رؤية وإنشاء ما مُنح لحسابك فقط.';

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
  String get paperEdit => 'تعديل';

  @override
  String get paperSaved => 'تم حفظ بيانات الأصل الورقي';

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
      'امنح الحسابات الجديدة أنواع المستندات والمصانع التي تحتاجها. المدير المالي والمدير المالي التنفيذي والمدير العام.';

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
      'أنشئ المصانع واربط الأشخاص بها. للمدير المالي التنفيذي فقط.';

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
      'حدد كل مستند ومن يستطيع إنشاءه وحقوله ومرفقاته ودورة اعتماده. للمدير المالي العام والمدير العام فقط.';

  @override
  String get docadminEnabled => 'مفعّل';

  @override
  String get docadminDisabled => 'معطّل';

  @override
  String get docadminSteps => 'المراحل';

  @override
  String get docadminFields => 'الحقول';

  @override
  String get docadminInFlight => 'قيد التنفيذ';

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
      'هذا الطلب يتضمن أدوارًا أو صلاحيات. المدير المالي التنفيذي أو المدير العام فقط يمكنه منحها.';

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
}
