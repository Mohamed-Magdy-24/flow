import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/onboarding_guide_strings.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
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
}) =>
    {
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
  Future<JsonMap> guideState() async =>
      {'pendingGuideRoles': pending, 'guideSeenRoles': const []};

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

Widget _app(ProfileRepository profile, Widget home) => MultiBlocProvider(
      providers: [
        BlocProvider(create: (_) => LocaleCubit('en')),
        BlocProvider(create: (_) => NoticeCubit()),
      ],
      child: RepositoryProvider<ProfileRepository>.value(
        value: profile,
        child: MaterialApp(home: home),
      ),
    );

void main() {
  group('onboarding steps', () {
    test('welcome + setup for everyone, admin setup only with capability', () {
      final standard = onboardingStepsFor(me()).map((s) => s.id).toList();
      expect(standard,
          ['welcome', 'documents', 'approvals', 'account', 'notifications', 'guide']);
      final admin = onboardingStepsFor(me(effective: {
        'manageSites': true,
        'manageUserRoles': true,
        'manageDocuments': true,
        'admin.integrations': true,
      })).map((s) => s.id).toList();
      expect(
          admin,
          containsAllInOrder(
              ['locations', 'people', 'types', 'integrations', 'guide']));
    });

    test('done only when the stamp is present', () {
      expect(onboardingDone(me()), isFalse);
      expect(onboardingDone(me(onboardingCompletedAt: '')), isFalse);
      expect(onboardingDone(me(onboardingCompletedAt: '2026-12-23')), isTrue);
    });
  });

  group('OnboardingCubit', () {
    test('first sign-in tours, next/next, finish stamps and baselines', () async {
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
    });

    test('stamped account goes straight through; pending guide notices', () async {
      final profile = _Profile(me(onboardingCompletedAt: '2026-12-23'))
        ..pending = ['finance_manager'];
      final notice = NoticeCubit();
      final cubit = OnboardingCubit(profile, notice, store: _Store());
      await pumpEventQueue();
      expect(cubit.state.phase, OnboardingPhase.done);
      expect(notice.state!.messageKey, 'guide.newGrantNotice');
      await cubit.close();
      await notice.close();
    });

    test('load failure is state with retry; finish failure is a notice', () async {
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
    });
  });

  group('guide by role', () {
    test('entries filter by capability and sort A-Z in the language', () {
      const t = Strings('en');
      final standard = guideEntriesFor(me(), t).map((e) => e.id).toList();
      expect(standard, containsAll(['account', 'documents', 'notifications']));
      expect(standard, isNot(contains('locations')));
      expect(standard, isNot(contains('users')));
      final titles = guideEntriesFor(me(), t).map((e) => t(e.titleKey)).toList();
      expect(titles, [...titles]..sort());
      final admin = guideEntriesFor(
          me(effective: {'manageSites': true, 'manageUserRoles': true}), t);
      expect(admin.map((e) => e.id), containsAll(['locations', 'users']));
      const ar = Strings('ar');
      final arTitles = guideEntriesFor(me(), ar).map((e) => ar(e.titleKey)).toList();
      expect(arTitles, [...arTitles]..sort());
    });

    test('tutorial path follows the logged-in role', () {
      const t = Strings('en');
      final finance = tutorialFor(
        me(roles: ['finance_manager'], effective: {
          'documents.approve': true,
          'manageAccess': true,
          'budgets': true,
          'manageDelegations': true,
          'viewAudit': true,
        }),
        t,
      );
      expect(finance['finance_manager']!.map((s) => s.entry.id),
          ['account', 'approvals', 'accessRequests', 'budgets', 'delegations', 'audit']);
      // A step the account cannot reach is not on its path.
      final locked = tutorialFor(me(roles: ['finance_manager']), t);
      expect(locked['finance_manager']!.map((s) => s.entry.id), ['account']);
    });

    test('new grants diff against the baseline, never on first sight', () {
      expect(newGrantsOf(me(), const GuideProgress()), isEmpty);
      const seen = GuideProgress(seenGrants: {'role:standard_user'});
      final fresh = newGrantsOf(
          me(roles: ['standard_user', 'cfo'], effective: {'budgets': true}),
          seen);
      expect(fresh, {'role:cfo', 'cap:budgets'});
    });
  });

  group('GuideCubit', () {
    test('pending role is named; completing its path acks it', () async {
      final profile = _Profile(me(
        onboardingCompletedAt: '2026-12-23',
        roles: ['standard_user'],
      ))
        ..pending = ['standard_user'];
      final cubit = GuideCubit(profile, NoticeCubit(), store: _Store());
      await pumpEventQueue();
      expect(cubit.state.newGrants, contains('role:standard_user'));
      for (final stepId in tutorialStepIdsFor(profile.account, 'standard_user')) {
        await cubit.toggleStep(stepId, true);
      }
      expect(profile.acks, [
        ['standard_user']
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
      expect(renameToLocations('المصانع والمصنع', isAr: true), 'المواقع والموقع');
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

  testWidgets('gate: welcome next/next reaches setup, skip stamps', (tester) async {
    final profile = _Profile(me());
    await tester.pumpWidget(_app(
        profile, const OnboardingGate(child: Text('desk'))));
    await tester.pumpAndSettle();
    expect(find.text('Welcome to Flow'), findsOneWidget);
    await tester.tap(find.text('Next'));
    await tester.pumpAndSettle();
    expect(find.text('Your documents'), findsOneWidget);
    await tester.tap(find.text('Skip for now'));
    await tester.pumpAndSettle();
    expect(profile.completions, 1);
    expect(find.text('desk'), findsOneWidget);
  });

  testWidgets('guide: role tutorial and A-Z entries with open buttons',
      (tester) async {
    final profile = _Profile(me(
      onboardingCompletedAt: '2026-12-23',
      roles: ['system_admin'],
      effective: {'manageSites': true, 'manageUserRoles': true},
    ))
      ..pending = ['system_admin'];
    await tester.pumpWidget(_app(profile, const GuideScreen()));
    await tester.pumpAndSettle();
    expect(find.text('Guide'), findsWidgets);
    expect(find.text('New for you'), findsOneWidget);
    expect(find.text('Your role tutorial'), findsOneWidget);
    expect(find.text('Locations'), findsWidgets);
    expect(find.text('Open'), findsWidgets);
  });
}
