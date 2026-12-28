import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/guide_entries.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';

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

void main() {
  test('parity entries: everyone vs capability-gated, targets resolve', () {
    const t = Strings('en');
    final standard = guideEntriesFor(
      MeAccount.fromPayload(me()),
      t,
    ).map((e) => e.id).toSet();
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
      MeAccount.fromPayload(
        me(
          effective: PayloadDto({
            'manageDocuments': true,
            'integrations.ownAccount': true,
            'viewAudit': true,
          }),
        ),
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
      // A target resolves as a configure screen or as an addressable
      // route the opener navigates to, matching the web Guide routes
      // (e.g. liveGraph/dependentPapers -> /documents -> deskMine).
      const routeTargets = {
        'home',
        'archive',
        'tracking',
        'newDocument',
        'deskMine',
        'deskApprovals',
        'deskAll',
        'deskNotifications',
        'deskMessages',
      };
      expect(entry.target, isNotNull, reason: id);
      if (!routeTargets.contains(entry.target)) {
        expect(
          guideTargetScreen(entry.target, MeAccount.fromPayload(me())),
          isNotNull,
          reason: '$id -> ${entry.target}',
        );
      }
    }
    expect(guideEntryById('startHere')!.target, 'guide');
    expect(guideEntryById('dependentPapers')!.target, 'deskMine');
    expect(guideEntryById('liveGraph')!.target, 'deskMine');
  });
}
