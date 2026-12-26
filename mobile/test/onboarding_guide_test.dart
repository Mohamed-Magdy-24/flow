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
  group('onboarding steps', () {
    test('welcome + setup for everyone, admin setup only with capability', () {
      final standard = onboardingStepsFor(me()).map((s) => s.id).toList();
      expect(standard, [
        'welcome',
        'documents',
        'approvals',
        'account',
        'notifications',
        'guide',
      ]);
      final admin = onboardingStepsFor(
        me(
          effective: {
            'manageSites': true,
            'manageUserRoles': true,
            'manageDocuments': true,
            'admin.integrations': true,
          },
        ),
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
      expect(onboardingDone(me()), isFalse);
      expect(onboardingDone(me(onboardingCompletedAt: '')), isFalse);
      expect(onboardingDone(me(onboardingCompletedAt: '2026-12-23')), isTrue);
    });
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

  group('guide by role', () {
    test('entries filter by capability and sort A-Z in the language', () {
      const t = Strings('en');
      final standard = guideEntriesFor(me(), t).map((e) => e.id).toList();
      expect(standard, containsAll(['account', 'documents', 'notifications']));
      expect(standard, isNot(contains('locations')));
      expect(standard, isNot(contains('users')));
      final titles = guideEntriesFor(
        me(),
        t,
      ).map((e) => t(e.titleKey)).toList();
      expect(titles, [...titles]..sort());
      final admin = guideEntriesFor(
        me(effective: {'manageSites': true, 'manageUserRoles': true}),
        t,
      );
      expect(admin.map((e) => e.id), containsAll(['locations', 'users']));
      const ar = Strings('ar');
      final arTitles = guideEntriesFor(
        me(),
        ar,
      ).map((e) => ar(e.titleKey)).toList();
      expect(arTitles, [...arTitles]..sort());
    });

    test('tutorial path follows the logged-in role', () {
      const t = Strings('en');
      final finance = tutorialFor(
        me(
          roles: ['finance_manager'],
          effective: {
            'documents.approve': true,
            'manageAccess': true,
            'budgets': true,
            'manageDelegations': true,
            'viewAudit': true,
          },
        ),
        t,
      );
      expect(finance['finance_manager']!.map((s) => s.entry.id), [
        'startHere',
        'account',
        'approvals',
        'accessRequests',
        'budgets',
        'delegations',
        'audit',
      ]);
      // A step the account cannot reach is not on its path.
      final locked = tutorialFor(me(roles: ['finance_manager']), t);
      expect(locked['finance_manager']!.map((s) => s.entry.id), [
        'startHere',
        'account',
      ]);
    });

    test('parity entries: everyone vs capability-gated, targets resolve', () {
      const t = Strings('en');
      final standard = guideEntriesFor(me(), t).map((e) => e.id).toSet();
      expect(
        standard,
        containsAll([
          'startHere',
          'dependentPapers',
          'transferPaper',
          'resilience',
          'accountSecurity',
          'signatures',
          'liveGraph',
        ]),
      );
      for (final gated in [
        'canvas',
        'pdfForm',
        'subflowNode',
        'scanForm',
        'navisionLink',
        'productionOps',
        'securityReference',
      ]) {
        expect(standard, isNot(contains(gated)), reason: gated);
      }
      final admin = guideEntriesFor(
        me(
          effective: {
            'manageDocuments': true,
            'integrations.ownAccount': true,
            'viewAudit': true,
          },
        ),
        t,
      );
      expect(
        admin.map((e) => e.id),
        containsAll([
          'canvas',
          'pdfForm',
          'subflowNode',
          'scanForm',
          'navisionLink',
          'productionOps',
          'securityReference',
        ]),
      );
      // Every parity entry has en+ar title/body and a real target or none.
      const parity = [
        'startHere',
        'canvas',
        'subflowNode',
        'scanForm',
        'liveGraph',
        'dependentPapers',
        'navisionLink',
        'pdfForm',
        'transferPaper',
        'resilience',
        'accountSecurity',
        'productionOps',
        'securityReference',
        'signatures',
      ];
      for (final id in parity) {
        final entry = guideEntryById(id)!;
        expect(
          const Strings('en')(entry.titleKey),
          isNot(entry.titleKey),
          reason: id,
        );
        expect(
          const Strings('ar')(entry.bodyKey),
          isNot(entry.bodyKey),
          reason: id,
        );
        if (entry.target != null) {
          expect(
            guideTargetScreen(entry.target, me()),
            isNotNull,
            reason: '$id -> ${entry.target}',
          );
        }
      }
      expect(guideEntryById('startHere')!.target, 'guide');
      expect(guideEntryById('dependentPapers')!.target, isNull);
      // Role paths start at startHere; administrator meets the new topics.
      final paths = tutorialFor(
        me(
          roles: ['administrator'],
          effective: {
            'manageSites': true,
            'manageUserRoles': true,
            'manageAccess': true,
            'manageDocuments': true,
            'admin.integrations': true,
            'viewAudit': true,
          },
        ),
        t,
      );
      final ids = paths['administrator']!.map((s) => s.entry.id).toList();
      expect(ids.first, 'startHere');
      expect(
        ids,
        containsAllInOrder([
          'canvas',
          'subflowNode',
          'pdfForm',
          'scanForm',
          'liveGraph',
          'navisionLink',
          'securityReference',
        ]),
      );
    });

    test('new grants diff against the baseline, never on first sight', () {
      expect(newGrantsOf(me(), const GuideProgress()), isEmpty);
      const seen = GuideProgress(seenGrants: {'role:standard_user'});
      final fresh = newGrantsOf(
        me(roles: ['standard_user', 'cfo'], effective: {'budgets': true}),
        seen,
      );
      expect(fresh, {'role:cfo', 'cap:budgets'});
    });
  });

  group('GuideCubit', () {
    test('pending role is named; completing its path acks it', () async {
      final profile = _Profile(
        me(onboardingCompletedAt: '2026-12-23', roles: ['standard_user']),
      )..pending = ['standard_user'];
      final cubit = GuideCubit(profile, NoticeCubit(), store: _Store());
      await pumpEventQueue();
      expect(cubit.state.newGrants, contains('role:standard_user'));
      for (final stepId in tutorialStepIdsFor(
        profile.account,
        'standard_user',
      )) {
        await cubit.toggleStep(stepId, true);
      }
      expect(profile.acks, [
        ['standard_user'],
      ]);
      expect(cubit.state.pendingRoles, isEmpty);
      await cubit.close();
    });

    test('a failed step persist rolls back and notices', () async {
      final profile = _Profile(me(onboardingCompletedAt: '2026-12-23'));
      final store = _Store();
      final notice = NoticeCubit();
      final cubit = GuideCubit(profile, notice, store: store);
      await pumpEventQueue();
      store.writeError = ApiException(500);
      await cubit.toggleStep('standard_user:account', true);
      expect(cubit.state.progress.doneSteps, isEmpty);
      expect(notice.state!.failure, isA<ServerFailure>());
      await cubit.close();
      await notice.close();
    });
  });

  group('locations rename', () {
    test('every factory sentence reads as location, en and ar', () {
      const en = Strings('en');
      expect(en('factory'), 'Location');
      expect(en('accountSites'), 'Locations');
      expect(en('accountNoSites'), 'No locations');
      expect(en('role.factory_manager'), 'Location Manager');
      const ar = Strings('ar');
      expect(ar('factory'), isNot(contains('مصنع')));
      expect(
        renameToLocations('المصانع والمصنع', isAr: true),
        'المواقع والموقع',
      );
    });

    test('onboarding/guide strings exist in both languages', () {
      expect(onboardingGuideEnKeys.difference(onboardingGuideArKeys), isEmpty);
      expect(onboardingGuideArKeys.difference(onboardingGuideEnKeys), isEmpty);
      for (final key in onboardingGuideEnKeys) {
        expect(const Strings('en')(key), isNot(key), reason: key);
        expect(const Strings('ar')(key), isNot(key), reason: key);
      }
    });
  });

  test('guide targets resolve to configure screens', () {
    expect(guideTargetScreen('locations', me()), isA<LocationsScreen>());
    expect(guideTargetScreen('guide', me()), isA<GuideScreen>());
    expect(guideTargetScreen(null, me()), isNull);
    expect(guideTargetScreen('approvals', me()), isNull);
  });

  testWidgets('gate: welcome next/next reaches setup, skip stamps', (
    tester,
  ) async {
    final profile = _Profile(me());
    await tester.pumpWidget(
      _app(profile, const OnboardingGate(child: Text('desk'))),
    );
    await _pumpTour(tester);
    expect(find.text('Welcome to Flow'), findsOneWidget);
    await tester.tap(find.text('Next'));
    await _pumpTour(tester);
    expect(find.text('Your documents'), findsOneWidget);
    await tester.tap(find.text('Skip for now'));
    await _pumpTour(tester);
    expect(profile.completions, 1);
    expect(find.text('desk'), findsOneWidget);
  });

  testWidgets('aurora glass: one animated Flow mark, chips, dots, pill next', (
    tester,
  ) async {
    final profile = _Profile(me());
    await tester.pumpWidget(
      _app(profile, const OnboardingGate(child: Text('desk'))),
    );
    await _pumpTour(tester);
    expect(find.byKey(const ValueKey('onboarding-aurora')), findsOneWidget);
    expect(find.byKey(const ValueKey('onboarding-glass-card')), findsOneWidget);
    expect(find.byKey(const ValueKey('onboarding-hero')), findsOneWidget);
    // The same loading mark (paper + orbiting lights), and no other logo.
    expect(find.byType(FlowLoading), findsOneWidget);
    expect(find.byType(FlowLogo), findsNothing);
    // Floating chips are localized labels around the document.
    expect(find.text('Documents'), findsOneWidget);
    expect(find.text('Approvals'), findsOneWidget);
    expect(find.text('Signatures'), findsOneWidget);
    expect(find.byKey(const ValueKey('onboarding-dots')), findsOneWidget);
    expect(find.byKey(const ValueKey('onboarding-skip')), findsOneWidget);
    final next = find.byKey(const ValueKey('onboarding-next'));
    expect(next, findsOneWidget);
    // Full-width pill: nearly the content width, pill radius, accent role.
    expect(tester.getSize(next).width, greaterThan(300));
    final button = tester.widget<FilledButton>(next);
    expect(button.style!.backgroundColor!.resolve({}), Palette.accent);
    expect(find.byIcon(LucideIcons.arrowRight), findsOneWidget);
    // Setup steps keep their mid-tour configure-screen button.
    for (var i = 0; i < 3; i++) {
      await tester.tap(find.text('Next'));
      await _pumpTour(tester);
    }
    expect(find.text('Set up: your profile and signature'), findsOneWidget);
    expect(find.text('Open'), findsOneWidget);
    expect(find.text('Back'), findsOneWidget);
    await tester.tap(find.text('Back'));
    await _pumpTour(tester);
    expect(find.text('Approvals and signatures'), findsOneWidget);
  });

  testWidgets('aurora glass: Arabic mirrors, chips and arrow localize', (
    tester,
  ) async {
    final profile = _Profile(me());
    await tester.pumpWidget(
      _app(profile, const OnboardingGate(child: Text('desk')), locale: 'ar'),
    );
    await _pumpTour(tester);
    expect(find.text('أهلاً بك في Flow'), findsOneWidget);
    expect(find.text('المستندات'), findsOneWidget);
    expect(find.text('الاعتمادات'), findsOneWidget);
    expect(find.text('التالي'), findsOneWidget);
    expect(find.byIcon(LucideIcons.arrowLeft), findsOneWidget);
    final context = tester.element(
      find.byKey(const ValueKey('onboarding-aurora')),
    );
    expect(Directionality.of(context), TextDirection.rtl);
    // Skip sits in the end corner: the left in Arabic.
    final skip = tester.getCenter(
      find.byKey(const ValueKey('onboarding-skip')),
    );
    final dots = tester.getCenter(
      find.byKey(const ValueKey('onboarding-dots')),
    );
    expect(skip.dx, lessThan(dots.dx));
  });

  testWidgets('aurora glass: theme and accent repaint the whole tour', (
    tester,
  ) async {
    addTearDown(() => Palette.apply(paletteFor('light', 'steel')));
    Palette.apply(paletteFor('dark', 'cobalt'));
    final profile = _Profile(me());
    await tester.pumpWidget(
      _app(profile, const OnboardingGate(child: Text('desk'))),
    );
    await _pumpTour(tester);
    final button = tester.widget<FilledButton>(
      find.byKey(const ValueKey('onboarding-next')),
    );
    expect(
      button.style!.backgroundColor!.resolve({}),
      FlowAccent.cobaltDark.accent,
    );
    expect(Palette.isDark, isTrue);
    expect(tester.takeException(), isNull);
  });

  testWidgets('aurora glass: any screen, no overflow', (tester) async {
    addTearDown(() {
      tester.view.resetPhysicalSize();
      tester.view.resetDevicePixelRatio();
    });
    for (final size in const [
      Size(320, 568), // small phone
      Size(390, 844), // phone
      Size(800, 1280), // tablet
      Size(844, 390), // landscape phone: card scrolls, Next stays put
    ]) {
      tester.view.physicalSize = size;
      tester.view.devicePixelRatio = 1;
      await tester.pumpWidget(
        _app(_Profile(me()), const OnboardingGate(child: Text('desk'))),
      );
      await _pumpTour(tester);
      expect(tester.takeException(), isNull, reason: '$size');
      expect(find.byKey(const ValueKey('onboarding-next')), findsOneWidget);
      expect(find.text('Welcome to Flow'), findsOneWidget);
      await tester.pumpWidget(const SizedBox());
      await tester.pump();
    }
  });

  testWidgets('guide: role tutorial and A-Z entries with open buttons', (
    tester,
  ) async {
    final profile = _Profile(
      me(
        onboardingCompletedAt: '2026-12-23',
        roles: ['system_admin'],
        effective: {'manageSites': true, 'manageUserRoles': true},
      ),
    )..pending = ['system_admin'];
    tester.view.physicalSize = const Size(800, 2400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pumpWidget(_app(profile, const GuideScreen()));
    await _pumpTour(tester);
    expect(find.text('Guide'), findsWidgets);
    expect(find.text('New for you'), findsOneWidget);
    expect(find.text('Your role tutorial'), findsOneWidget);
    expect(find.text('Locations'), findsWidgets);
    expect(find.text('Open'), findsWidgets);
  });
}
