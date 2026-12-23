// Onboarding + Guide strings, and the Locations rename.
//
// The ARB catalogue is synced from the web (tool/arb_from_web.py) and the
// generated lookup is rebuilt from it, so these keys live here — keyed by the
// same dotted names the web catalogue uses — until the next sync folds them
// into app_en.arb / app_ar.arb and this file can be deleted. [Strings.call]
// checks this table first, then the generated catalogue.
//
// The rename is the same story: every catalogue sentence that still says
// Factory/Factories (مصنع/مصانع) is read as Location/Locations (موقع/مواقع)
// at the one place all UI text passes through, so no screen can keep the old
// word. Internal keys, codes and routes (`factory_manager`, `/sites`) are
// not UI text and do not change.

/// The Locations rename, applied to a catalogue sentence.
String renameToLocations(String value, {required bool isAr}) {
  if (isAr) {
    return value
        .replaceAll('المصانع', 'المواقع')
        .replaceAll('مصانع', 'مواقع')
        .replaceAll('المصنع', 'الموقع')
        .replaceAll('مصنع', 'موقع');
  }
  return value
      .replaceAll('Factories', 'Locations')
      .replaceAll('factories', 'locations')
      .replaceAll('Factory', 'Location')
      .replaceAll('factory', 'location');
}

/// A string from the onboarding/guide table, or null when the key is not ours.
String? onboardingGuideString(String key, {required bool isAr}) =>
    (isAr ? _ar : _en)[key];

/// Keys of both tables, for the parity test.
Set<String> get onboardingGuideEnKeys => _en.keys.toSet();
Set<String> get onboardingGuideArKeys => _ar.keys.toSet();

const _en = <String, String>{
  'navGuide': 'Guide',
  'onboarding.next': 'Next',
  'onboarding.back': 'Back',
  'onboarding.skip': 'Skip for now',
  'onboarding.finish': 'Finish',
  'onboarding.open': 'Open',
  'onboarding.stepOf': 'Step {step} of {total}',
  'onboarding.chip.documents': 'Documents',
  'onboarding.chip.approvals': 'Approvals',
  'onboarding.chip.signatures': 'Signatures',
  'onboarding.chip.tracking': 'Live tracking',
  'onboarding.welcome.title': 'Welcome to Flow',
  'onboarding.welcome.body':
      'Every document, from request to approval, in one place. '
          'This short tour shows you your desk, then walks you through '
          'setting up your account step by step.',
  'onboarding.documents.title': 'Your documents',
  'onboarding.documents.body':
      'Create a document, attach its files and submit it. '
          'Its approval cycle carries it from stage to stage, and you can '
          'always see where it is now and who holds it.',
  'onboarding.approvals.title': 'Approvals and signatures',
  'onboarding.approvals.body':
      'When a document reaches you, approve it, return it with a reason, '
          'or hand the paper over. Your saved signature is placed on the '
          'document when you approve.',
  'onboarding.account.title': 'Set up: your profile and signature',
  'onboarding.account.body':
      'Add your photo, job title and phone, then save your signature. '
          'Approvals carry the active signature, so set it before your '
          'first approval.',
  'onboarding.notifications.title': 'Set up: notifications',
  'onboarding.notifications.body':
      'Choose which events land in your notifications list, so a document '
          'waiting on you never sits unseen.',
  'onboarding.locations.title': 'Set up: locations',
  'onboarding.locations.body':
      'Locations are the places your company works from. Create each one, '
          'keep its name and address right, and deactivate one that closes '
          'instead of deleting its history.',
  'onboarding.people.title': 'Set up: people and access',
  'onboarding.people.body':
      'Give each person their roles, the document types they may create '
          'and the locations they reach. A person sees only what their '
          'account has been granted.',
  'onboarding.types.title': 'Set up: document types and cycles',
  'onboarding.types.body':
      'Each document type has its own approval cycle: the stages, who '
          'acts at each one, its attachments and its signature points. '
          'A stage can carry a condition — for example amount over a '
          'limit — with a true connection and a false connection, and '
          'each paper follows the side its own values choose. A stage '
          'can also raise a dependent paper, which starts from its '
          'parent and always shows the parent code and state live. '
          'Build the cycle once and every document follows it.',
  'onboarding.integrations.title': 'Set up: integrations',
  'onboarding.integrations.body':
      'Connect the Tax Authority portal and Navision with your own '
          'sign-in for each location: the link belongs to you, not to a '
          'paper type, and nobody else reads or writes through it. '
          'Papers come in through it, and your papers can go back out '
          'through it with their code written back onto the paper.',
  'onboarding.guide.title': 'The Guide is always there',
  'onboarding.guide.body':
      'Settings → Guide explains everything your role can do, A to Z, '
          'with a button that opens the screen where you configure it. '
          'You can replay this tour from there any time.',
  'guide.title': 'Guide',
  'guide.subtitle':
      'Everything your role can do, A to Z. '
          'Open takes you to the screen where you configure it.',
  'guide.open': 'Open',
  'guide.yourRoles': 'Your roles',
  'guide.replayTour': 'Replay the welcome tour',
  'guide.newGrantNotice':
      'You have a new role or capability. Open Settings → Guide: '
          'it explains your new powers step by step.',
  'guide.newTitle': 'New for you',
  'guide.newBody':
      'Granted since you last looked. Work through your role tutorial '
          'below and each new power will make sense in order.',
  'guide.newRole': 'New role: {name}',
  'guide.newCapability': 'New capability',
  'guide.tutorial.title': 'Your role tutorial',
  'guide.tutorial.body':
      'A step-by-step path for your role. Open each step, do it once, '
          'mark it done and collect the points.',
  'guide.tutorial.progress': '{done} of {total} steps · {points} points',
  'guide.tutorial.markDone': 'Mark done',
  'guide.tutorial.done': 'Done',
  'guide.tutorial.nextStep': 'Next step',
  'guide.tutorial.completed':
      'Tutorial complete. The A–Z guide below stays here whenever '
          'you need it.',
  'guide.tutorial.forRole': 'Tutorial: {name}',
  'guide.entry.access.title': 'Access',
  'guide.entry.access.body':
      'Grant an account its document types, locations and department. '
          'Access is per person: nobody sees a location or a type they '
          'were not given.',
  'guide.entry.accessRequests.title': 'Access requests',
  'guide.entry.accessRequests.body':
      'People ask for roles, locations, document types or capabilities '
          'from their account screen. Approve as asked, edit and approve, '
          'or reject with a note.',
  'guide.entry.account.title': 'Account and signature',
  'guide.entry.account.body':
      'Your profile, photo, password, signed-in devices and the '
          'signature approvals carry. Keep exactly one signature active.',
  'guide.entry.approvals.title': 'Approvals',
  'guide.entry.approvals.body':
      'Documents waiting on you, oldest first. Approve, return with a '
          'reason, or relay the paper; the cycle moves the document on '
          'and tells the next holder.',
  'guide.entry.archive.title': 'Archive',
  'guide.entry.archive.body':
      'Filed papers, searchable by location, type and date, plus the '
          'Navision archive read live through your own connection.',
  'guide.entry.audit.title': 'Audit log',
  'guide.entry.audit.body':
      'Who did what, and when, scoped to the locations you reach. '
          'Filter by document to follow one paper end to end.',
  'guide.entry.automation.title': 'Automation',
  'guide.entry.automation.body':
      'Workflows and their runs. The phone reads them; building, '
          'publishing and replaying happens on the web.',
  'guide.entry.budgets.title': 'Budgets and dashboards',
  'guide.entry.budgets.body':
      'Department figures and the pipeline at a glance: what is pending, '
          'what was returned, and what moved this month.',
  'guide.entry.delegations.title': 'Delegations',
  'guide.entry.delegations.body':
      'Who approves for whom, and for how long. A delegation ends on its '
          'date by itself; the delegate signs with their own signature.',
  'guide.entry.documents.title': 'Documents',
  'guide.entry.documents.body':
      'Create, attach, submit and track. A draft is yours alone until '
          'you submit it into its approval cycle.',
  'guide.entry.integrations.title': 'Integrations',
  'guide.entry.integrations.body':
      'Your own Tax Authority portal and Navision connections — the '
          'link is by user, not by paper type — what crossed them in '
          'each direction, and replay for a call that failed. A '
          'personal link pulls your records in and pushes your own '
          'papers back out through your sign-in.',
  'guide.entry.locations.title': 'Locations',
  'guide.entry.locations.body':
      'The places your company works from. Create a location, edit its '
          'names and address, and deactivate it when it closes.',
  'guide.entry.messages.title': 'Messages',
  'guide.entry.messages.body':
      'Conversations with the people on your documents, and a thread on '
          'each document itself.',
  'guide.entry.notifications.title': 'Notifications',
  'guide.entry.notifications.body':
      'Which events reach your notifications list. Turn off the noise, '
          'keep the ones that wait on you.',
  'guide.entry.portal.title': 'Portal',
  'guide.entry.portal.body':
      'Your company papers from the Tax Authority portal, under your '
          'own sign-in: open the PDF, download it, or print it — and '
          'control the paper from inside Flow: accept it, or reject or '
          'cancel it with the reason the portal records.',
  'guide.entry.tracking.title': 'Paper tracking',
  'guide.entry.tracking.body':
      'Where each paper is now, who holds it, and what has stopped '
          'moving, across every location you reach.',
  'guide.entry.types.title': 'Document types and cycles',
  'guide.entry.types.body':
      'The types people can create and the approval cycle behind each: '
          'stages, attachments and signature points. On the canvas a '
          'stage can carry a true/false condition: connect its true '
          'side and its false side to the stages each answer leads to, '
          'and the paper follows its own values — it never walks '
          'through the side it did not take. A stage can raise a '
          'dependent paper: it inherits the fields the two types share, '
          'its code and its parent code are read live from the papers '
          'themselves, and editing the parent updates a dependent '
          'draft that still carries its summary.',
  'guide.entry.users.title': 'Users',
  'guide.entry.users.body':
      'Create people, set their roles and locations, suspend an account, '
          'reset a password, or end its signed-in devices.',
};

const _ar = <String, String>{
  'navGuide': 'الدليل',
  'onboarding.next': 'التالي',
  'onboarding.back': 'رجوع',
  'onboarding.skip': 'تخطي الآن',
  'onboarding.finish': 'إنهاء',
  'onboarding.open': 'فتح',
  'onboarding.stepOf': 'الخطوة {step} من {total}',
  'onboarding.chip.documents': 'المستندات',
  'onboarding.chip.approvals': 'الاعتمادات',
  'onboarding.chip.signatures': 'التوقيعات',
  'onboarding.chip.tracking': 'تتبع مباشر',
  'onboarding.welcome.title': 'أهلاً بك في Flow',
  'onboarding.welcome.body':
      'كل مستند، من الطلب إلى الاعتماد، في مكان واحد. '
          'هذه الجولة القصيرة تعرّفك بمكتبك، ثم تأخذك خطوة بخطوة '
          'في إعداد حسابك.',
  'onboarding.documents.title': 'مستنداتك',
  'onboarding.documents.body':
      'أنشئ مستنداً وأرفق ملفاته ثم قدّمه. '
          'دورة الاعتماد تحمله من مرحلة إلى مرحلة، ويمكنك دائماً '
          'معرفة أين هو الآن ومن يمسكه.',
  'onboarding.approvals.title': 'الاعتمادات والتوقيعات',
  'onboarding.approvals.body':
      'عندما يصلك مستند، اعتمده أو أعده مع ذكر السبب أو سلّم الورقة. '
          'توقيعك المحفوظ يوضع على المستند عند الاعتماد.',
  'onboarding.account.title': 'الإعداد: ملفك وتوقيعك',
  'onboarding.account.body':
      'أضف صورتك ومسماك الوظيفي ورقم هاتفك، ثم احفظ توقيعك. '
          'الاعتمادات تحمل التوقيع النشط، فجهّزه قبل أول اعتماد لك.',
  'onboarding.notifications.title': 'الإعداد: التنبيهات',
  'onboarding.notifications.body':
      'اختر الأحداث التي تصل إلى قائمة تنبيهاتك، حتى لا يبقى مستند '
          'ينتظرك دون أن تراه.',
  'onboarding.locations.title': 'الإعداد: المواقع',
  'onboarding.locations.body':
      'المواقع هي الأماكن التي تعمل منها شركتك. أنشئ كل موقع، '
          'وحافظ على صحة اسمه وعنوانه، وعطّل الموقع الذي يغلق '
          'بدلاً من حذف تاريخه.',
  'onboarding.people.title': 'الإعداد: الأشخاص والصلاحيات',
  'onboarding.people.body':
      'امنح كل شخص أدواره وأنواع المستندات التي يمكنه إنشاؤها '
          'والمواقع التي يصل إليها. لا يرى الشخص إلا ما مُنح لحسابه.',
  'onboarding.types.title': 'الإعداد: أنواع المستندات والدورات',
  'onboarding.types.body':
      'لكل نوع مستند دورة اعتماد خاصة: المراحل، ومن يتصرف في كل مرحلة، '
          'ومرفقاته ونقاط توقيعه. يمكن أن تحمل مرحلة شرطاً — مثلاً المبلغ '
          'أكبر من حد معين — مع وصلة لصح ووصلة لخطأ، وكل ورقة تتبع '
          'الجانب الذي تختاره قيمها. ويمكن لمرحلة أن تنشئ ورقة تابعة '
          'تبدأ من ورقتها الأصل وتُظهر دائماً كود الأصل وحالته مباشرة. '
          'ابنِ الدورة مرة واحدة وكل مستند يتبعها.',
  'onboarding.integrations.title': 'الإعداد: التكاملات',
  'onboarding.integrations.body':
      'اربط بوابة مصلحة الضرائب وNavision بتسجيل دخولك الخاص لكل '
          'موقع: الربط لك أنت، لا لنوع الورقة، ولا أحد غيرك يقرأ أو '
          'يكتب من خلاله. الأوراق تدخل من خلاله، وأوراقك يمكن أن تخرج '
          'من خلاله ويُكتب كودها راجعاً على الورقة.',
  'onboarding.guide.title': 'الدليل موجود دائماً',
  'onboarding.guide.body':
      'الإعدادات ← الدليل يشرح كل ما يمكن لدورك فعله، من الألف إلى الياء، '
          'مع زر يفتح الشاشة التي تضبطه منها. '
          'ويمكنك إعادة هذه الجولة من هناك في أي وقت.',
  'guide.title': 'الدليل',
  'guide.subtitle':
      'كل ما يمكن لدورك فعله، من الألف إلى الياء. '
          'زر فتح يأخذك إلى الشاشة التي تضبطه منها.',
  'guide.open': 'فتح',
  'guide.yourRoles': 'أدوارك',
  'guide.replayTour': 'إعادة جولة الترحيب',
  'guide.newGrantNotice':
      'لديك دور أو قدرة جديدة. افتح الإعدادات ← الدليل: '
          'يشرح صلاحياتك الجديدة خطوة بخطوة.',
  'guide.newTitle': 'جديد لك',
  'guide.newBody':
      'مُنح منذ آخر مرة نظرت فيها. اعمل في درس دورك أدناه '
          'وستتضح كل صلاحية جديدة بالترتيب.',
  'guide.newRole': 'دور جديد: {name}',
  'guide.newCapability': 'قدرة جديدة',
  'guide.tutorial.title': 'درس دورك',
  'guide.tutorial.body':
      'مسار خطوة بخطوة لدورك. افتح كل خطوة ونفّذها مرة، '
          'وعلّمها منجزة واجمع النقاط.',
  'guide.tutorial.progress': '{done} من {total} خطوات · {points} نقطة',
  'guide.tutorial.markDone': 'تعليم كمنجزة',
  'guide.tutorial.done': 'منجزة',
  'guide.tutorial.nextStep': 'الخطوة التالية',
  'guide.tutorial.completed':
      'اكتمل الدرس. الدليل من الألف إلى الياء أدناه يبقى هنا '
          'متى احتجته.',
  'guide.tutorial.forRole': 'درس: {name}',
  'guide.entry.access.title': 'الصلاحيات',
  'guide.entry.access.body':
      'امنح حساباً أنواع مستنداته ومواقعه وقسمه. '
          'الصلاحية لكل شخص: لا أحد يرى موقعاً أو نوعاً لم يُمنح له.',
  'guide.entry.accessRequests.title': 'طلبات الصلاحية',
  'guide.entry.accessRequests.body':
      'يطلب الأشخاص أدواراً أو مواقع أو أنواع مستندات أو قدرات '
          'من شاشة حسابهم. وافق كما طُلب، أو عدّل ووافق، أو ارفض مع ملاحظة.',
  'guide.entry.account.title': 'الحساب والتوقيع',
  'guide.entry.account.body':
      'ملفك وصورتك وكلمة المرور والأجهزة المسجلة والتوقيع الذي '
          'تحمله الاعتمادات. اجعل توقيعاً واحداً نشطاً دائماً.',
  'guide.entry.approvals.title': 'الاعتمادات',
  'guide.entry.approvals.body':
      'المستندات التي تنتظرك، الأقدم أولاً. اعتمد أو أعد مع ذكر السبب '
          'أو رحّل الورقة؛ الدورة تحرّك المستند وتُعلم حامله التالي.',
  'guide.entry.archive.title': 'الأرشيف',
  'guide.entry.archive.body':
      'الأوراق المحفوظة، قابلة للبحث بالموقع والنوع والتاريخ، '
          'إضافة إلى أرشيف Navision الذي يُقرأ مباشرة عبر اتصالك الخاص.',
  'guide.entry.audit.title': 'سجل التدقيق',
  'guide.entry.audit.body':
      'من فعل ماذا ومتى، في نطاق المواقع التي تصل إليها. '
          'صفِّ بالمستند لتتبع ورقة واحدة من البداية إلى النهاية.',
  'guide.entry.automation.title': 'الأتمتة',
  'guide.entry.automation.body':
      'سير العمل وتشغيلاته. الهاتف يقرأها؛ والبناء والنشر وإعادة '
          'التشغيل تتم على الويب.',
  'guide.entry.budgets.title': 'الموازنات ولوحات المتابعة',
  'guide.entry.budgets.body':
      'أرقام الأقسام وخط المستندات في لمحة: ما هو معلّق، وما أُعيد، '
          'وما تحرك هذا الشهر.',
  'guide.entry.delegations.title': 'التفويضات',
  'guide.entry.delegations.body':
      'من يعتمد نيابة عن من، ولأي مدة. ينتهي التفويض في تاريخه '
          'من تلقاء نفسه؛ والمفوَّض يوقّع بتوقيعه الخاص.',
  'guide.entry.documents.title': 'المستندات',
  'guide.entry.documents.body':
      'أنشئ وأرفق وقدّم وتتبع. المسودة لك وحدك حتى تقدمها '
          'إلى دورة اعتمادها.',
  'guide.entry.integrations.title': 'التكاملات',
  'guide.entry.integrations.body':
      'اتصالاتك الخاصة ببوابة مصلحة الضرائب وNavision — الربط '
          'بالمستخدم، لا بنوع الورقة — وما عبرها في كل اتجاه، وإعادة '
          'تشغيل أي مكالمة فشلت. الربط الشخصي يجلب سجلاتك إلى الداخل '
          'ويدفع أوراقك الخاصة إلى الخارج عبر تسجيل دخولك.',
  'guide.entry.locations.title': 'المواقع',
  'guide.entry.locations.body':
      'الأماكن التي تعمل منها شركتك. أنشئ موقعاً وعدّل أسماءه '
          'وعنوانه، وعطّله عندما يغلق.',
  'guide.entry.messages.title': 'الرسائل',
  'guide.entry.messages.body':
      'محادثات مع الأشخاص على مستنداتك، وخيط نقاش على كل مستند نفسه.',
  'guide.entry.notifications.title': 'التنبيهات',
  'guide.entry.notifications.body':
      'الأحداث التي تصل إلى قائمة تنبيهاتك. أوقف الضوضاء، '
          'وأبقِ ما ينتظرك.',
  'guide.entry.portal.title': 'البوابة',
  'guide.entry.portal.body':
      'أوراق شركتك من بوابة مصلحة الضرائب، تحت تسجيل دخولك الخاص: '
          'افتح ملف PDF أو نزّله أو اطبعه — وتحكم في الورقة من داخل '
          'Flow: اقبلها، أو ارفضها أو ألغها مع السبب الذي تسجله البوابة.',
  'guide.entry.tracking.title': 'تتبع الأوراق',
  'guide.entry.tracking.body':
      'أين كل ورقة الآن، ومن يمسكها، وما توقف عن الحركة، '
          'عبر كل موقع تصل إليه.',
  'guide.entry.types.title': 'أنواع المستندات والدورات',
  'guide.entry.types.body':
      'الأنواع التي يمكن للأشخاص إنشاؤها ودورة الاعتماد خلف كل نوع: '
          'المراحل والمرفقات ونقاط التوقيع. على اللوحة يمكن أن تحمل '
          'مرحلة شرط صح/خطأ: صِل جانب صح وجانب خطأ بالمراحل التي يقود '
          'إليها كل جواب، والورقة تتبع قيمها — ولا تمر أبداً بالجانب '
          'الذي لم تأخذه. ويمكن لمرحلة أن تنشئ ورقة تابعة: ترث الحقول '
          'المشتركة بين النوعين، ويُقرأ كودها وكود أصلها مباشرة من '
          'الأوراق نفسها، وتعديل الأصل يحدّث مسودة تابعة ما زالت تحمل '
          'ملخصه.',
  'guide.entry.users.title': 'المستخدمون',
  'guide.entry.users.body':
      'أنشئ أشخاصاً واضبط أدوارهم ومواقعهم، أو علّق حساباً، '
          'أو أعد تعيين كلمة مرور، أو أنهِ أجهزته المسجلة.',
};
