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
}
