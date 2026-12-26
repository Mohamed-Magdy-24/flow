import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/delegates.dart';
import 'package:flow_mobile/core/l10n/onboarding_guide_strings.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/onboarding/presentation/cubit/onboarding_cubit.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen.dart';
import 'package:flow_mobile/features/settings/data/guide_progress_store.dart';
import 'package:flow_mobile/features/settings/domain/guide_entries.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/guide_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';

JsonMap me({
  String? onboardingCompletedAt,
  List<String> roles = const ['standard_user'],
  Map<String, dynamic> effective = const {},
}) => {
  'id': 'u1',
  'fullName': 'Test User',
  'onboardingCompletedAt': onboardingCompletedAt,
  'roles': roles,
  'effective': effective,
};

class _Profile implements ProfileRepository {
  _Profile(this.account);
  JsonMap account;
  int completions = 0;
  List<String> pending = const [];
  final List<List<String>> acks = [];
  Object? completeError;
  Object? meError;

  @override
  Future<JsonMap> me() async {
    if (meError != null) throw meError!;
    return account;
  }

  @override
  Future<void> completeOnboarding() async {
    if (completeError != null) throw completeError!;
    completions++;
    account = {...account, 'onboardingCompletedAt': '2026-12-23T00:00:00Z'};
  }

  @override
  Future<JsonMap> guideState() async => {
    'pendingGuideRoles': pending,
    'guideSeenRoles': const [],
  };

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
            final args = (call.arguments as Map?) ?? const {};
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

  group('OnboardingCubit', () {
    test(
      'first sign-in tours, next/next, finish stamps and baselines',
      () async {
        final profile = _Profile(me());
        final store = _Store();
        final cubit = OnboardingCubit(profile, NoticeCubit(), store: store);
        await pumpEventQueue();
        expect(cubit.state.phase, OnboardingPhase.tour);
        cubit.next();
        cubit.next();
        expect(cubit.state.step, 2);
        cubit.back();
        expect(cubit.state.step, 1);
        await cubit.finish();
        expect(profile.completions, 1);
        expect(cubit.state.phase, OnboardingPhase.done);
        expect(store.progress.seenGrants, contains('role:standard_user'));
        await cubit.close();
      },
    );

    test(
      'stamped account goes straight through; pending guide notices',
      () async {
        final profile = _Profile(me(onboardingCompletedAt: '2026-12-23'))
          ..pending = ['finance_manager'];
        final notice = NoticeCubit();
        final cubit = OnboardingCubit(profile, notice, store: _Store());
        await pumpEventQueue();
        expect(cubit.state.phase, OnboardingPhase.done);
        expect(notice.state!.messageKey, 'guide.newGrantNotice');
        await cubit.close();
        await notice.close();
      },
    );

    test(
      'load failure is state with retry; finish failure is a notice',
      () async {
        final profile = _Profile(me())..meError = ApiException(500);
        final notice = NoticeCubit();
        final cubit = OnboardingCubit(profile, notice, store: _Store());
        await pumpEventQueue();
        expect(cubit.state.phase, OnboardingPhase.failed);
        expect(cubit.state.failure, isA<ServerFailure>());
        profile.meError = null;
        await cubit.load();
        expect(cubit.state.phase, OnboardingPhase.tour);
        profile.completeError = ApiException(503);
        await cubit.finish();
        expect(cubit.state.phase, OnboardingPhase.tour);
        expect(notice.state!.failure, isA<ServerFailure>());
        await cubit.close();
        await notice.close();
      },
    );
  });
}
