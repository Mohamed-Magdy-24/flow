const onboardingEnA = <String, String>{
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
  'guide.entry.emailPaper.title': 'Paper from email',
  'guide.entry.emailPaper.body':
      'Paste a raw email you sent yourself, or — when the operator has '
      'configured the papers mailbox — email it from your own account '
      'address with a subject like [CDV] title and amount:, currency: and '
      'site: lines. Either way it becomes your draft paper with its '
      'attachments, and the same email never creates two papers.',
  'guide.entry.integrations.title': 'Integrations',
};
