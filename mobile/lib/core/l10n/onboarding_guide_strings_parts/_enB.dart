part of '../onboarding_guide_strings.dart';

const _enB = <String, String>{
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
  'push.status.disabled':
      'Off on this phone. Turn it on to be reached outside the app.',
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
  'push.status.failed':
      'Could not register this phone. Check the connection and try again.',
  'push.status.unknown': 'Checking this phone…',
  'push.test': 'Send a test',
  'push.testSent': 'Test sent — it should arrive on this phone in a moment.',
};
