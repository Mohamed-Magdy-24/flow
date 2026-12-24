// Onboarding + Guide strings, the mobile-only push strings, and the
// Locations rename.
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
      'Choose which events land in your notifications list, and turn on '
          'phone notifications there so a document waiting on you reaches '
          'you even when the app is closed.',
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
  'guide.entry.accountSecurity.title': 'Account security',
  'guide.entry.accountSecurity.body':
      'Keep your account safe: use a strong password, turn on '
      'two-step sign-in, and review your signed-in sessions — end '
      'any device you do not recognize.',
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
  'guide.entry.canvas.title': 'Cycle canvas',
  'guide.entry.canvas.body':
      'On the web canvas you build the cycle: mention a person by '
      'name with @ to put them on a stage, connect a condition '
      'stage\'s true and false ports to the stages each answer leads '
      'to, and the wire stays visible while you drag it. Use '
      'fullscreen and zoom for big cycles, then run a test simulation '
      'to walk a sample paper through — nothing is saved. On the '
      'phone you can view and test the cycle; full building is on the '
      'web.',
  'guide.entry.delegations.title': 'Delegations',
  'guide.entry.delegations.body':
      'Who approves for whom, and for how long. A delegation ends on its '
          'date by itself; the delegate signs with their own signature.',
  'guide.entry.dependentPapers.title': 'Dependent papers',
  'guide.entry.dependentPapers.body':
      'A dependent paper starts from a parent paper and inherits the '
      'fields the two types share, so you do not type them again. The '
      'parent code shows live on the dependent paper, and the '
      'dependent paper\'s code and state show live on the parent — '
      'change one and the other updates. Both carry the same Navision '
      'serial, issued by Navision alone. You only see papers you are '
      'allowed: a dependent paper you are not allowed stays unseen '
      'until it is granted to you.',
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
  'guide.entry.liveGraph.title': 'The live cycle graph',
  'guide.entry.liveGraph.body':
      'Open a paper and its whole cycle is drawn as a graph — every '
          'stage and every branch, not only the road taken. The stage '
          'holding the paper now is highlighted, the completed path '
          'behind it is marked, and the branch not taken stays '
          'visible but dimmed: when a condition sends the paper down '
          'its false side, that false branch shows as the road taken. '
          'Drag to move the graph and pinch to zoom; it is the '
          'paper\'s real state, live, never a replay.',
  'guide.entry.locations.title': 'Locations',
  'guide.entry.locations.body':
      'The places your company works from. Create a location, edit its '
          'names and address, and deactivate it when it closes.',
  'guide.entry.messages.title': 'Messages',
  'guide.entry.messages.body':
      'Conversations with the people on your documents, and a thread on '
          'each document itself.',
  'guide.entry.navisionLink.title': 'Link your Navision account',
  'guide.entry.navisionLink.body':
      'Enter the Navision server address (or its IP) and your own '
      'Navision user name and password — only yours, never someone '
      'else\'s. Flow then sees exactly what your Navision permissions '
      'allow, and only the services Navision has published. Papers '
      'move both ways through your link, entered once. Your permitted '
      'Navision modules open from the drawer: control their records '
      'live through your own sign-in, published services only, '
      're-read every few seconds. Navision is '
      'the only source of the serial, and dependent papers carry the '
      'same code. The Tax Authority portal is '
      'different: it needs the company\'s credentials and its signer.',
  'guide.entry.notifications.title': 'Notifications',
  'guide.entry.notifications.body':
      'Which events reach your notifications list. Turn off the noise, '
          'keep the ones that wait on you. On Android you can also turn on '
          'phone notifications in the same screen: Flow then alerts this '
          'phone even when the app is closed, and tapping an alert opens '
          'the document it is about. It needs the app\'s Firebase '
          'configuration and the server\'s Firebase credentials — the '
          'screen says plainly which of the two is still missing. '
          'Outside-app alerts on iPhone are not available yet: there is '
          'no iOS app, and Apple push (APNs) comes with it.',
  'guide.entry.pdfForm.title': 'PDF form',
  'guide.entry.pdfForm.body':
      'Upload a PDF when you create a document type and Flow detects '
      'its fields. The person filling the paper types into those '
      'fields, and their signature sits under the field it belongs '
      'to. Print the full paper, or print only the filled-in inputs — '
      'handy on pre-printed forms.',
  'guide.entry.portal.title': 'Portal',
  'guide.entry.portal.body':
      'Your company papers from the Tax Authority portal, under your '
          'own sign-in: open the PDF, download it, or print it — and '
          'control the paper from inside Flow: accept it, or reject or '
          'cancel it with the reason the portal records.',
  'guide.entry.productionOps.title': 'Running Flow in production',
  'guide.entry.productionOps.body':
      'For the person running the server: health and status checks, '
      'alerts when something breaks, daily backups with a tested '
      'restore, automatic restart, rollback to the previous version, '
      'logs, and rate limits that stop abuse. Honest limit: the '
      'operator configures alerts and backups on the host machine; '
      'they are not set from inside the app.',
  'guide.entry.resilience.title': 'If something is slow or goes wrong',
  'guide.entry.resilience.body':
      'Flow never loads forever: a slow request times out and offers '
      'retry. Your draft saves itself as you type and comes back if '
      'you leave. The keyboard never hides the Next button, Arabic '
      'numerals (٠١٢٣) are accepted like English ones, and a '
      'double-tap never sends twice. Long lists load page by page '
      'with a skeleton while they load.',
  'guide.entry.scanForm.title': 'Scan or photo form',
  'guide.entry.scanForm.body':
      'No PDF? Upload a scan or a photo of the printed paper on the '
          'document type. Flow reads the printed labels and empty '
          'boxes and proposes the fields, each box in place with a '
          'reading confidence — a proposal to check, not a promise. '
          'Confirm and adjust the map on the web: drag each box onto '
          'its blank or fix its numbers, and say which role signs '
          'inside each signature box so the signature lands inside '
          'the box. Only printed labels are read, never handwriting, '
          'and a tilted, glaring or faint photo reads badly — keep '
          'the whole page in frame, straight and sharp.',
  'guide.entry.securityReference.title': 'Security reference',
  'guide.entry.securityReference.body':
      'Secrets live on the server only, never in the app. A row-level '
      'wall in the database keeps each location\'s papers apart, every '
      'account gets the least privilege it needs, and the audit log '
      'records who did what. Development and live systems stay '
      'separate, and the code repository stays private.',
  'guide.entry.signatures.title': 'Signatures',
  'guide.entry.signatures.body':
      'Save your signature once in your account. Exactly one '
      'signature is active, and Flow places it automatically when you '
      'approve and when the paper prints — under the field it belongs '
      'to. Only the extracted signature is stored, never the photo '
      'you took it from.',
  'guide.entry.startHere.title': 'Start here: first time, start to finish',
  'guide.entry.startHere.body':
      'Do it in this order: 1) create your location, 2) add users and '
      'give them roles, 3) add departments, 4) create document types '
      'and their cycles, 5) save your signature, 6) connect Navision '
      'and the Tax Authority portal, 7) create your first paper and '
      'submit it, 8) follow it live to see who holds it. Open '
      'Settings → Guide any time you need help; every topic has an '
      'Open button to the exact screen.',
  'guide.entry.subflowNode.title': 'A stage that invokes a paper',
  'guide.entry.subflowNode.body':
      'On the cycle canvas, an invoke-a-paper node names the paper '
          'type it invokes: type @ and part of the name, then pick '
          'the type. A paper reaching that stage waits there while a '
          'linked paper of that type is raised as a draft for the '
          'same writer, carrying the shared fields — the writer '
          'completes and submits that linked draft and it runs its '
          'own cycle. If the linked paper completes, the waiting '
          'paper leaves by the true side; if it is returned, '
          'withdrawn or cancelled, it leaves by the false side at '
          'once. Connect both sides where each outcome should go.',
  'guide.entry.tracking.title': 'Paper tracking',
  'guide.entry.tracking.body':
      'Where each paper is now, who holds it, and what has stopped '
          'moving, across every location you reach.',
  'guide.entry.transferPaper.title': 'Transfer a paper',
  'guide.entry.transferPaper.body':
      'Hand a paper to another person in the same location when they '
      'should carry it next. Flow records who gave it, who received '
      'it, and when, so custody is never lost.',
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
  'push.title': 'Phone notifications',
  'push.body':
      'Flow alerts on this phone even when the app is closed — a document '
          'waiting on you reaches you outside the app. Tapping one opens '
          'that document, or your notifications list.',
  'push.status.disabled': 'Off on this phone. Turn it on to be reached outside the app.',
  'push.status.enabled': 'On — this phone is registered for Flow alerts.',
  'push.status.notConfigured':
      'Not set up in this build yet: the app still needs its Firebase '
          'configuration (google-services.json) and a rebuild.',
  'push.status.serverNotConfigured':
      'This phone is ready, but the server cannot send push yet — its '
          'Firebase credentials are not set up.',
  'push.status.permissionDenied':
      'Android is blocking notifications for Flow. Allow them in the '
          'phone settings, then turn this on again.',
  'push.status.failed': 'Could not register this phone. Check the connection and try again.',
  'push.status.unknown': 'Checking this phone…',
  'push.test': 'Send a test',
  'push.testSent': 'Test sent — it should arrive on this phone in a moment.',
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
      'اختر الأحداث التي تصل إلى قائمة تنبيهاتك، وفعّل إشعارات '
          'الهاتف من هناك ليصلك المستند الذي ينتظرك حتى عندما يكون '
          'التطبيق مغلقاً.',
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
  'guide.entry.accountSecurity.title': 'أمان الحساب',
  'guide.entry.accountSecurity.body':
      'حافظ على أمان حسابك: استخدم كلمة مرور قوية، وفعّل التحقق '
      'بخطوتين، وراجع جلساتك المسجلة — وأنهِ أي جهاز لا تعرفه.',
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
  'guide.entry.canvas.title': 'لوحة الدورة',
  'guide.entry.canvas.body':
      'على لوحة الويب تبني الدورة: اذكر شخصاً باسمه مع علامة @ لتضعه '
      'على مرحلة، وصِل منفذي صح وخطأ في مرحلة الشرط بالمراحل التي '
      'يقود إليها كل جواب، ويبقى السلك ظاهراً أثناء سحبه. استخدم ملء '
      'الشاشة والتكبير للدورات الكبيرة، ثم شغّل محاكاة اختبار لتمشي '
      'ورقة تجريبية في الدورة — ولا يُحفظ شيء. على الهاتف يمكنك عرض '
      'الدورة واختبارها؛ والبناء الكامل على الويب.',
  'guide.entry.delegations.title': 'التفويضات',
  'guide.entry.delegations.body':
      'من يعتمد نيابة عن من، ولأي مدة. ينتهي التفويض في تاريخه '
          'من تلقاء نفسه؛ والمفوَّض يوقّع بتوقيعه الخاص.',
  'guide.entry.dependentPapers.title': 'الأوراق التابعة',
  'guide.entry.dependentPapers.body':
      'الورقة التابعة تبدأ من ورقة أصل وترث الحقول المشتركة بين '
      'النوعين، فلا تكتبها من جديد. كود الأصل يظهر مباشرة على الورقة '
      'التابعة، وكود الورقة التابعة وحالتها يظهران مباشرة على الأصل — '
      'غيّر واحدة فتتحدث الأخرى. وكلتاهما تحمل سيريال نافيجن نفسه، '
      'يصدره نافيجن وحده. ولا ترى إلا الأوراق المسموحة لك: الورقة '
      'التابعة غير المسموحة لك تبقى غير ظاهرة حتى تُمنح لك.',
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
  'guide.entry.liveGraph.title': 'رسم الدورة المباشر',
  'guide.entry.liveGraph.body':
      'افتح ورقة فتُرسَم دورتها كلها شبكةً: كل مرحلة وكل فرع، لا '
          'الطريق المسلوك فقط. المرحلة التي تمسك الورقة الآن مميزة، '
          'والمسار المكتمل خلفها معلّم، والفرع الذي لم يُؤخذ يبقى '
          'ظاهراً لكنه باهت: عندما يرسل شرط الورقة إلى جانب خطأ، '
          'يظهر فرع خطأ هو الطريق المسلوك. اسحب لتحريك الرسم وقرّب '
          'إصبعيك للتكبير؛ هذه حالة الورقة الحقيقية مباشرة، وليست '
          'إعادة عرض أبداً.',
  'guide.entry.locations.title': 'المواقع',
  'guide.entry.locations.body':
      'الأماكن التي تعمل منها شركتك. أنشئ موقعاً وعدّل أسماءه '
          'وعنوانه، وعطّله عندما يغلق.',
  'guide.entry.messages.title': 'الرسائل',
  'guide.entry.messages.body':
      'محادثات مع الأشخاص على مستنداتك، وخيط نقاش على كل مستند نفسه.',
  'guide.entry.navisionLink.title': 'ربط حسابك في Navision',
  'guide.entry.navisionLink.body':
      'أدخل عنوان خادم Navision أو رقمه، واسم مستخدمك وكلمة مرورك في '
      'Navision — حسابك أنت فقط، لا حساب غيرك أبداً. عندها يرى Flow '
      'بالضبط ما تسمح به صلاحياتك في Navision، والخدمات المنشورة فقط. '
      'الأوراق تتحرك في الاتجاهين عبر ربطك، وتُدخل مرة واحدة. وحدات '
      'نافيجن المسموحة لك تُفتح من القائمة: تحكم في سجلاتها مباشرة '
      'عبر تسجيل دخولك، الخدمات المنشورة فقط، وتُعاد قراءتها كل بضع '
      'ثوانٍ. '
      'نافيجن هو المصدر الوحيد للسيريال، والأوراق التابعة تحمل الكود '
      'نفسه. أما بوابة مصلحة الضرائب '
      'فمختلفة: تحتاج بيانات الشركة وموقّعها.',
  'guide.entry.notifications.title': 'التنبيهات',
  'guide.entry.notifications.body':
      'الأحداث التي تصل إلى قائمة تنبيهاتك. أوقف الضوضاء، '
          'وأبقِ ما ينتظرك. وعلى أندرويد يمكنك أيضاً تفعيل إشعارات '
          'الهاتف من الشاشة نفسها: عندها ينبّه Flow هذا الهاتف حتى '
          'والتطبيق مغلق، والضغط على التنبيه يفتح المستند المقصود. '
          'يحتاج ذلك إعداد Firebase في التطبيق وبيانات Firebase على '
          'الخادم — والشاشة تقول بوضوح أيهما ما زال ناقصاً. '
          'التنبيهات خارج التطبيق على آيفون غير متاحة بعد: لا يوجد '
          'تطبيق iOS، وإشعارات Apple ‏(APNs) تأتي معه.',
  'guide.entry.pdfForm.title': 'نموذج الملف',
  'guide.entry.pdfForm.body':
      'ارفع ملف المستند عند إنشاء نوع مستند فيكتشف Flow حقوله. الشخص '
      'الذي يملأ الورقة يكتب في هذه الحقول، ويجلس توقيعه تحت الحقل '
      'الذي يخصه. اطبع الورقة كاملة، أو اطبع المدخلات المملوءة فقط — '
      'مفيد على النماذج المطبوعة مسبقاً.',
  'guide.entry.portal.title': 'البوابة',
  'guide.entry.portal.body':
      'أوراق شركتك من بوابة مصلحة الضرائب، تحت تسجيل دخولك الخاص: '
          'افتح ملف PDF أو نزّله أو اطبعه — وتحكم في الورقة من داخل '
          'Flow: اقبلها، أو ارفضها أو ألغها مع السبب الذي تسجله البوابة.',
  'guide.entry.productionOps.title': 'تشغيل Flow في الإنتاج',
  'guide.entry.productionOps.body':
      'لمن يدير الخادم: فحوص الصحة والحالة، وتنبيهات عند حدوث عطل، '
      'ونسخ احتياطية يومية مع استعادة مختبرة، وإعادة تشغيل تلقائية، '
      'ورجوع إلى الإصدار السابق، وسجلات، وحدود معدل توقف الإساءة. حدّ '
      'صريح: المشغّل يضبط التنبيهات والنسخ الاحتياطية على الجهاز '
      'المضيف؛ لا تُضبط من داخل التطبيق.',
  'guide.entry.resilience.title': 'إذا بطؤ شيء أو حدث خطأ',
  'guide.entry.resilience.body':
      'لا يحمّل Flow إلى الأبد: الطلب البطيء تنتهي مهلته ويعرض إعادة '
      'المحاولة. مسودتك تحفظ نفسها أثناء الكتابة وتعود إذا غادرت. '
      'لوحة المفاتيح لا تخفي زر التالي أبداً، والأرقام العربية مقبولة '
      'مثل الإنجليزية، والنقرة المزدوجة لا ترسل مرتين أبداً. القوائم '
      'الطويلة تُحمّل صفحة بعد صفحة مع هيكل ظاهر أثناء التحميل.',
  'guide.entry.scanForm.title': 'نموذج من مسح أو صورة',
  'guide.entry.scanForm.body':
      'لا يوجد ملف PDF؟ ارفع مسحاً أو صورة للورقة المطبوعة على نوع '
          'المستند. يقرأ Flow العناوين المطبوعة والخانات الفارغة '
          'ويقترح الحقول، كل مربع في مكانه مع نسبة ثقة في القراءة، '
          'وهو اقتراح يُراجَع لا وعد. أكّد الخريطة وعدّلها على '
          'الويب: اسحب كل مربع فوق فراغه أو صحّح أرقامه، وحدّد أي '
          'دور يوقّع داخل كل خانة توقيع حتى يقع التوقيع داخل '
          'الخانة. تُقرأ العناوين المطبوعة فقط، لا خط اليد أبداً، '
          'والصورة المائلة أو ذات الوهج أو الباهتة تُقرأ قراءة '
          'سيئة، فاجعل الصفحة كاملة في الإطار مستقيمة وواضحة.',
  'guide.entry.securityReference.title': 'مرجع الأمان',
  'guide.entry.securityReference.body':
      'الأسرار تعيش على الخادم فقط، لا في التطبيق أبداً. جدار على '
      'مستوى الصفوف في قاعدة البيانات يفصل أوراق كل موقع، وكل حساب '
      'يأخذ أقل صلاحية يحتاجها، وسجل التدقيق يسجل من فعل ماذا. نظاما '
      'التطوير والإنتاج منفصلان، ومستودع الكود يبقى خاصاً.',
  'guide.entry.signatures.title': 'التوقيعات',
  'guide.entry.signatures.body':
      'احفظ توقيعك مرة واحدة في حسابك. توقيع واحد فقط يكون نشطاً، '
      'ويضعه Flow تلقائياً عند الاعتماد وعند طباعة الورقة — تحت الحقل '
      'الذي يخصه. يُحفظ التوقيع المستخرج فقط، لا الصورة التي أُخذ '
      'منها أبداً.',
  'guide.entry.startHere.title': 'ابدأ من هنا: أول مرة من البداية إلى النهاية',
  'guide.entry.startHere.body':
      'اعمل بالترتيب التالي: أولاً أنشئ موقعك، ثم أضف المستخدمين '
      'وامنحهم أدوارهم، ثم أضف الأقسام، ثم أنشئ أنواع المستندات '
      'ودوراتها، ثم احفظ توقيعك، ثم اربط Navision وبوابة مصلحة '
      'الضرائب، ثم أنشئ أول ورقة وقدّمها، ثم تابعها مباشرة لتعرف من '
      'يمسكها. وافتح الإعدادات ثم الدليل في أي وقت تحتاج فيه مساعدة؛ '
      'كل موضوع فيه زر فتح يأخذك إلى الشاشة نفسها.',
  'guide.entry.subflowNode.title': 'مرحلة تستدعي ورقة',
  'guide.entry.subflowNode.body':
      'على لوحة الدورة، عقدة استدعاء الورقة تسمي نوع الورقة '
          'المستدعاة: اكتب @ وجزءاً من الاسم ثم اختر النوع. الورقة '
          'التي تصل إلى تلك المرحلة تنتظر هناك بينما تُنشأ ورقة '
          'مرتبطة من ذلك النوع مسودةً لكاتبها نفسه تحمل الحقول '
          'المشتركة، فيكمل الكاتب تلك المسودة المرتبطة ويرسلها '
          'فتسير في دورتها الخاصة. إذا اكتملت الورقة المرتبطة '
          'غادرت الورقة المنتظرة من جانب صح، وإذا أُرجعت أو سُحبت '
          'أو أُلغيت غادرت من جانب خطأ فوراً. صِل الجانبين بالمكان '
          'الذي يجب أن تذهب إليه كل نتيجة.',
  'guide.entry.tracking.title': 'تتبع الأوراق',
  'guide.entry.tracking.body':
      'أين كل ورقة الآن، ومن يمسكها، وما توقف عن الحركة، '
          'عبر كل موقع تصل إليه.',
  'guide.entry.transferPaper.title': 'نقل ورقة',
  'guide.entry.transferPaper.body':
      'سلّم ورقة لشخص آخر في الموقع نفسه عندما يكون هو من يجب أن '
      'يحملها بعدك. يسجل Flow من سلّم ومن استلم ومتى، فلا تضيع '
      'الحيازة أبداً.',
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
  'push.title': 'إشعارات الهاتف',
  'push.body':
      'تنبيهات Flow على هذا الهاتف حتى عندما يكون التطبيق مغلقاً — '
          'المستند الذي ينتظرك يصلك خارج التطبيق. والضغط على التنبيه '
          'يفتح ذلك المستند أو قائمة إشعاراتك.',
  'push.status.disabled': 'موقوفة على هذا الهاتف. فعّلها ليصلك التنبيه خارج التطبيق.',
  'push.status.enabled': 'مفعّلة — هذا الهاتف مسجل لتنبيهات Flow.',
  'push.status.notConfigured':
      'غير مهيأة في هذا الإصدار بعد: ما زال التطبيق يحتاج إعداد '
          'Firebase ‏(google-services.json) وإعادة بناء.',
  'push.status.serverNotConfigured':
      'هذا الهاتف جاهز، لكن الخادم لا يستطيع إرسال الإشعارات بعد — '
          'بيانات Firebase الخاصة به غير مهيأة.',
  'push.status.permissionDenied':
      'أندرويد يحظر إشعارات Flow. اسمح بها من إعدادات الهاتف ثم '
          'فعّلها هنا من جديد.',
  'push.status.failed': 'تعذّر تسجيل هذا الهاتف. تحقق من الاتصال وحاول من جديد.',
  'push.status.unknown': 'جارٍ فحص هذا الهاتف…',
  'push.test': 'إرسال اختبار',
  'push.testSent': 'أُرسل الاختبار — سيصل إلى هذا الهاتف بعد لحظات.',
};
