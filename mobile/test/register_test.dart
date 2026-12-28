import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';

import 'support/harness.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

class _Store implements TokenStore {
  final m = <String, String>{};
  @override
  Future<String?> read(String key) async => m[key];
  @override
  Future<void> write(String key, String value) async => m[key] = value;
  @override
  Future<void> delete(String key) async => m.remove(key);
}

void main() {
  for (final lang in ['en', 'ar']) {
    testWidgets(
      '$lang: registering sends name, department (from factory) and email, and the position in one call',
      (tester) async {
        tester.view.devicePixelRatio = 1;
        tester.view.physicalSize = const Size(800, 2600);
        addTearDown(tester.view.reset);
        final calls = <String>[];
        PayloadDto? registered;
        final mock = MockClient((req) async {
          final p = req.url.path.replaceFirst('/api/v1', '');
          calls.add('${req.method} $p');
          if (p == '/auth/registration-options') {
            return http.Response.bytes(
              utf8.encode(
                jsonEncode({
                  'departments': [
                    {
                      'id': 'd-f1',
                      'siteCode': 'F1',
                      'nameEn': 'Finance',
                      'nameAr': 'المالية',
                    },
                    {
                      'id': 'd-f2',
                      'siteCode': 'F2',
                      'nameEn': 'Production',
                      'nameAr': 'الإنتاج',
                    },
                  ],
                }),
              ),
              200,
            );
          }
          if (p == '/auth/register') {
            registered = PayloadDto.fromDynamic(jsonDecode(req.body));
            return http.Response(
              jsonEncode({'accessToken': 't'}),
              201,
              headers: {'set-cookie': 'flow_rt=r; Path=/'},
            );
          }
          return http.Response('{}', 404);
        });
        final api = ApiClient(client: mock, storage: _Store());
        final s = Strings(lang);
        var signedIn = false;
        await tester.pumpWidget(
          flowTestApp(
            api,
            s,
            const LoginScreen(),
            onSignedIn: () => signedIn = true,
          ),
        );
        await tester.pumpAndSettle();
        await tester.tap(find.text(s('newHere')));
        await tester.pumpAndSettle();
        expect(find.text(s('regNote')), findsOneWidget);
        final fields = find.byType(TextField);
        await tester.enterText(fields.at(0), 'https://flow.test');
        await tester.pumpAndSettle();
        await tester.tap(find.text(s('factoryPick')));
        await tester.pumpAndSettle();
        await tester.tap(find.text('F2').last);
        await tester.pumpAndSettle();
        await tester.tap(find.text(s('departmentPick')));
        await tester.pumpAndSettle();
        expect(
          find.text(lang == 'ar' ? 'المالية' : 'Finance'),
          findsNothing,
          reason: 'only the picked factory departments are offered',
        );
        await tester.tap(
          find.text(lang == 'ar' ? 'الإنتاج' : 'Production').last,
        );
        await tester.pumpAndSettle();
        await tester.enterText(fields.at(1), 'Sara Ali');
        await tester.enterText(fields.at(2), 'Accountant');
        await tester.enterText(fields.at(3), 'sara@flow.test');
        await tester.enterText(fields.at(4), 'Password1!');
        await tester.enterText(fields.at(5), 'Password1!');
        await tester.tap(find.text(s('regSubmit')));
        await tester.pumpAndSettle();
        expect(
          registered,
          PayloadDto({
            'fullName': 'Sara Ali',
            'email': 'sara@flow.test',
            'password': 'Password1!',
            'departmentId': 'd-f2',
            'jobTitle': 'Accountant',
            'locale': lang,
          }),
        );
        expect(signedIn, isTrue);
      },
    );
  }

  testWidgets(
    'register refuses a short password and a mismatch before calling the server',
    (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(800, 2600);
      addTearDown(tester.view.reset);
      var registerCalls = 0;
      final mock = MockClient((req) async {
        if (req.url.path.endsWith('/auth/register')) registerCalls++;
        return http.Response.bytes(
          utf8.encode(
            jsonEncode({
              'departments': [
                {
                  'id': 'd1',
                  'siteCode': 'F1',
                  'nameEn': 'Finance',
                  'nameAr': 'المالية',
                },
              ],
            }),
          ),
          200,
        );
      });
      const s = Strings('en');
      await tester.pumpWidget(
        flowTestApp(
          ApiClient(client: mock, storage: _Store()),
          s,
          const LoginScreen(),
        ),
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('newHere')));
      await tester.pumpAndSettle();
      final fields = find.byType(TextField);
      await tester.enterText(fields.at(0), 'https://flow.test');
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('factoryPick')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('F1').last);
      await tester.pumpAndSettle();
      await tester.tap(find.text(s('departmentPick')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Finance').last);
      await tester.pumpAndSettle();
      await tester.enterText(fields.at(1), 'Sara Ali');
      await tester.enterText(fields.at(2), 'Accountant');
      await tester.enterText(fields.at(3), 'sara@flow.test');
      await tester.enterText(fields.at(4), 'short');
      await tester.enterText(fields.at(5), 'short');
      await tester.tap(find.text(s('regSubmit')));
      await tester.pumpAndSettle();
      expect(find.text(s('weak')), findsOneWidget);
      await tester.enterText(fields.at(4), 'Password1!');
      await tester.enterText(fields.at(5), 'Different1!');
      await tester.tap(find.text(s('regSubmit')));
      await tester.pumpAndSettle();
      expect(find.text(s('mismatch')), findsOneWidget);
      expect(registerCalls, 0);
    },
  );
}
