import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/delegates.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/data/guide_progress_store.dart';
import 'package:flow_mobile/features/settings/domain/guide_entries.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';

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
  Future<PayloadDto> me() async {
    if (meError != null) throw meError!;
    return account;
  }

  @override
  Future<void> completeOnboarding() async {
    if (completeError != null) throw completeError!;
    completions++;
    account = PayloadDto({...account, 'onboardingCompletedAt': '2026-12-23T00:00:00Z'});
  }

  @override
  Future<PayloadDto> guideState() async => PayloadDto({
    'pendingGuideRoles': pending,
    'guideSeenRoles': const [],
  });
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
        effective: PayloadDto({
          'manageDocuments': true,
          'integrations.ownAccount': true,
          'viewAudit': true,
        }),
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
  });
}
