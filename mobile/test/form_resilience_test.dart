import 'dart:async';
import 'dart:convert';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/utils/numerals.dart';
import 'package:flow_mobile/features/documents/data/draft_autosave_store.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

class _Store implements TokenStore {
  final m = <String, String>{};
  @override
  Future<String?> read(String k) async => m[k];
  @override
  Future<void> write(String k, String v) async => m[k] = v;
  @override
  Future<void> delete(String k) async => m.remove(k);
}

class _DraftStore implements DraftAutosaveStore {
  final drafts = <String?, LocalDraft>{};
  @override
  Future<LocalDraft?> read(String? ownerId) async => drafts[ownerId];
  @override
  Future<void> write(String? ownerId, LocalDraft draft) async => drafts[ownerId] = draft;
  @override
  Future<void> clear(String? ownerId) async => drafts.remove(ownerId);
}

class _FakeProfile implements ProfileRepository {
  @override
  Future<JsonMap> me() async => {'effective': <String, dynamic>{}};
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _FakeDocs implements DocumentRepository {
  JsonMap? createdBody;
  String? submitKey;
  var creates = 0;

  @override
  Future<JsonMap> create(JsonMap draft, {String? idempotencyKey}) async {
    creates++;
    createdBody = draft;
    return {'id': 'doc-1', 'version': 1};
  }

  @override
  Future<void> submit(String id, Object? version, {String? idempotencyKey}) async => submitKey = idempotencyKey;

  var approves = 0;
  Completer<void>? approveGate;
  final approveKeys = <String?>[];

  @override
  Future<JsonMap> get(String id) async => {'status': 'APPROVED'};

  @override
  Future<void> approve(String id, Object? version, {String? signature, String? idempotencyKey}) async {
    approves++;
    approveKeys.add(idempotencyKey);
    await approveGate?.future;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  group('Arabic numerals', () {
    test('Arabic-Indic and Eastern digits read as the number they are', () {
      expect(parseLocalizedNumber('١٢٣٤'), 1234);
      expect(parseLocalizedNumber('۱۲۳۴'), 1234);
      expect(normalizeNumerals('١٬٢٣٤٫٥٠'), '1234.50');
      expect(parseLocalizedNumber('٤٢٫٥'), 42.5);
      expect(parseLocalizedNumber('abc'), isNull);
      expect(parseLocalizedNumber('12a'), isNull);
    });
  });

  group('timeout and retry', () {
    ApiClient client(http.Client mock, List<Duration> sleeps) => ApiClient(
          client: mock,
          storage: _Store(),
          requestTimeout: const Duration(milliseconds: 50),
          sleeper: (d) async => sleeps.add(d),
        )..baseUrl = 'https://flow.test';

    test('a read that times out is retried with backoff and then answers', () async {
      var attempts = 0;
      final sleeps = <Duration>[];
      final mock = MockClient((req) async {
        attempts++;
        if (attempts < 3) await Future<void>.delayed(const Duration(milliseconds: 200));
        return http.Response(jsonEncode({'ok': true}), 200);
      });
      expect(await client(mock, sleeps).getMap('/documents'), {'ok': true});
      expect(attempts, 3);
      expect(sleeps, [const Duration(milliseconds: 300), const Duration(milliseconds: 600)]);
    });

    test('a keyed write is retried with the same key; an unkeyed write is not repeated', () async {
      final keys = <String?>[];
      var attempts = 0;
      final mock = MockClient((req) async {
        attempts++;
        keys.add(req.headers['idempotency-key']);
        if (attempts == 1) throw http.ClientException('dropped');
        return http.Response(jsonEncode({'id': 'doc-1'}), 201);
      });
      final api = client(mock, []);
      await api.postMap('/documents', {'summary': 'x'}, idempotencyKey: 'key-1');
      expect(keys, ['key-1', 'key-1']);

      attempts = 0;
      final failing = MockClient((req) async {
        attempts++;
        throw http.ClientException('dropped');
      });
      await expectLater(client(failing, []).post('/documents/doc-1/submit', {'version': 1}), throwsA(isA<http.ClientException>()));
      expect(attempts, 1, reason: 'an unkeyed write may have landed; repeating it could do it twice');
    });

    test('a hung sign-in times out instead of spinning forever', () async {
      final mock = MockClient((req) async {
        await Future<void>.delayed(const Duration(milliseconds: 200));
        return http.Response('{}', 200);
      });
      await expectLater(
        client(mock, []).login('https://flow.test', 'a@b.c', 'secret'),
        throwsA(isA<TimeoutException>()),
      );
    });
  });

  group('autosave keeps only the non-sensitive part', () {
    test('figures and credential-named fields stay out', () {
      final fields = <Map<String, dynamic>>[
        {'key': 'payee', 'type': 'text'},
        {'key': 'qty', 'type': 'number'},
        {'key': 'ibanNumber', 'type': 'text'},
        {'key': 'note', 'type': 'longtext'},
        {'key': 'when', 'type': 'date'},
      ];
      final kept = autosavableValues(fields, {'payee': 'Acme', 'qty': '5', 'ibanNumber': 'EG00', 'note': 'hi', 'when': '2026-12-24'});
      expect(kept, {'payee': 'Acme', 'note': 'hi', 'when': '2026-12-24'});
    });
  });

  testWidgets('keyboard Next walks the fields and the focused one stays visible above the keyboard on a small screen', (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 568);
    tester.view.viewInsets = const FakeViewPadding(bottom: 300);
    addTearDown(tester.view.reset);
    final controllers = [for (var i = 0; i < 8; i++) TextEditingController()];
    addTearDown(() {
      for (final c in controllers) {
        c.dispose();
      }
    });
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Builder(
          builder: (context) => ListView(
            padding: EdgeInsets.fromLTRB(16, 16, 16, 16 + MediaQuery.viewInsetsOf(context).bottom),
            children: [
              for (var i = 0; i < controllers.length; i++) ...[
                FlowField(label: 'Field $i', controller: controllers[i]),
                const SizedBox(height: 16),
              ],
            ],
          ),
        ),
      ),
    ));
    await tester.tap(find.byType(TextField).first);
    await tester.pump();
    for (var i = 0; i < controllers.length - 1; i++) {
      await tester.testTextInput.receiveAction(TextInputAction.next);
      await tester.pump();
    }
    // Let the scroll-into-view run (its delay, then the animation frames).
    await tester.pump(const Duration(milliseconds: 400));
    await tester.pumpAndSettle();
    final focused = tester.widgetList<TextField>(find.byType(TextField)).where((f) => f.focusNode?.hasFocus ?? false).toList();
    expect(focused, hasLength(1));
    expect(focused.single.controller, controllers.last, reason: 'Next should reach the last field');
    final rect = tester.getRect(find.byType(TextField).last);
    expect(rect.bottom, lessThanOrEqualTo(568 - 300), reason: 'the focused field must sit above the keyboard, not under it');
    await tester.pump(const Duration(seconds: 1));
  });

  test('a double tap on approve is locked, and a later retry reuses the same key', () async {
    final docs = _FakeDocs()..approveGate = Completer<void>();
    final cubit = DocumentCubit(docs, _FakeProfile(), NoticeCubit(), 'doc-1');
    await Future<void>.delayed(Duration.zero);
    final first = cubit.approve(3);
    final second = cubit.approve(3); // the double tap: dropped while in flight
    docs.approveGate!.complete();
    await Future.wait([first, second]);
    expect(docs.approves, 1);
    await cubit.approve(3); // a retry of the same intended approval
    expect(docs.approves, 2);
    expect(docs.approveKeys[1], docs.approveKeys[0]);
    expect(docs.approveKeys[0], isNotNull);
    await cubit.close();
  });

  testWidgets('new document: restores the autosaved form, errors inline, accepts Arabic numerals, clears the copy on save', (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(800, 2400);
    addTearDown(tester.view.reset);
    final store = _DraftStore()
      ..drafts['user-1'] = LocalDraft(
        typeCode: 'CDV',
        siteId: 'site-1',
        summary: 'مسودة محفوظة',
        currency: 'EGP',
        values: const {'payee': 'Acme'},
        savedAt: DateTime.now(),
      );
    final docs = _FakeDocs();
    final types = <Map<String, dynamic>>[
      {
        'code': 'CDV',
        'nameEn': 'Cash voucher',
        'nameAr': 'سند نقدي',
        'minAttachments': 0,
        'formSchema': {
          'amountRequired': true,
          'fields': [
            {'key': 'payee', 'type': 'text', 'required': true, 'labelEn': 'Payee', 'labelAr': 'المستفيد'},
            {'key': 'qty', 'type': 'number', 'required': true, 'labelEn': 'Qty', 'labelAr': 'الكمية'},
            {'key': 'ibanNumber', 'type': 'text', 'required': false, 'labelEn': 'IBAN', 'labelAr': 'الحساب'},
          ],
        },
      },
    ];
    final sites = <Map<String, dynamic>>[
      {'id': 'site-1', 'nameEn': 'Factory', 'nameAr': 'المصنع', 'isDefault': true},
    ];
    await tester.pumpWidget(MultiRepositoryProvider(
      providers: [RepositoryProvider<DocumentRepository>.value(value: docs)],
      child: MultiBlocProvider(
        providers: [
          BlocProvider(create: (_) => LocaleCubit('ar')),
          BlocProvider(create: (_) => NoticeCubit()),
        ],
        child: MaterialApp(
          home: Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: FilledButton(
                  onPressed: () => Navigator.of(context).push(MaterialPageRoute<String>(
                    builder: (_) => NewDocumentScreen(types: types, sites: sites, ownerId: 'user-1', autosaveStore: store),
                  )),
                  child: const Text('open'),
                ),
              ),
            ),
          ),
        ),
      ),
    ));
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    // Restored: the summary and the non-sensitive field are back.
    expect(find.text('مسودة محفوظة'), findsOneWidget);
    expect(find.text('Acme'), findsOneWidget);

    final t = Strings('ar');
    // Inline error: clear the summary and try to save.
    final fields = find.byType(TextField);
    await tester.enterText(fields.at(0), '');
    await tester.tap(find.text(t('saveDraft')));
    await tester.pumpAndSettle();
    expect(find.text(t('errors.field.required')), findsNWidgets(3), reason: 'summary, amount and qty each carry their own inline error');
    expect(docs.creates, 0);

    // Arabic numerals in the amount and the number field are accepted.
    await tester.enterText(fields.at(0), 'دفع للمورد');
    await tester.enterText(fields.at(1), '١٢٣٤٫٥٠'); // amount
    await tester.enterText(fields.at(4), '٣'); // qty (after summary, amount, currency, payee)
    await tester.enterText(fields.at(5), 'EG123'); // IBAN: never autosaved
    await tester.pump(const Duration(milliseconds: 800));
    final autosaved = store.drafts['user-1'];
    expect(autosaved, isNotNull);
    expect(autosaved!.values.keys, isNot(contains('ibanNumber')));
    expect(autosaved.values.keys, isNot(contains('qty')));

    await tester.tap(find.text(t('saveAndSubmit')));
    await tester.pumpAndSettle();
    expect(docs.creates, 1);
    expect(docs.createdBody?['amount'], '1234.50');
    expect((docs.createdBody?['payload'] as Map)['qty'], 3);
    expect(docs.submitKey, isNotNull, reason: 'the submit carries its own idempotency key');
    expect(store.drafts['user-1'], isNull, reason: 'the on-device copy is cleared once the paper exists');
  });
}
