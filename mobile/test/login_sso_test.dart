import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/auth/domain/entities/department.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/dtos/login_view_dto.dart';

class FakeAuthRepository implements AuthRepository {
  bool ssoEnabled = false;
  String? ssoLabel;
  String? challenge;
  Object? ssoError;
  String? openedUrl;

  @override
  Future<({bool enabled, String? label})> oidcStatus(String server) async =>
      (enabled: ssoEnabled, label: ssoLabel);

  @override
  Future<String?> signInWithSso({
    required String server,
    required bool rememberMe,
    required Future<bool> Function(String authorizationUrl) openBrowser,
  }) async {
    if (ssoError != null) throw ssoError!;
    await openBrowser('https://login.example.com/authorize?state=x');
    return challenge;
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);

  @override
  Future<List<Department>> departments(String server) async => const [];
}

void main() {
  group('single sign-on on the sign-in screen (#58)', () {
    test(
      'button stays hidden while the server has no provider enabled',
      () async {
        final repo = FakeAuthRepository();
        final cubit = LoginCubit(repo, languageCode: 'en');
        await cubit.loadSsoStatus('https://flow.example.com');
        final dto = LoginViewDto.fromState(
          cubit.state,
          strings: const Strings('en'),
          serverIsCompiled: false,
        );
        expect(dto.showSso, isFalse);
        await cubit.close();
      },
    );

    test('enabled provider shows the operator label and signs in', () async {
      final repo = FakeAuthRepository()
        ..ssoEnabled = true
        ..ssoLabel = 'Company sign-in';
      String? opened;
      final cubit = LoginCubit(
        repo,
        languageCode: 'en',
        openBrowser: (url) async {
          opened = url;
          return true;
        },
      );
      await cubit.loadSsoStatus('https://flow.example.com');
      final dto = LoginViewDto.fromState(
        cubit.state,
        strings: const Strings('en'),
        serverIsCompiled: false,
      );
      expect(dto.showSso, isTrue);
      expect(dto.ssoLabel, 'Company sign-in');
      await cubit.signInWithSso('https://flow.example.com');
      expect(opened, contains('login.example.com'));
      expect(cubit.state.signedIn, isTrue);
      await cubit.close();
    });

    test('default label is translated, Arabic included', () async {
      final repo = FakeAuthRepository()..ssoEnabled = true;
      final cubit = LoginCubit(repo, languageCode: 'ar');
      await cubit.loadSsoStatus('https://flow.example.com');
      final dto = LoginViewDto.fromState(
        cubit.state,
        strings: const Strings('ar'),
        serverIsCompiled: false,
      );
      expect(dto.ssoLabel, 'الدخول بتسجيل الدخول الموحد');
      await cubit.close();
    });

    test('two-step account lands on the code step after SSO', () async {
      final repo = FakeAuthRepository()
        ..ssoEnabled = true
        ..challenge = 'challenge-1';
      final cubit = LoginCubit(
        repo,
        languageCode: 'en',
        openBrowser: (_) async => true,
      );
      await cubit.signInWithSso('https://flow.example.com');
      expect(cubit.state.awaitingCode, isTrue);
      expect(cubit.state.signedIn, isFalse);
      await cubit.close();
    });

    test(
      'a refused SSO sign-in explains itself, not as a wrong password',
      () async {
        final repo = FakeAuthRepository()
          ..ssoEnabled = true
          ..ssoError = ApiException(401);
        final cubit = LoginCubit(
          repo,
          languageCode: 'en',
          openBrowser: (_) async => true,
        );
        await cubit.signInWithSso('https://flow.example.com');
        expect(cubit.state.errorKey, 'ssoFailed');
        expect(cubit.state.signedIn, isFalse);
        await cubit.close();
      },
    );
  });
}
