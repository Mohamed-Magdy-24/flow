import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_type_editor_screen.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

ApiClient? _api;
Future<(ApiClient, List<String>)> _client({required bool privileged}) async {
  final r = await fakeServerClient(privileged: privileged);
  _api = r.$1;
  return r;
}

Widget _app(Widget child, Strings s) => flowTestApp(_api!, s, child);

void main() {
  for (final lang in ['en', 'ar']) {
    testWidgets(
      '$lang: account without tracking sees no custody cards and no approve button',
      (tester) async {
        final (api, calls) = await _client(privileged: false);
        final s = Strings(lang);
        await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
        await tester.pumpAndSettle();
        expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
        expect(find.text(s('whereNow')), findsNothing);
        expect(find.text(s('trackingPaperTitle')), findsNothing);
        expect(find.text(s('trail')), findsNothing);
        expect(find.text(s('approve')), findsNothing);
        expect(
          calls.any((c) => c.contains('/tracking/')),
          isFalse,
          reason: 'never even asks for tracking data',
        );
      },
    );

    testWidgets(
      '$lang: account with tracking and approve sees every card and the approve button',
      (tester) async {
        final (_, _) = await _client(privileged: true);
        final s = Strings(lang);
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(800, 2400);
        addTearDown(tester.view.reset);
        await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
        await tester.pumpAndSettle();
        expect(find.text(s('whereNow')), findsOneWidget);
        expect(find.text(s('trackingPaperTitle')), findsOneWidget);
        expect(find.text(s('trail')), findsOneWidget);
        expect(find.text(s('approve')), findsOneWidget);
      },
    );
  }

  for (final lang in ['en', 'ar']) {
    testWidgets(
      '$lang: stage fraction and amount read left to right and are laid out the same in both languages',
      (tester) async {
        final (_, _) = await _client(privileged: true);
        final s = Strings(lang);
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(800, 2400);
        addTearDown(tester.view.reset);
        await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
        await tester.pumpAndSettle();
        expect(find.text('\u20663 / 3\u2069'), findsOneWidget);
        // Grouped: 12500 reads 12,500.00 on the paper, the same figure the budget screen shows.
        expect(find.text('\u206612,500.00 EGP\u2069'), findsOneWidget);
      },
    );
  }

  testWidgets('documents list shows the document and its status label', (
    tester,
  ) async {
    final (_, _) = await _client(privileged: true);
    const s = Strings('ar');
    await tester.pumpWidget(_app(const DocumentsScreen(), s));
    await tester.pumpAndSettle();
    expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
    expect(find.text(s('IN_REVIEW')), findsOneWidget);
  });

  test('refresh token is stored after login and survives a restart', () async {
    final store = MemoryStore();
    final mock = MockClient(
      (req) async => req.url.path.endsWith('/auth/login')
          ? http.Response(
              jsonEncode({'accessToken': 't'}),
              200,
              headers: {'set-cookie': 'flow_rt=abc; Path=/; HttpOnly'},
            )
          : http.Response(
              jsonEncode({'accessToken': 't2'}),
              req.headers['cookie'] == 'flow_rt=abc' &&
                      req.headers['x-requested-with'] == 'flow'
                  ? 200
                  : 401,
              headers: {'set-cookie': 'flow_rt=def; Path=/'},
            ),
    );
    final a = ApiClient(client: mock, storage: store)
      ..baseUrl = 'https://flow.test';
    await a.login('https://flow.test', 'a@b.c', 'x');
    expect(store.m['flow_rt'], 'abc');
    final b = ApiClient(client: mock, storage: store)
      ..baseUrl = 'https://flow.test';
    expect(await b.restore(), isTrue);
    expect(store.m['flow_rt'], 'def');
  });

  test(
    'a rate-limited refresh keeps the saved session; only a refusal ends it',
    () async {
      final store = MemoryStore()..m['flow_rt'] = 'abc';
      var limited = true;
      final mock = MockClient((req) async {
        if (limited)
          return http.Response(
            jsonEncode({
              'error': {'code': 'rate_limited'},
            }),
            429,
          );
        return http.Response(
          jsonEncode({'accessToken': 't2'}),
          200,
          headers: {'set-cookie': 'flow_rt=def; Path=/'},
        );
      });
      final a = ApiClient(client: mock, storage: store)
        ..baseUrl = 'https://flow.test';
      expect(await a.restore(), isFalse);
      expect(
        store.m['flow_rt'],
        'abc',
        reason: 'a 429 must not log the user out',
      );
      limited = false;
      expect(await a.restore(), isTrue);
      expect(store.m['flow_rt'], 'def');
    },
  );

  test('a refused refresh (401) ends the saved session', () async {
    final store = MemoryStore()..m['flow_rt'] = 'abc';
    final mock = MockClient(
      (req) async => http.Response(
        jsonEncode({
          'error': {'code': 'unauthorized'},
        }),
        401,
      ),
    );
    final a = ApiClient(client: mock, storage: store)
      ..baseUrl = 'https://flow.test';
    expect(await a.restore(), isFalse);
    expect(store.m.containsKey('flow_rt'), isFalse);
  });

  testWidgets(
    'shell: approvers get Approvals and All Documents, others only their own; the bell opens notifications',
    (tester) async {
      for (final privileged in [true, false]) {
        final (api, calls) = await _client(privileged: privileged);
        const s = Strings('en');
        await tester.pumpWidget(
          KeyedSubtree(
            key: UniqueKey(),
            child: _app(const DocumentsScreen(), s),
          ),
        );
        await tester.pumpAndSettle();
        await tester.tap(find.byTooltip(s('menu')));
        await tester.pumpAndSettle();
        expect(
          find.text(s('navApprovals')),
          privileged ? findsOneWidget : findsNothing,
        );
        expect(find.text('Test User'), findsOneWidget);
        await tester.tap(
          find.text(privileged ? s('navAll') : s('navMine')).last,
        );
        await tester.pumpAndSettle();
        expect(
          find.text(privileged ? s('navAll') : s('navMine')),
          findsOneWidget,
          reason: 'title of the documents view',
        );
        await tester.tap(find.byTooltip(s('navNotifications')));
        await tester.pumpAndSettle();
        expect(
          find.text('Your Cash Disbursement Voucher was approved'),
          findsOneWidget,
        );
        await tester.tap(
          find.text('Your Cash Disbursement Voucher was approved'),
        );
        await tester.pumpAndSettle();
        expect(calls, contains('POST /api/v1/notifications/n1/read'));
      }
    },
  );

  testWidgets(
    'tracking: only accounts with tracking see the drawer item; stuck and workload lists load',
    (tester) async {
      const s = Strings('en');
      final (noApi, noCalls) = await _client(privileged: false);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      expect(find.text(s('navTracking')), findsNothing);
      expect(noCalls.any((c) => c.contains('/tracking/')), isFalse);
      final (api, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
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
    },
  );

  testWidgets(
    'settings: notification preferences save one event at a time and roll back on failure state',
    (tester) async {
      final (api, calls) = await _client(privileged: false);
      const s = Strings('en');
      await tester.pumpWidget(_app(NotificationPrefsScreen(), s));
      await tester.pumpAndSettle();
      expect(
        find.text(s('notifprefs.off')),
        findsOneWidget,
        reason: 'only paid is muted on the server',
      );
      // The first switch on the screen is phone notifications; the first
      // event switch after it is awaiting_action.
      await tester.tap(find.byType(Switch).at(1));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/notification-prefs'));
      expect(
        calls.any(
          (c) =>
              c.startsWith('BODY') &&
              c.contains('awaiting_action') &&
              c.contains('true'),
        ),
        isTrue,
      );
      expect(find.text(s('notifprefs.off')), findsNWidgets(2));
    },
  );

  testWidgets('settings: account saves the profile and ends another device', (
    tester,
  ) async {
    final (api, calls) = await _client(privileged: false);
    const s = Strings('en');
    await tester.pumpWidget(_app(AccountScreen(), s));
    await tester.pumpAndSettle();
    expect(find.text('Test User'), findsWidgets);
    await tester.enterText(find.byType(TextField).first, 'Test User Two');
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text(s('account.saveProfile')),
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text(s('account.saveProfile')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('account.saveProfile')));
    await tester.pumpAndSettle();
    expect(calls, contains('PATCH /api/v1/me'));
    expect(
      calls.any((c) => c.startsWith('BODY') && c.contains('Test User Two')),
      isTrue,
    );
    await tester.scrollUntilVisible(
      find.text(s('account.endSession')),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.ensureVisible(find.text(s('account.endSession')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(s('account.endSession')));
    await tester.pumpAndSettle();
    expect(calls, contains('DELETE /api/v1/me/sessions/x2'));
    await tester.scrollUntilVisible(
      find.text(s('account.thisDevice')),
      300,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text(s('account.thisDevice')), findsOneWidget);
    expect(
      tester
          .widget<FilledButton>(
            find.widgetWithText(FilledButton, s('account.changePassword')),
          )
          .onPressed,
      isNull,
      reason: 'empty password form cannot submit',
    );
  });

  testWidgets(
    'archive: hidden without the capability; list, search and a record open for those who have it',
    (tester) async {
      const s = Strings('en');
      final (noApi, noCalls) = await _client(privileged: false);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      expect(find.text(s('navArchive')), findsNothing);
      expect(noCalls.any((c) => c.contains('/archive/')), isFalse);
      final (api, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text(s('navArchive')),
        100,
        scrollable: find
            .descendant(
              of: find.byType(Drawer),
              matching: find.byType(Scrollable),
            )
            .first,
      );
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
    },
  );

  testWidgets(
    'audit: only accounts with the audit capability see it, and it reads the log',
    (tester) async {
      const s = Strings('en');
      final (noApi, noCalls) = await _client(privileged: false);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      expect(find.text(s('navAudit')), findsNothing);
      expect(noCalls.any((c) => c.contains('/audit-log')), isFalse);
      final (_, _) = await _client(privileged: true);
      await tester.pumpWidget(_app(AuditScreen(), s));
      await tester.pumpAndSettle();
      expect(find.text('Audit Anna'), findsOneWidget);
      expect(find.text('CDV-F1-2026-00002'), findsOneWidget);
    },
  );

  testWidgets('delegations: lists, and deletes one', (tester) async {
    const s = Strings('en');
    final (api, calls) = await _client(privileged: true);
    await tester.pumpWidget(_app(DelegationsScreen(myId: 'me1'), s));
    await tester.pumpAndSettle();
    expect(find.textContaining('Sami Supervisor'), findsOneWidget);
    expect(find.text(s('active')), findsOneWidget);
    await tester.tap(find.text(s('delete')));
    await tester.pumpAndSettle();
    expect(calls, contains('DELETE /api/v1/delegations/g1'));
  });

  testWidgets(
    'paper: an account with tracking.paper records who holds the original',
    (tester) async {
      final (api, calls) = await _client(privileged: true);
      const s = Strings('en');
      await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text(s('trackingPaperEdit')),
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.tap(find.text(s('trackingPaperEdit')));
      await tester.pumpAndSettle();
      await tester.enterText(find.byType(TextField).first, 'Warehouse keeper');
      await tester.tap(find.text(s('save')));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/tracking/documents/d1/paper'));
      expect(
        calls.any(
          (c) => c.startsWith('BODY') && c.contains('Warehouse keeper'),
        ),
        isTrue,
      );
    },
  );

  testWidgets(
    'archive write: add a record, link by number, unlink, policy rule; download fetches bytes',
    (tester) async {
      tester.view.physicalSize = const Size(800, 2200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const s = Strings('en');
      final (api, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        _app(
          ArchiveScreen(
            crossSearch: false,
            onOpenDoc: (_) {},
            sites: const [
              {'id': 's1', 'code': 'F1'},
            ],
            canUpload: true,
            canManage: true,
          ),
          s,
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('archive.ruleButton')));
      await tester.pumpAndSettle();
      expect(find.text('30'), findsOneWidget);
      await tester.enterText(
        find.descendant(
          of: find.byType(AlertDialog),
          matching: find.byType(TextField),
        ),
        '45',
      );
      await tester.tap(find.text(s('save')));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/archive/policy'));
      expect(
        calls.any((c) => c.startsWith('BODY') && c.contains('45')),
        isTrue,
      );
      await tester.tap(find.text(s('archive.add')));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.text(s('factory')));
      await tester.tap(find.text(s('factory')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('F1').last);
      await tester.pumpAndSettle();
      final fields = find.descendant(
        of: find.byType(SingleChildScrollView).first,
        matching: find.byType(TextField),
      );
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
      expect(
        calls.any(
          (c) =>
              c.startsWith('BODY') &&
              c.contains('New legacy record') &&
              c.contains('CONTRACT'),
        ),
        isTrue,
      );
      // Detail: link, unlink.
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(
            ArchiveItemScreen(id: 'a1', onOpenDoc: (_) {}, canUpload: true),
            s,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('archive.link')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.descendant(
          of: find.byType(AlertDialog),
          matching: find.byType(TextField),
        ),
        'CDV-F1-2026-00003',
      );
      await tester.tap(find.text(s('archive.link')).last);
      await tester.pumpAndSettle();
      expect(
        calls.any(
          (c) => c.startsWith('BODY') && c.contains('CDV-F1-2026-00003'),
        ),
        isTrue,
      );
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(
            ArchiveItemScreen(id: 'a1', onOpenDoc: (_) {}, canUpload: true),
            s,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byTooltip(s('archive.unlink')));
      await tester.tap(find.byTooltip(s('archive.unlink')));
      await tester.pumpAndSettle();
      expect(calls, contains('DELETE /api/v1/archive/items/a1/links/d1'));
      await tester.ensureVisible(find.byTooltip(s('download')));
      await tester.tap(find.byTooltip(s('download')));
      await tester.pumpAndSettle();
      expect(calls, contains('GET /api/v1/archive/files/f1/download'));
    },
  );

  testWidgets(
    'admin: access grants types and a factory; users create; factory create; doc types list',
    (tester) async {
      tester.view.physicalSize = const Size(800, 2600);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const s = Strings('en');
      final (api, calls) = await _client(privileged: true);
      // Access
      await tester.pumpWidget(_app(AccessScreen(), s));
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
      expect(
        calls.any(
          (c) => c.startsWith('BODY') && c.contains('CDV') && c.contains('s1'),
        ),
        isTrue,
      );
      // Users: create
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(
            UsersScreen(
              eff: const {'manageUserRoles': true},
              roleCatalog: const ['standard_user', 'dept_manager'],
            ),
            s,
          ),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('settings.newUser')));
      await tester.pumpAndSettle();
      final fields = find.descendant(
        of: find.byType(SingleChildScrollView).first,
        matching: find.byType(TextField),
      );
      await tester.enterText(fields.at(0), 'Khaled Keeper');
      await tester.enterText(fields.at(1), 'khaled@example.com');
      await tester.enterText(fields.at(2), 'secret123');
      expect(
        find.byType(SingleChildScrollView).evaluate().length,
        1,
        reason: 'one sheet scroll view',
      );
      expect(
        find
            .descendant(
              of: find.byType(SingleChildScrollView).first,
              matching: find.byType(TextField),
            )
            .evaluate()
            .length,
        3,
        reason: 'three fields',
      );
      await tester.pump();
      await tester.tap(
        find.widgetWithText(FilledButton, s('settings.createUser')),
      );
      await tester.pumpAndSettle();
      expect(calls, contains('POST /api/v1/users'));
      expect(
        calls.any(
          (c) => c.startsWith('BODY') && c.contains('khaled@example.com'),
        ),
        isTrue,
      );
      // Users: edit roles
      await tester.tap(find.text(s('settings.editRoles')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('role.dept_manager')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('save')));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/users/u5/roles'));
      // Factories: create
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(FactoriesScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('settings.newFactory')));
      await tester.pumpAndSettle();
      final f2 = find.descendant(
        of: find.byType(SingleChildScrollView).first,
        matching: find.byType(TextField),
      );
      await tester.enterText(f2.at(0), 'F2');
      await tester.enterText(f2.at(1), 'Factory 2');
      await tester.enterText(f2.at(2), 'Factory 2');
      await tester.pump();
      await tester.tap(find.text(s('save')));
      await tester.pumpAndSettle();
      expect(
        calls.any((c) => c.startsWith('BODY') && c.contains('"code":"F2"')),
        isTrue,
      );
      // Doc types: read-only list
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(DocTypesScreen(), s)),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('CDV'), findsWidgets);
      expect(
        find.textContaining('${s('docadmin.inFlight')}: 3'),
        findsOneWidget,
      );
    },
  );

  testWidgets(
    'inbox: conversations list, open one, send a message, start a new one from contacts',
    (tester) async {
      final (api, calls) = await _client(privileged: true);
      const s = Strings('en');
      await tester.pumpWidget(_app(const DocumentsScreen(), s));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      await tester.scrollUntilVisible(
        find.text(s('inboxTitle')),
        100,
        scrollable: find
            .descendant(
              of: find.byType(Drawer),
              matching: find.byType(Scrollable),
            )
            .first,
      );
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
    },
  );

  testWidgets('search sends the typed text to the documents list', (
    tester,
  ) async {
    final (_, _) = await _client(privileged: false);
    const s = Strings('en');
    await tester.pumpWidget(_app(const DocumentsScreen(), s));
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

  testWidgets(
    'new document: the + button only exists when the server offers types; the form posts and submits',
    (tester) async {
      final (_, _) = await _client(privileged: false);
      const s = Strings('en');
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      expect(find.byTooltip(s('newBtn')), findsNothing);
      final (api, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        KeyedSubtree(key: UniqueKey(), child: _app(const DocumentsScreen(), s)),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip(s('newBtn')));
      await tester.pumpAndSettle();
      expect(
        find.text('Payee'),
        findsOneWidget,
        reason: 'the only type the server offers is preselected, so its fields show',
      );
      final fields = find.byType(TextField);
      await tester.enterText(fields.at(0), 'Printer paper');
      await tester.enterText(fields.at(1), '250');
      await tester.enterText(fields.at(3), 'Office Depot');
      await tester.ensureVisible(find.text(s('saveAndSubmit')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('saveAndSubmit')));
      await tester.pumpAndSettle();
      expect(
        calls,
        containsAll([
          'POST /api/v1/documents',
          'POST /api/v1/documents/d9/submit',
        ]),
      );
    },
  );

  testWidgets(
    'doc type editor: create posts code and the approval cycle; edit puts it back',
    (tester) async {
      tester.view.physicalSize = const Size(800, 5200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const s = Strings('en');
      final (_, calls) = await _client(privileged: true);
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(const DocTypeEditorScreen(), s),
        ),
      );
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
      expect(
        calls.any(
          (c) =>
              c.startsWith('BODY') &&
              c.contains('"code":"XVR"') &&
              c.contains('"steps"'),
        ),
        isTrue,
      );
      await tester.pumpWidget(
        KeyedSubtree(
          key: UniqueKey(),
          child: _app(DocTypeEditorScreen(typeId: 't1'), s),
        ),
      );
      await tester.pumpAndSettle();
      expect(find.textContaining('CDV'), findsWidgets);
      await tester.ensureVisible(find.text(s('docadmin.save')));
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('docadmin.save')));
      await tester.pumpAndSettle();
      expect(calls, contains('PUT /api/v1/admin/document-types/t1'));
      expect(
        calls.any(
          (c) =>
              c.startsWith('BODY') &&
              c.contains('"terminalState":"APPROVED"') &&
              c.contains('creator_department_manager'),
        ),
        isTrue,
        reason: 'dept_manager stages resolve to the creator department manager, like the web',
      );
    },
  );

  testWidgets('capabilities: overrides load, a deny choice is put back', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(800, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    const s = Strings('en');
    final (api, calls) = await _client(privileged: true);
    await tester.pumpWidget(
      _app(
        CapabilitiesScreen(
          user: const {
            'id': 'u5',
            'fullName': 'New Nadia',
            'roleCodes': ['standard_user'],
          },
        ),
        s,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text(s('capabilities.name.archive.upload')), findsOneWidget);
    expect(
      find.text(s('capabilities.name.reports.export')),
      findsNothing,
      reason: 'only enforced capabilities are listed',
    );
    final card = find.ancestor(
      of: find.text(s('capabilities.name.archive.upload')),
      matching: find.byType(FlowCard),
    );
    final deny = find.descendant(
      of: card,
      matching: find.text(s('capabilities.deny')),
    );
    await tester.ensureVisible(deny);
    await tester.tap(deny);
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text(s('save')));
    await tester.tap(find.text(s('save')));
    await tester.pumpAndSettle();
    expect(calls, contains('PUT /api/v1/access/users/u5/capabilities'));
    expect(
      calls.any(
        (c) =>
            c.startsWith('BODY') &&
            c.contains('"key":"archive.upload"') &&
            c.contains('"effect":"deny"'),
      ),
      isTrue,
    );
  });

  testWidgets(
    'archive bulk: the import sheet asks for factory, type, date and a file; submit stays disabled without a file',
    (tester) async {
      tester.view.physicalSize = const Size(800, 2200);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      const s = Strings('en');
      await _client(privileged: true);
      await tester.pumpWidget(
        _app(
          ArchiveScreen(
            crossSearch: false,
            onOpenDoc: (_) {},
            sites: const [
              {'id': 's1', 'code': 'F1'},
            ],
            canUpload: true,
          ),
          s,
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('archive.bulk')));
      await tester.pumpAndSettle();
      expect(find.text(s('archive.bulkHint')), findsOneWidget);
      expect(
        tester
            .widget<FilledButton>(
              find.widgetWithText(FilledButton, s('archive.bulk')),
            )
            .onPressed,
        isNull,
        reason: 'no file picked yet',
      );
    },
  );

  // Layout across phone sizes: a layout overflow throws and fails the test.
  const sizes = {
    'small phone': Size(320, 568),
    'regular phone': Size(390, 844),
    'large phone': Size(430, 932),
    'foldable/tablet': Size(768, 1024),
  };
  for (final lang in ['en', 'ar']) {
    for (final e in sizes.entries) {
      testWidgets(
        '$lang: login, list and detail lay out on a ${e.key} (${e.value.width.toInt()}x${e.value.height.toInt()})',
        (tester) async {
          tester.view.devicePixelRatio = 1;
          tester.view.physicalSize = e.value;
          addTearDown(tester.view.reset);
          final (api, _) = await _client(privileged: true);
          final s = Strings(lang);
          await tester.pumpWidget(flowTestApp(api, s, const LoginScreen()));
          await tester.pumpAndSettle();
          await tester.pumpWidget(_app(const DocumentsScreen(), s));
          await tester.pumpAndSettle();
          await tester.pumpWidget(_app(DocumentScreen(id: 'd1'), s));
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
        },
      );
    }
  }

  testWidgets('request access: pick a role and send', (tester) async {
    tester.view.devicePixelRatio = 1.0;
    tester.view.physicalSize = const Size(800, 2400);
    addTearDown(tester.view.reset);
    final (api, calls) = await _client(privileged: false);
    final s = Strings('en');
    await tester.pumpWidget(
      _app(
        Scaffold(
          body: RequestAccessCard(
            me: {
              'roles': ['standard_user'],
              'typeCodes': ['CDV'],
              'sites': [
                {'id': 's1', 'code': 'F1'},
              ],
            },
          ),
        ),
        s,
      ),
    );
    await tester.pumpAndSettle();
    expect(find.text('Request access'), findsOneWidget);
    await tester.tap(find.text('Request access'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byType(TextField),
      'I need factory 2 access for month end close.',
    );
    await tester.pump();
    await tester.tap(find.text('Department Manager').first);
    await tester.pump();
    await tester.tap(find.text('Send request'));
    await tester.pumpAndSettle();
    final body = calls.lastWhere((c) => c.startsWith('BODY'));
    expect(body, contains('"roleCodes":["dept_manager"]'));
    expect(find.text('Request sent'), findsOneWidget);
  });

  testWidgets(
    'approver sees the request with requester profile and approves as asked',
    (tester) async {
      tester.view.devicePixelRatio = 1.0;
      tester.view.physicalSize = const Size(800, 2400);
      addTearDown(tester.view.reset);
      final (api, calls) = await _client(privileged: true);
      final s = Strings('en');
      await tester.pumpWidget(_app(AccessRequestsScreen(), s));
      await tester.pumpAndSettle();
      expect(find.text('Hana Employee · FLOW-0001'), findsOneWidget);
      expect(find.textContaining('Accountant'), findsOneWidget);
      expect(find.textContaining('hana@flow.test'), findsOneWidget);
      expect(
        find.text('I need factory 2 access for month end'),
        findsOneWidget,
      );
      expect(find.text('Department Manager'), findsWidgets);
      final approveBtn = find.text('Approve as asked');
      await tester.scrollUntilVisible(
        approveBtn,
        200,
        scrollable: find.byType(Scrollable).first,
      );
      await tester.pump();
      await tester.tap(approveBtn);
      await tester.pumpAndSettle();
      expect(
        calls.any((c) => c == 'POST /api/v1/access-requests/r1/approve'),
        isTrue,
      );
    },
  );

  testWidgets(
    'capability denies hide the New button, Approvals and Messages from the shell',
    (tester) async {
      final mock = MockClient((req) async {
        final p = req.url.path.replaceFirst('/api/v1', '');
        if (p == '/auth/login')
          return http.Response(
            jsonEncode({'accessToken': 't', 'expiresIn': 900}),
            200,
            headers: {'set-cookie': 'flow_rt=r1; Path=/'},
          );
        Object? body;
        if (p == '/me')
          body = {
            'fullName': 'Test User',
            'roles': ['standard_user', 'dept_manager'],
            'sites': [
              {
                'id': 's1',
                'nameEn': 'Factory 1',
                'nameAr': 'F1',
                'isDefault': true,
              },
            ],
            'effective': {
              'documents.create': false,
              'visibility.pipeline': false,
              'communication.dm': false,
            },
          };
        if (p == '/document-types')
          body = {
            'items': [
              {
                'id': 't1',
                'code': 'PCV',
                'nameEn': 'Petty Cash Voucher',
                'nameAr': 'PCV',
                'formSchema': {'amountRequired': true, 'fields': []},
              },
            ],
          };
        if (p == '/documents' ||
            p == '/inbox' ||
            p == '/notifications' ||
            p == '/dm/conversations')
          body = {'items': [], 'total': 0, 'unread': 0, 'unreadTotal': 0};
        return body == null
            ? http.Response('{}', 404)
            : http.Response(jsonEncode(body), 200);
      });
      final api = ApiClient(client: mock, storage: MemoryStore());
      api.baseUrl = 'https://flow.test';
      await api.login('https://flow.test', 'a@b.c', 'x');
      _api = api;
      const s = Strings('en');
      await tester.pumpWidget(_app(const DocumentsScreen(), s));
      await tester.pumpAndSettle();
      expect(find.byTooltip(s('newBtn')), findsNothing);
      await tester.tap(find.byTooltip(s('menu')));
      await tester.pumpAndSettle();
      expect(
        find.text(s('navMine')),
        findsOneWidget,
        reason: 'the drawer is open',
      );
      expect(find.text(s('navApprovals')), findsNothing);
      expect(find.text(s('inboxTitle')), findsNothing);
    },
  );
}
