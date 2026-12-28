import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/delegates.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/settings/data/guide_progress_store.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/domain/entities/guide_roles.dart';

PayloadDto me({
  String? onboardingCompletedAt,
  List<String> roles = const ['standard_user'],
  PayloadDto effective = const PayloadDto.empty(),
}) => PayloadDto({
  'id': 'u1',
  'fullName': 'Test User',
  'onboardingCompletedAt': onboardingCompletedAt,
  'roles': roles,
  'effective': effective,
});

class _Profile implements ProfileRepository {
  _Profile(this.account);
  PayloadDto account;
  int completions = 0;
  List<String> pending = const [];
  final List<List<String>> acks = [];
  Object? completeError;
  Object? meError;

  @override
  Future<MeAccount> me() async {
    if (meError != null) throw meError!;
    return MeAccount.fromPayload(account);
  }

  @override
  Future<void> completeOnboarding() async {
    if (completeError != null) throw completeError!;
    completions++;
    account = PayloadDto({...account.toJson(), 'onboardingCompletedAt': '2026-12-23T00:00:00Z'});
  }

  @override
  Future<GuideRoles> guideState() async => GuideRoles.fromPayload(PayloadDto({
    'pendingGuideRoles': pending,
    'guideSeenRoles': const [],
  }));

  @override
  Future<void> ackGuides(List<String> roleCodes) async => acks.add(roleCodes);

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Store implements GuideProgressStore {
  GuideProgress progress = const GuideProgress();
  Object? writeError;
  @override
  Future<GuideProgress> read() async => progress;
  @override
  Future<void> write(GuideProgress next) async {
    if (writeError != null) throw writeError!;
    progress = next;
  }
}

Widget _app(ProfileRepository profile, Widget home, {String locale = 'en'}) =>
    MultiBlocProvider(
      providers: [
        BlocProvider(create: (_) => LocaleCubit(locale)),
        BlocProvider(create: (_) => NoticeCubit()),
      ],
      child: RepositoryProvider<ProfileRepository>.value(
        value: profile,
        child: MaterialApp(
          locale: Locale(locale),
          supportedLocales: const [Locale('en'), Locale('ar')],
          localizationsDelegates: appLocalizationsDelegates,
          home: home,
        ),
      ),
    );

/// The Aurora hero is the repeating Flow loading mark, so the tour never
/// "settles": pump fixed frames instead of pumpAndSettle.
Future<void> _pumpTour(WidgetTester tester) async {
  await tester.pump();
  for (var i = 0; i < 8; i++) {
    await tester.pump(const Duration(milliseconds: 250));
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  final secure = <String, String>{};
  setUp(() {
    secure.clear();
    TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger
        .setMockMethodCallHandler(
          const MethodChannel('plugins.it_nomads.com/flutter_secure_storage'),
          (call) async {
            final args = (call.arguments as Map?) ?? const <String, dynamic>{};
            switch (call.method) {
              case 'read':
                return secure[args['key']];
              case 'write':
                secure[args['key'] as String] = args['value'] as String;
                return null;
              case 'delete':
                secure.remove(args['key']);
                return null;
              case 'readAll':
                return secure;
              default:
                return null;
            }
          },
        );
  });

  group('onboarding steps', () {
    test('welcome + setup for everyone, admin setup only with capability', () {
      final standard = onboardingStepsFor(MeAccount.fromPayload(me())).map((s) => s.id).toList();
      expect(standard, [
        'welcome',
        'documents',
        'approvals',
        'account',
        'notifications',
        'guide',
      ]);
      final admin = onboardingStepsFor(
        MeAccount.fromPayload(me(
          effective: PayloadDto({
            'manageSites': true,
            'manageUserRoles': true,
            'manageDocuments': true,
            'admin.integrations': true,
          }),
        )),
      ).map((s) => s.id).toList();
      expect(
        admin,
        containsAllInOrder([
          'locations',
          'people',
          'types',
          'integrations',
          'guide',
        ]),
      );
    });

    test('done only when the stamp is present', () {
      expect(onboardingDone(MeAccount.fromPayload(me())), isFalse);
      expect(onboardingDone(MeAccount.fromPayload(me(onboardingCompletedAt: ''))), isFalse);
      expect(onboardingDone(MeAccount.fromPayload(me(onboardingCompletedAt: '2026-12-23'))), isTrue);
    });
  });
}
