import 'dart:convert';

import 'package:flow_mobile/src/api.dart';
import 'package:flow_mobile/src/screens.dart';
import 'package:flow_mobile/src/settings.dart';
import 'package:flow_mobile/src/archive.dart';
import 'package:flow_mobile/src/access_requests.dart';
import 'package:flow_mobile/src/admin.dart';
import 'package:flow_mobile/src/doctype_editor.dart';
import 'package:flow_mobile/src/strings.dart';
import 'package:flow_mobile/src/theme.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

class MemoryStore implements TokenStore {
  final Map<String, String> m = {};
  @override
  Future<String?> read(String key) async => m[key];
  @override
  Future<void> write(String key, String value) async => m[key] = value;
  @override
  Future<void> delete(String key) async => m.remove(key);
}

Map<String, dynamic> _doc({required bool privileged}) => {
      'id': 'd1', 'number': 'CDV-F1-2026-00002', 'summary': 'Workshop materials', 'amount': '12500.00', 'currency': 'EGP', 'status': 'IN_REVIEW',
      'currentStep': 3, 'version': 4, 'creatorName': 'Hana Employee', 'workflowSteps': [1, 2, 3],
      'where': privileged ? {'step': 3, 'holders': [{'name': 'Adel Accounts Admin'}]} : null,
      'actions': {'approve': privileged},
    };

/// Fake server. [privileged] mimics an account with tracking.view and an approvable document.
Future<(ApiClient, List<String>)> _client({required bool privileged}) async {
  final calls = <String>[];
  final mock = MockClient((req) async {
    calls.add('${req.method} ${req.url.path}');
    final p = req.url.path.replaceFirst('/api/v1', '');
    Map<String, dynamic>? body;
    if (p == '/auth/login') return http.Response(jsonEncode({'accessToken': 't', 'expiresIn': 900}), 200, headers: {'set-cookie': 'flow_rt=r1; Path=/'});
    if (p == '/documents') body = {'items': [_doc(privileged: privileged)]};
    if (p == '/documents/d1') body = _doc(privileged: privileged);
    if (p == '/me') body = {'fullName': 'Test User', 'roles': privileged ? ['standard_user', 'dept_manager'] : ['standard_user'], 'sites': [{'id': 's1', 'nameEn': 'Factory 1', 'nameAr': 'F1', 'isDefault': true}], 'effective': {'tracking': privileged, 'trackingPaper': privileged, 'archive': privileged, 'viewAudit': privileged, 'manageDelegations': privileged, 'archiveUpload': privileged, 'archiveManage': privileged, 'archiveDelete': privileged, 'manageAccess': privileged, 'manageUserRoles': privileged, 'manageSites': privileged, 'manageDocuments': privileged}, 'catalog': {'roles': ['standard_user', 'dept_manager', 'factory_manager', 'accounts_admin'], 'capabilities': [{'key': 'archive.upload', 'area': 'archive', 'roles': ['accounts_admin'], 'everyone': false, 'enforced': true}, {'key': 'communication.dm', 'area': 'communication', 'roles': [], 'everyone': true, 'enforced': true}, {'key': 'reports.export', 'area': 'reports', 'roles': [], 'everyone': false, 'enforced': false}]}};
    if (p == '/dm/conversations' && req.method == 'GET') body = {'items': [{'id': 'c1', 'peer_name': 'Adel Accounts Admin', 'last_body': 'Please relay the paper', 'document_number': 'CDV-F1-2026-00002', 'unread': 2}], 'unreadTotal': 2};
    if (p == '/dm/conversations/c1/messages' && req.method == 'GET') body = {'items': [{'id': 'm1', 'sender_id': 'other', 'body': 'Please relay the paper'}]};
    if (p == '/dm/conversations/c1/messages' && req.method == 'POST') return http.Response(jsonEncode({'id': 'm2', 'body': 'On it'}), 201);
    if (p == '/dm/conversations/c1/read') return http.Response('', 204);
    if (p == '/dm/contacts') body = {'items': [{'id': 'u9', 'full_name': 'Sami Supervisor', 'roles': ['accounts_supervisor']}]};
    if (p == '/dm/conversations' && req.method == 'POST') return http.Response(jsonEncode({'id': 'c1', 'reused': true}), 201);
    if (p == '/document-types') body = privileged ? {'items': [{'id': 't1', 'code': 'PCV', 'nameEn': 'Petty Cash Voucher', 'nameAr': 'PCV', 'formSchema': {'amountRequired': true, 'fields': [{'key': 'payee', 'type': 'text', 'required': true, 'labelKey': 'forms.pcv.payee', 'labelEn': 'Payee', 'labelAr': 'Payee'}]}}]} : {'items': []};
    if (p == '/documents' && req.method == 'POST') return http.Response(jsonEncode({'id': 'd9', 'version': 1}), 201);
    if (p == '/documents/d9/submit') return http.Response('', 204);
    if (p == '/inbox') body = {'items': [_doc(privileged: privileged)], 'total': 1};
    if (p == '/notifications') body = {'items': [{'id': 'n1', 'event': 'approved', 'payload': {'typeCode': 'CDV'}, 'documentId': 'd1', 'readAt': null}], 'total': 1, 'unread': 1};
    if (p == '/notifications/n1/read' || p == '/notifications/read-all') return http.Response('', 204);
    if (p == '/notification-prefs' && req.method == 'GET') body = {'muted': ['paid']};
    if (p == '/notification-prefs' && req.method == 'PUT') { calls.add('BODY ${req.body}'); return http.Response('', 204); }
    if (p == '/me' && req.method == 'PATCH') { calls.add('BODY ${req.body}'); return http.Response('', 204); }
    if (p == '/me/sessions') body = {'items': [{'id': 'x1', 'current': true, 'startedAt': '2026-12-01T10:00:00Z', 'lastActiveAt': '2026-12-05T10:00:00Z'}, {'id': 'x2', 'current': false, 'startedAt': '2026-12-02T10:00:00Z', 'lastActiveAt': '2026-12-03T10:00:00Z'}]};
    if (p == '/me/sessions/x2' && req.method == 'DELETE') return http.Response('', 204);
    if (p == '/archive/items') body = privileged ? {'items': [{'id': 'a1', 'title': 'Legacy contract 2019', 'typeCode': 'CONTRACT', 'docDate': '2019-05-01', 'siteCode': 'F1', 'referenceNo': 'REF-7', 'fileCount': 2}]} : null;
    if (p == '/archive/items/a1') body = {'item': {'id': 'a1', 'title': 'Legacy contract 2019', 'typeCode': 'CONTRACT', 'docDate': '2019-05-01', 'siteCode': 'F1', 'referenceNo': 'REF-7', 'notes': 'Signed copy'}, 'files': [{'id': 'f1', 'fileName': 'contract.pdf', 'byteSize': 2048}], 'links': [{'documentId': 'd1', 'number': 'CDV-F1-2026-00002', 'summary': 'Linked voucher'}]};
    if (p == '/audit-log') body = privileged ? {'items': [{'seq': 1, 'actorName': 'Audit Anna', 'entity': 'document', 'action': 'approve', 'at': '2026-12-01T10:00:00Z', 'documentNumber': 'CDV-F1-2026-00002'}], 'total': 1, 'page': 1, 'pageSize': 25} : null;
    if (p == '/delegations' && req.method == 'GET') body = {'items': [{'id': 'g1', 'delegatorId': 'me1', 'delegatorName': 'Test User', 'delegateId': 'u9', 'delegateName': 'Sami Supervisor', 'startsAt': '2026-12-01T10:00:00Z', 'endsAt': '2099-01-01T10:00:00Z'}]};
    if (p == '/delegations/g1' && req.method == 'DELETE') return http.Response('', 204);
    if (p == '/archive/items' && req.method == 'POST') { calls.add('BODY ${req.body}'); return http.Response(jsonEncode({'id': 'a2'}), 201); }
    if (p == '/archive/items/a1/links' && req.method == 'POST') { calls.add('BODY ${req.body}'); return http.Response(jsonEncode({'links': []}), 201); }
    if (p == '/archive/items/a1/links/d1' && req.method == 'DELETE') return http.Response('', 204);
    if (p == '/archive/items/a1' && req.method == 'DELETE') return http.Response('', 204);
    if (p == '/archive/policy' && req.method == 'GET') body = {'autoArchiveDays': 30};
    if (p == '/archive/policy' && req.method == 'PUT') { calls.add('BODY ${req.body}'); return http.Response(jsonEncode({'autoArchiveDays': 45}), 200); }
    if (p == '/archive/files/f1/download') return http.Response.bytes([1, 2, 3], 200);
    if (p == '/access/users') body = {'items': [{'id': 'u5', 'publicId': 'FL-9', 'fullName': 'New Nadia', 'email': 'nadia@example.com', 'roleCodes': ['standard_user'], 'siteIds': [], 'typeCodes': [], 'departmentId': null}]};
    if (p == '/access/options') body = {'types': [{'code': 'CDV', 'nameEn': 'Cash Voucher', 'nameAr': 'CDV'}], 'sites': [{'id': 's1', 'code': 'F1', 'nameEn': 'Factory 1', 'nameAr': 'F1'}], 'departments': [{'id': 'dp1', 'siteId': 's1', 'nameEn': 'Workshop', 'nameAr': 'Workshop'}]};
    if (p == '/access/users/u5' && req.method == 'PUT') { calls.add('BODY ${req.body}'); return http.Response('', 204); }
    if (p == '/users' && req.method == 'GET') body = {'items': [{'id': 'u5', 'fullName': 'New Nadia', 'email': 'nadia@example.com', 'siteIds': [], 'roleCodes': ['standard_user'], 'departmentId': null}]};
    if (p == '/users' && req.method == 'POST') { calls.add('BODY ${req.body}'); return http.Response(jsonEncode({'id': 'u6'}), 201); }
    if (p == '/users/u5/roles' && req.method == 'PUT') { calls.add('BODY ${req.body}'); return http.Response('', 204); }
    if (p == '/sites') body = {'items': [{'id': 's1', 'code': 'F1', 'nameEn': 'Factory 1', 'nameAr': 'F1', 'address': 'Industrial zone', 'active': true}]};
    if (p == '/sites' && req.method == 'POST') { calls.add('BODY ${req.body}'); return http.Response(jsonEncode({'id': 's2'}), 201); }
    if (p == '/sites/s1' && req.method == 'PATCH') { calls.add('BODY ${req.body}'); return http.Response(jsonEncode({'id': 's1'}), 200); }
    if (p == '/admin/document-types' && req.method == 'POST') { calls.add('BODY ${req.body}'); return http.Response(jsonEncode({'id': 't9'}), 201); }
    if (p == '/admin/document-types/t1' && req.method == 'PUT') { calls.add('BODY ${req.body}'); return http.Response(jsonEncode({'id': 't1'}), 200); }
    if (p == '/admin/document-types') body = {'items': [{'id': 't1', 'code': 'CDV', 'nameEn': 'Cash Voucher', 'nameAr': 'CDV', 'enabled': true, 'creatorRoles': ['standard_user'], 'terminalState': 'APPROVED', 'minAttachments': 1, 'steps': [{'roleCode': 'dept_manager', 'actionKind': 'approve'}], 'formSchema': {'amountRequired': true, 'fields': [{'key': 'payee', 'type': 'text', 'required': true, 'labelKey': 'forms.cdv.payee', 'labelEn': 'Payee', 'labelAr': 'Payee'}]}, 'inFlight': 3}]};
    if (p == '/access/users/u5/capabilities' && req.method == 'GET') body = {'overrides': [{'key': 'archive.upload', 'effect': 'allow'}]};
    if (p == '/access/users/u5/capabilities' && req.method == 'PUT') { calls.add('BODY ${req.body}'); return http.Response('', 204); }
    if (p == '/tracking/stuck') return privileged ? http.Response(jsonEncode({'items': [{'id': 'd1', 'number': 'CDV-F1-2026-00002', 'typeCode': 'CDV', 'summary': 'Stuck voucher', 'siteCode': 'F1', 'step': 2, 'roleCode': 'dept_manager', 'hours': 50}]}), 200) : http.Response('{}', 403);
    if (p == '/tracking/workload') return privileged ? http.Response(jsonEncode({'holders': [{'userId': 'u1', 'name': 'Holder Hana', 'count': 3, 'oldestHours': 30, 'oldestDocumentId': 'd1', 'oldestNumber': 'CDV-F1-2026-00002'}]}), 200) : http.Response('{}', 403);
    if (p == '/tracking/documents/d1/paper' && req.method == 'GET') return privileged ? http.Response(jsonEncode({'holder': 'Accounts manager', 'location': 'Cabinet 2'}), 200) : http.Response('{}', 403);
    if (p == '/tracking/documents/d1/paper' && req.method == 'PUT') { calls.add('BODY ${req.body}'); return http.Response('', 204); }
    if (p == '/access-requests/options') body = {'roles': ['accounts_supervisor', 'auditor', 'dept_manager', 'factory_manager', 'accounts_admin', 'finance_manager'], 'types': [{'code': 'CDV', 'nameEn': 'Cash Voucher', 'nameAr': 'CDV'}, {'code': 'PCV', 'nameEn': 'Petty Cash Voucher', 'nameAr': 'PCV'}], 'sites': [{'id': 's1', 'code': 'F1', 'nameEn': 'Factory 1', 'nameAr': 'F1'}, {'id': 's2', 'code': 'F2', 'nameEn': 'Factory 2', 'nameAr': 'F2'}], 'caps': [{'key': 'archive.upload', 'name': 'archive.upload', 'area': 'archive', 'roles': ['accounts_admin']}, {'key': 'reports.dashboards', 'name': 'Open dashboards', 'area': 'reports', 'roles': []}]};
    if (p == '/access-requests/mine') body = {'items': []};
    if (p == '/access-requests' && req.method == 'GET') body = privileged ? {'items': [{'id': 'r1', 'status': 'pending', 'reason': 'I need factory 2 access for month end', 'createdAt': '2026-12-05T10:00:00Z', 'requester': {'id': 'u1', 'email': 'hana@flow.test', 'fullName': 'Hana Employee', 'publicId': 'FLOW-0001', 'jobTitle': 'Accountant', 'hasAvatar': false, 'siteIds': ['s1'], 'siteCodes': ['F1'], 'departmentNameEn': 'Finance', 'roleCodes': ['standard_user'], 'typeCodes': ['CDV']}, 'roleCodes': ['dept_manager'], 'typeCodes': [], 'siteIds': ['s2'], 'capabilityKeys': []}], 'pending': 1} : {'items': [], 'pending': 0};
    if (p == '/access-requests' && req.method == 'POST') { calls.add('BODY ${req.body}'); return http.Response(jsonEncode({'id': 'r9', 'status': 'pending'}), 201); }
    if (p == '/access-requests/r1/approve') { calls.add('BODY ${req.body}'); return http.Response('', 204); }
    if (p == '/tracking/documents/d1/trail') return privileged ? http.Response(jsonEncode({'events': [{'kind': 'arrived', 'step': 3}]}), 200) : http.Response('{}', 403);
    return body == null ? http.Response('{}', 404) : http.Response(jsonEncode(body), 200);
  });
  final api = ApiClient(client: mock, storage: MemoryStore());
  api.baseUrl = 'https://flow.test';
  await api.login('https://flow.test', 'a@b.c', 'x');
  return (api, calls);
}

Widget _app(Widget child, Strings s) => MaterialApp(builder: (c, w) => Directionality(textDirection: s.isAr ? TextDirection.rtl : TextDirection.ltr, child: w!), home: child);

void main() {
  for (final lang in ['en', 'ar']) {
    testWidgets('$lang: account without tracking sees no custody cards and no approve button', (tester) async {
      final (api, calls) = await _client(privileged: false);
      final s = Strings(lang);
      await tester.pumpWidget(_app(DocumentScreen(session: Session(api, s, () {}, () {}), id: 'd1'), s));
      await tester.pumpAndSettle();
      expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
      expect(find.text(s('whereNow')), findsNothing);
      expect(find.text(s('paperTitle')), findsNothing);
      expect(find.text(s('trail')), findsNothing);
      expect(find.text(s('approve')), findsNothing);
      expect(calls.any((c) => c.contains('/tracking/')), isFalse, reason: 'never even asks for tracking data');
    });

    testWidgets('$lang: account with tracking and approve sees every card and the approve button', (tester) async {
      final (api, _) = await _client(privileged: true);
      final s = Strings(lang);
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(800, 2400);
      addTearDown(tester.view.reset);
      await tester.pumpWidget(_app(DocumentScreen(session: Session(api, s, () {}, () {}), id: 'd1'), s));
      await tester.pumpAndSettle();
      expect(find.text(s('whereNow')), findsOneWidget);
      expect(find.text(s('paperTitle')), findsOneWidget);
      expect(find.text(s('trail')), findsOneWidget);
      expect(find.text(s('approve')), findsOneWidget);
    });
  }

  for (final lang in ['en', 'ar']) {
    testWidgets('$lang: stage fraction and amount read left to right and are laid out the same in both languages', (tester) async {
      final (api, _) = await _client(privileged: true);
      final s = Strings(lang);
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(800, 2400);
      addTearDown(tester.view.reset);
      await tester.pumpWidget(_app(DocumentScreen(session: Session(api, s, () {}, () {}), id: 'd1'), s));
      await tester.pumpAndSettle();
      expect(find.text('\u20663 / 3\u2069'), findsOneWidget);
      expect(find.text('\u206612500.00 EGP\u2069'), findsOneWidget);
    });
  }

  testWidgets('documents list shows the document and its status label', (tester) async {
    final (api, _) = await _client(privileged: true);
    const s = Strings('ar');
    await tester.pumpWidget(_app(DocumentsScreen(session: Session(api, s, () {}, () {})), s));
    await tester.pumpAndSettle();
    expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
    expect(find.text(s('IN_REVIEW')), findsOneWidget);
  });

  test('refresh token is stored after login and survives a restart', () async {
    final store = MemoryStore();
    final mock = MockClient((req) async => req.url.path.endsWith('/auth/login')
        ? http.Response(jsonEncode({'accessToken': 't'}), 200, headers: {'set-cookie': 'flow_rt=abc; Path=/; HttpOnly'})
        : http.Response(jsonEncode({'accessToken': 't2'}), req.headers['cookie'] == 'flow_rt=abc' && req.headers['x-requested-with'] == 'flow' ? 200 : 401, headers: {'set-cookie': 'flow_rt=def; Path=/'}));
    final a = ApiClient(client: mock, storage: store)..baseUrl = 'https://flow.test';
    await a.login('https://flow.test', 'a@b.c', 'x');
    expect(store.m['flow_rt'], 'abc');
    final b = ApiClient(client: mock, storage: store)..baseUrl = 'https://flow.test';
    expect(await b.restore(), isTrue);
    expect(store.m['flow_rt'], 'def');
  });

  test('a rate-limited refresh keeps the saved session; only a refusal ends it', () async {
    final store = MemoryStore()..m['flow_rt'] = 'abc';
    var limited = true;
    final mock = MockClient((req) async {
      if (limited) return http.Response(jsonEncode({'error': {'code': 'rate_limited'}}), 429);
      return http.Response(jsonEncode({'accessToken': 't2'}), 200, headers: {'set-cookie': 'flow_rt=def; Path=/'});
    });
    final a = ApiClient(client: mock, storage: store)..baseUrl = 'https://flow.test';
    expect(await a.restore(), isFalse);
    expect(store.m['flow_rt'], 'abc', reason: 'a 429 must not log the user out');
    limited = false;
    expect(await a.restore(), isTrue);
    expect(store.m['flow_rt'], 'def');
  });

  test('a refused refresh (401) ends the saved session', () async {
    final store = MemoryStore()..m['flow_rt'] = 'abc';
    final mock = MockClient((req) async => http.Response(jsonEncode({'error': {'code': 'unauthorized'}}), 401));
    final a = ApiClient(client: mock, storage: store)..baseUrl = 'https://flow.test';
    expect(await a.restore(), isFalse);
    expect(store.m.containsKey('flow_rt'), isFalse);
  });

  testWidgets('shell: approvers get Approvals and All Documents, others only their own; the bell opens notifications', (tester) async {
    for (final privileged in [true, false]) {
      final (api, calls) = await _client(privileged: privileged);
      const s = Strings('en');
      await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocumentsScreen(session: Session(api, s, () {}, () {})), s)));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      expect(find.text(s('navApprovals')), privileged ? findsOneWidget : findsNothing);
      expect(find.text('Test User'), findsOneWidget);
      await tester.tap(find.text(privileged ? s('navAll') : s('navMine')).last);
      await tester.pumpAndSettle();
      expect(find.text(privileged ? s('navAll') : s('navMine')), findsOneWidget, reason: 'title of the documents view');
      await tester.tap(find.byTooltip(s('navNotifications')));
      await tester.pumpAndSettle();
      expect(find.text('Your Cash Disbursement Voucher was approved'), findsOneWidget);
      await tester.tap(find.text('Your Cash Disbursement Voucher was approved'));
      await tester.pumpAndSettle();
      expect(calls, contains('POST /api/v1/notifications/n1/read'));
    }
  });

  testWidgets('tracking: only accounts with tracking see the drawer item; stuck and workload lists load', (tester) async {
    const s = Strings('en');
    final (noApi, noCalls) = await _client(privileged: false);
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocumentsScreen(session: Session(noApi, s, () {}, () {})), s)));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip(s('menu')));
    await tester.pumpAndSettle();
    expect(find.text(s('navTracking')), findsNothing);
    expect(noCalls.any((c) => c.contains('/tracking/')), isFalse);
    final (api, calls) = await _client(privileged: true);
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocumentsScreen(session: Session(api, s, () {}, () {})), s)));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip(s('menu')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('navTracking')));
    await tester.pumpAndSettle();
    expect(find.text('Stuck voucher'), findsOneWidget);
    expect(find.text('Holder Hana'), findsOneWidget);
    expect(find.text('2d 2h'), findsOneWidget);
    await tester.tap(find.text('4h'));
    await tester.pumpAndSettle();
    expect(calls.where((c) => c == 'GET /api/v1/tracking/stuck').length, 2);
  });

  testWidgets('settings: notification preferences save one event at a time and roll back on failure state', (tester) async {
    final (api, calls) = await _client(privileged: false);
    const s = Strings('en');
    await tester.pumpWidget(_app(NotificationPrefsScreen(session: Session(api, s, () {}, () {})), s));
    await tester.pumpAndSettle();
    expect(find.text(s('notifprefs.off')), findsOneWidget, reason: 'only paid is muted on the server');
    await tester.tap(find.byType(Switch).first);
    await tester.pumpAndSettle();
    expect(calls, contains('PUT /api/v1/notification-prefs'));
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('awaiting_action') && c.contains('true')), isTrue);
    expect(find.text(s('notifprefs.off')), findsNWidgets(2));
  });

  testWidgets('settings: account saves the profile and ends another device', (tester) async {
    final (api, calls) = await _client(privileged: false);
    const s = Strings('en');
    await tester.pumpWidget(_app(AccountScreen(session: Session(api, s, () {}, () {})), s));
    await tester.pumpAndSettle();
    expect(find.text('Test User'), findsWidgets);
    await tester.enterText(find.byType(TextField).first, 'Test User Two');
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text(s('account.saveProfile')), 200, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text(s('account.saveProfile')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('account.saveProfile')));
    await tester.pumpAndSettle();
    expect(calls, contains('PATCH /api/v1/me'));
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('Test User Two')), isTrue);
    await tester.scrollUntilVisible(find.text(s('account.endSession')), 300, scrollable: find.byType(Scrollable).first);
    await tester.ensureVisible(find.text(s('account.endSession')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('account.endSession')));
    await tester.pumpAndSettle();
    expect(calls, contains('DELETE /api/v1/me/sessions/x2'));
    await tester.scrollUntilVisible(find.text(s('account.thisDevice')), 300, scrollable: find.byType(Scrollable).first);
    expect(find.text(s('account.thisDevice')), findsOneWidget);
    expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, s('account.changePassword'))).onPressed, isNull, reason: 'empty password form cannot submit');
  });

  testWidgets('archive: hidden without the capability; list, search and a record open for those who have it', (tester) async {
    const s = Strings('en');
    final (noApi, noCalls) = await _client(privileged: false);
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocumentsScreen(session: Session(noApi, s, () {}, () {})), s)));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip(s('menu')));
    await tester.pumpAndSettle();
    expect(find.text(s('navArchive')), findsNothing);
    expect(noCalls.any((c) => c.contains('/archive/')), isFalse);
    final (api, calls) = await _client(privileged: true);
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocumentsScreen(session: Session(api, s, () {}, () {})), s)));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip(s('menu')));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text(s('navArchive')), 100, scrollable: find.descendant(of: find.byType(Drawer), matching: find.byType(Scrollable)).first);
    await tester.tap(find.text(s('navArchive')));
    await tester.pumpAndSettle();
    expect(find.text('Legacy contract 2019'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, 'contract');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(calls.where((c) => c == 'GET /api/v1/archive/items').length, 2);
    await tester.tap(find.text('Legacy contract 2019'));
    await tester.pumpAndSettle();
    expect(find.text('contract.pdf'), findsOneWidget);
    expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
    expect(calls, contains('GET /api/v1/archive/items/a1'));
  });

  testWidgets('audit: only accounts with the audit capability see it, and it reads the log', (tester) async {
    const s = Strings('en');
    final (noApi, noCalls) = await _client(privileged: false);
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocumentsScreen(session: Session(noApi, s, () {}, () {})), s)));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip(s('menu')));
    await tester.pumpAndSettle();
    expect(find.text(s('navAudit')), findsNothing);
    expect(noCalls.any((c) => c.contains('/audit-log')), isFalse);
    final (api, _) = await _client(privileged: true);
    await tester.pumpWidget(_app(AuditScreen(session: Session(api, s, () {}, () {})), s));
    await tester.pumpAndSettle();
    expect(find.text('Audit Anna'), findsOneWidget);
    expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
  });

  testWidgets('delegations: lists, and deletes one', (tester) async {
    const s = Strings('en');
    final (api, calls) = await _client(privileged: true);
    await tester.pumpWidget(_app(DelegationsScreen(session: Session(api, s, () {}, () {}), myId: 'me1'), s));
    await tester.pumpAndSettle();
    expect(find.textContaining('Sami Supervisor'), findsOneWidget);
    expect(find.text(s('active')), findsOneWidget);
    await tester.tap(find.text(s('delete')));
    await tester.pumpAndSettle();
    expect(calls, contains('DELETE /api/v1/delegations/g1'));
  });

  testWidgets('paper: an account with tracking.paper records who holds the original', (tester) async {
    final (api, calls) = await _client(privileged: true);
    const s = Strings('en');
    await tester.pumpWidget(_app(DocumentScreen(session: Session(api, s, () {}, () {}), id: 'd1'), s));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text(s('paperEdit')), 200, scrollable: find.byType(Scrollable).first);
    await tester.tap(find.text(s('paperEdit')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'Warehouse keeper');
    await tester.tap(find.text(s('save')));
    await tester.pumpAndSettle();
    expect(calls, contains('PUT /api/v1/tracking/documents/d1/paper'));
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('Warehouse keeper')), isTrue);
  });

  testWidgets('archive write: add a record, link by number, unlink, policy rule; download fetches bytes', (tester) async {
    tester.view.physicalSize = const Size(800, 2200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    const s = Strings('en');
    final (api, calls) = await _client(privileged: true);
    final session = Session(api, s, () {}, () {});
    await tester.pumpWidget(_app(ArchiveScreen(session: session, crossSearch: false, onOpenDoc: (_) {}, sites: const [
      {'id': 's1', 'code': 'F1'},
    ], canUpload: true, canManage: true), s));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('archive.ruleButton')));
    await tester.pumpAndSettle();
    expect(find.text('30'), findsOneWidget);
    await tester.enterText(find.descendant(of: find.byType(AlertDialog), matching: find.byType(TextField)), '45');
    await tester.tap(find.text(s('save')));
    await tester.pumpAndSettle();
    expect(calls, contains('PUT /api/v1/archive/policy'));
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('45')), isTrue);
    await tester.tap(find.text(s('archive.add')));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text(s('factory')));
    await tester.tap(find.text(s('factory')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('F1').last);
    await tester.pumpAndSettle();
    final fields = find.descendant(of: find.byType(SingleChildScrollView).first, matching: find.byType(TextField));
    await tester.enterText(fields.at(0), 'CONTRACT');
    await tester.enterText(fields.at(1), 'New legacy record');
    await tester.ensureVisible(find.textContaining(s('archive.docDate')));
    await tester.tap(find.textContaining(s('archive.docDate')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('OK'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text(s('archive.add')).last);
    await tester.tap(find.text(s('archive.add')).last);
    await tester.pumpAndSettle();
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('New legacy record') && c.contains('CONTRACT')), isTrue);
    // Detail: link, unlink.
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(ArchiveItemScreen(session: session, id: 'a1', onOpenDoc: (_) {}, canUpload: true), s)));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('archive.link')));
    await tester.pumpAndSettle();
    await tester.enterText(find.descendant(of: find.byType(AlertDialog), matching: find.byType(TextField)), 'CDV-F1-2026-00003');
    await tester.tap(find.text(s('archive.link')).last);
    await tester.pumpAndSettle();
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('CDV-F1-2026-00003')), isTrue);
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(ArchiveItemScreen(session: session, id: 'a1', onOpenDoc: (_) {}, canUpload: true), s)));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byTooltip(s('archive.unlink')));
    await tester.tap(find.byTooltip(s('archive.unlink')));
    await tester.pumpAndSettle();
    expect(calls, contains('DELETE /api/v1/archive/items/a1/links/d1'));
    await tester.ensureVisible(find.byTooltip(s('download')));
    await tester.tap(find.byTooltip(s('download')));
    await tester.pumpAndSettle();
    expect(calls, contains('GET /api/v1/archive/files/f1/download'));
  });

  testWidgets('admin: access grants types and a factory; users create; factory create; doc types list', (tester) async {
    tester.view.physicalSize = const Size(800, 2600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    const s = Strings('en');
    final (api, calls) = await _client(privileged: true);
    final session = Session(api, s, () {}, () {});
    // Access
    await tester.pumpWidget(_app(AccessScreen(session: session), s));
    await tester.pumpAndSettle();
    expect(find.text('New Nadia'), findsOneWidget);
    expect(find.text(s('access.pending')), findsOneWidget);
    await tester.tap(find.text('New Nadia'));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('CDV · Cash Voucher'));
    await tester.pumpAndSettle();
    await tester.tap(find.textContaining('F1 · Factory 1'));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('save')));
    await tester.pumpAndSettle();
    expect(calls, contains('PUT /api/v1/access/users/u5'));
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('CDV') && c.contains('s1')), isTrue);
    // Users: create
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(UsersScreen(session: session, eff: const {'manageUserRoles': true}, roleCatalog: const ['standard_user', 'dept_manager']), s)));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('settings.newUser')));
    await tester.pumpAndSettle();
    final fields = find.descendant(of: find.byType(SingleChildScrollView).first, matching: find.byType(TextField));
    await tester.enterText(fields.at(0), 'Khaled Keeper');
    await tester.enterText(fields.at(1), 'khaled@example.com');
    await tester.enterText(fields.at(2), 'secret123');
    expect(find.byType(SingleChildScrollView).evaluate().length, 1, reason: 'one sheet scroll view');
    expect(find.descendant(of: find.byType(SingleChildScrollView).first, matching: find.byType(TextField)).evaluate().length, 3, reason: 'three fields');
    await tester.pump();
    await tester.tap(find.widgetWithText(FilledButton, s('settings.createUser')));
    await tester.pumpAndSettle();
    expect(calls, contains('POST /api/v1/users'));
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('khaled@example.com')), isTrue);
    // Users: edit roles
    await tester.tap(find.text(s('settings.editRoles')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('role.dept_manager')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('save')));
    await tester.pumpAndSettle();
    expect(calls, contains('PUT /api/v1/users/u5/roles'));
    // Factories: create
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(FactoriesScreen(session: session), s)));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('settings.newFactory')));
    await tester.pumpAndSettle();
    final f2 = find.descendant(of: find.byType(SingleChildScrollView).first, matching: find.byType(TextField));
    await tester.enterText(f2.at(0), 'F2');
    await tester.enterText(f2.at(1), 'Factory 2');
    await tester.enterText(f2.at(2), 'Factory 2');
    await tester.pump();
    await tester.tap(find.text(s('save')));
    await tester.pumpAndSettle();
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('"code":"F2"')), isTrue);
    // Doc types: read-only list
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocTypesScreen(session: session), s)));
    await tester.pumpAndSettle();
    expect(find.textContaining('CDV'), findsWidgets);
    expect(find.textContaining('${s('docadmin.inFlight')}: 3'), findsOneWidget);
  });

  testWidgets('inbox: conversations list, open one, send a message, start a new one from contacts', (tester) async {
    final (api, calls) = await _client(privileged: true);
    const s = Strings('en');
    await tester.pumpWidget(_app(DocumentsScreen(session: Session(api, s, () {}, () {})), s));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip(s('menu')));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(find.text(s('inboxTitle')), 100, scrollable: find.descendant(of: find.byType(Drawer), matching: find.byType(Scrollable)).first);
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('inboxTitle')));
    await tester.pumpAndSettle();
    expect(find.text('Adel Accounts Admin'), findsOneWidget);
    await tester.tap(find.text('Adel Accounts Admin'));
    await tester.pumpAndSettle();
    expect(find.text('Please relay the paper'), findsOneWidget);
    expect(calls, contains('POST /api/v1/dm/conversations/c1/read'));
    await tester.enterText(find.byType(TextField).last, 'On it');
    await tester.tap(find.byTooltip(s('send')));
    await tester.pumpAndSettle();
    expect(calls, contains('POST /api/v1/dm/conversations/c1/messages'));
    await tester.pageBack();
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('newConv')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Sami Supervisor'));
    await tester.pumpAndSettle();
    expect(calls, contains('POST /api/v1/dm/conversations'));
  });

  testWidgets('search sends the typed text to the documents list', (tester) async {
    final (api, calls) = await _client(privileged: false);
    const s = Strings('en');
    await tester.pumpWidget(_app(DocumentsScreen(session: Session(api, s, () {}, () {})), s));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip(s('menu')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('navMine')).first);
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField).first, 'workshop');
    await tester.testTextInput.receiveAction(TextInputAction.done);
    await tester.pumpAndSettle();
    expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
  });

  testWidgets('new document: the + button only exists when the server offers types; the form posts and submits', (tester) async {
    final (noApi, _) = await _client(privileged: false);
    const s = Strings('en');
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocumentsScreen(session: Session(noApi, s, () {}, () {})), s)));
    await tester.pumpAndSettle();
    expect(find.byTooltip(s('newBtn')), findsNothing);
    final (api, calls) = await _client(privileged: true);
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocumentsScreen(session: Session(api, s, () {}, () {})), s)));
    await tester.pumpAndSettle();
    await tester.tap(find.byTooltip(s('newBtn')));
    await tester.pumpAndSettle();
    expect(find.text('Payee'), findsOneWidget, reason: 'the only type the server offers is preselected, so its fields show');
    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), 'Printer paper');
    await tester.enterText(fields.at(1), '250');
    await tester.enterText(fields.at(3), 'Office Depot');
    await tester.ensureVisible(find.text(s('saveAndSubmit')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('saveAndSubmit')));
    await tester.pumpAndSettle();
    expect(calls, containsAll(['POST /api/v1/documents', 'POST /api/v1/documents/d9/submit']));
  });

  testWidgets('doc type editor: create posts code and the approval cycle; edit puts it back', (tester) async {
    tester.view.physicalSize = const Size(800, 2600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    const s = Strings('en');
    final (api, calls) = await _client(privileged: true);
    final session = Session(api, s, () {}, () {});
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocTypeEditorScreen(session: session), s)));
    await tester.pumpAndSettle();
    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), 'XVR');
    await tester.enterText(fields.at(1), 'Extra Voucher');
    await tester.enterText(fields.at(2), 'Extra Voucher AR');
    await tester.ensureVisible(find.text(s('docadmin.create')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('docadmin.create')));
    await tester.pumpAndSettle();
    expect(calls, contains('POST /api/v1/admin/document-types'));
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('"code":"XVR"') && c.contains('"steps"')), isTrue);
    await tester.pumpWidget(KeyedSubtree(key: UniqueKey(), child: _app(DocTypeEditorScreen(session: session, typeId: 't1'), s)));
    await tester.pumpAndSettle();
    expect(find.textContaining('CDV'), findsWidgets);
    await tester.ensureVisible(find.text(s('docadmin.save')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('docadmin.save')));
    await tester.pumpAndSettle();
    expect(calls, contains('PUT /api/v1/admin/document-types/t1'));
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('"terminalState":"APPROVED"') && c.contains('creator_department_manager')), isTrue, reason: 'dept_manager stages resolve to the creator department manager, like the web');
  });

  testWidgets('capabilities: overrides load, a deny choice is put back', (tester) async {
    tester.view.physicalSize = const Size(800, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    const s = Strings('en');
    final (api, calls) = await _client(privileged: true);
    final session = Session(api, s, () {}, () {});
    await tester.pumpWidget(_app(CapabilitiesScreen(session: session, user: const {'id': 'u5', 'fullName': 'New Nadia', 'roleCodes': ['standard_user']}), s));
    await tester.pumpAndSettle();
    expect(find.text(s('capabilities.name.archive.upload')), findsOneWidget);
    expect(find.text(s('capabilities.name.reports.export')), findsNothing, reason: 'only enforced capabilities are listed');
    final card = find.ancestor(of: find.text(s('capabilities.name.archive.upload')), matching: find.byType(FlowCard));
    final deny = find.descendant(of: card, matching: find.text(s('capabilities.deny')));
    await tester.ensureVisible(deny);
    await tester.tap(deny);
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text(s('save')));
    await tester.tap(find.text(s('save')));
    await tester.pumpAndSettle();
    expect(calls, contains('PUT /api/v1/access/users/u5/capabilities'));
    expect(calls.any((c) => c.startsWith('BODY') && c.contains('"key":"archive.upload"') && c.contains('"effect":"deny"')), isTrue);
  });

  testWidgets('archive bulk: the import sheet asks for factory, type, date and a file; submit stays disabled without a file', (tester) async {
    tester.view.physicalSize = const Size(800, 2200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    const s = Strings('en');
    final (api, _) = await _client(privileged: true);
    final session = Session(api, s, () {}, () {});
    await tester.pumpWidget(_app(ArchiveScreen(session: session, crossSearch: false, onOpenDoc: (_) {}, sites: const [{'id': 's1', 'code': 'F1'}], canUpload: true), s));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('archive.bulk')));
    await tester.pumpAndSettle();
    expect(find.text(s('archive.bulkHint')), findsOneWidget);
    expect(tester.widget<FilledButton>(find.widgetWithText(FilledButton, s('archive.bulk'))).onPressed, isNull, reason: 'no file picked yet');
  });

  // Layout across phone sizes: a layout overflow throws and fails the test.
  const sizes = {'small phone': Size(320, 568), 'regular phone': Size(390, 844), 'large phone': Size(430, 932), 'foldable/tablet': Size(768, 1024)};
  for (final lang in ['en', 'ar']) {
    for (final e in sizes.entries) {
      testWidgets('$lang: login, list and detail lay out on a ${e.key} (${e.value.width.toInt()}x${e.value.height.toInt()})', (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = e.value;
        addTearDown(tester.view.reset);
        final (api, _) = await _client(privileged: true);
        final s = Strings(lang);
        final session = Session(api, s, () {}, () {});
        await tester.pumpWidget(_app(LoginScreen(api: api, strings: s, onLanguage: () {}, onSignedIn: () {}), s));
        await tester.pumpAndSettle();
        await tester.pumpWidget(_app(DocumentsScreen(session: session), s));
        await tester.pumpAndSettle();
        await tester.pumpWidget(_app(DocumentScreen(session: session, id: 'd1'), s));
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      });
    }
  }

  testWidgets('request access: pick a role and send', (tester) async {
    tester.view.devicePixelRatio = 1.0;
    tester.view.physicalSize = const Size(800, 2400);
    addTearDown(tester.view.reset);
    final (api, calls) = await _client(privileged: false);
    final s = Strings('en');
    await tester.pumpWidget(_app(Scaffold(body: RequestAccessCard(session: Session(api, s, () {}, () {}), me: {'roles': ['standard_user'], 'typeCodes': ['CDV'], 'sites': [{'id': 's1', 'code': 'F1'}]})), s));
    await tester.pumpAndSettle();
    expect(find.text('Request access'), findsOneWidget);
    await tester.tap(find.text('Request access'));
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'I need factory 2 access for month end close.');
    await tester.pump();
    await tester.tap(find.text('Department Manager').first);
    await tester.pump();
    await tester.tap(find.text('Send request'));
    await tester.pumpAndSettle();
    final body = calls.lastWhere((c) => c.startsWith('BODY'));
    expect(body, contains('"roleCodes":["dept_manager"]'));
    expect(find.text('Request sent'), findsOneWidget);
  });

  testWidgets('approver sees the request with requester profile and approves as asked', (tester) async {
    tester.view.devicePixelRatio = 1.0;
    tester.view.physicalSize = const Size(800, 2400);
    addTearDown(tester.view.reset);
    final (api, calls) = await _client(privileged: true);
    final s = Strings('en');
    await tester.pumpWidget(_app(AccessRequestsScreen(session: Session(api, s, () {}, () {})), s));
    await tester.pumpAndSettle();
    expect(find.text('Hana Employee · FLOW-0001'), findsOneWidget);
    expect(find.textContaining('Accountant'), findsOneWidget);
    expect(find.textContaining('hana@flow.test'), findsOneWidget);
    expect(find.text('I need factory 2 access for month end'), findsOneWidget);
    expect(find.text('Department Manager'), findsWidgets);
    final approveBtn = find.text('Approve as asked');
    await tester.scrollUntilVisible(approveBtn, 200, scrollable: find.byType(Scrollable).first);
    await tester.pump();
    await tester.tap(approveBtn);
    await tester.pumpAndSettle();
    expect(calls.any((c) => c == 'POST /api/v1/access-requests/r1/approve'), isTrue);
  });

  testWidgets('capability denies hide the New button, Approvals and Messages from the shell', (tester) async {
    final mock = MockClient((req) async {
      final p = req.url.path.replaceFirst('/api/v1', '');
      if (p == '/auth/login') return http.Response(jsonEncode({'accessToken': 't', 'expiresIn': 900}), 200, headers: {'set-cookie': 'flow_rt=r1; Path=/'});
      Object? body;
      if (p == '/me') body = {'fullName': 'Test User', 'roles': ['standard_user', 'dept_manager'], 'sites': [{'id': 's1', 'nameEn': 'Factory 1', 'nameAr': 'F1', 'isDefault': true}], 'effective': {'documents.create': false, 'visibility.pipeline': false, 'communication.dm': false}};
      if (p == '/document-types') body = {'items': [{'id': 't1', 'code': 'PCV', 'nameEn': 'Petty Cash Voucher', 'nameAr': 'PCV', 'formSchema': {'amountRequired': true, 'fields': []}}]};
      if (p == '/documents' || p == '/inbox' || p == '/notifications' || p == '/dm/conversations') body = {'items': [], 'total': 0, 'unread': 0, 'unreadTotal': 0};
      return body == null ? http.Response('{}', 404) : http.Response(jsonEncode(body), 200);
    });
    final api = ApiClient(client: mock, storage: MemoryStore());
    api.baseUrl = 'https://flow.test';
    await api.login('https://flow.test', 'a@b.c', 'x');
    const s = Strings('en');
    await tester.pumpWidget(_app(DocumentsScreen(session: Session(api, s, () {}, () {})), s));
    await tester.pumpAndSettle();
    expect(find.byTooltip(s('newBtn')), findsNothing);
    await tester.tap(find.byTooltip(s('menu')));
    await tester.pumpAndSettle();
    expect(find.text(s('navMine')), findsOneWidget, reason: 'the drawer is open');
    expect(find.text(s('navApprovals')), findsNothing);
    expect(find.text(s('inboxTitle')), findsNothing);
  });
}
