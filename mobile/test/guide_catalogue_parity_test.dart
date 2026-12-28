import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/guide_entries.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';

import 'reports_guide_fakes.dart';

void main() {
  test('guide catalogue reaches the web count of 51 topics', () {
    expect(guideCatalogue.length, 51);
    final ids = guideCatalogue.map((e) => e.id).toSet();
    expect(ids, containsAll(portedGuideTopics));
    expect(ids.length, 51, reason: 'no duplicate topics');
    for (final id in portedGuideTopics) {
      final entry = guideEntryById(id)!;
      for (final code in ['en', 'ar']) {
        final t = Strings(code);
        expect(
          t(entry.titleKey),
          isNot(entry.titleKey),
          reason: '$id $code title',
        );
        expect(
          t(entry.bodyKey),
          isNot(entry.bodyKey),
          reason: '$id $code body',
        );
      }
    }
  });

  test('ported topics gate on the web capabilities', () {
    const t = Strings('en');
    final standard = guideEntriesFor(
      reportsTestMe(),
      t,
    ).map((e) => e.id).toSet();
    expect(
      standard,
      containsAll([
        'guide',
        'home',
        'newDocument',
        'notificationPrefs',
        'paperTools',
        'whatsapp',
      ]),
    );
    for (final gated in [
      'allDocuments',
      'configTransfer',
      'csvImport',
      'cycles',
      'dashboards',
      'departments',
      'eInvoicing',
      'monitoring',
      'myActivity',
      'paperPermissions',
      'roles',
      'rules',
    ]) {
      expect(standard, isNot(contains(gated)), reason: gated);
    }
    final granted = guideEntriesFor(
      reportsTestMe({
        'documents.approve': true,
        'configTransfer': true,
        'documents.create': true,
        'manageDocuments': true,
        'dashboards': true,
        'manageSites': true,
        'etaSettings': true,
        'monitoring': true,
        'security.ownAudit': true,
        'manageAccess': true,
        'manageUserRoles': true,
        'rulesView': true,
      }),
      t,
    ).map((e) => e.id).toSet();
    expect(granted, containsAll(portedGuideTopics));
    // Web parity fixes: automation via manageDocuments, users via reset-2FA.
    expect(
      guideEntriesFor(
        reportsTestMe({'manageDocuments': true}),
        t,
      ).map((e) => e.id),
      contains('automation'),
    );
    expect(
      guideEntriesFor(
        reportsTestMe({'security.resetTwoFactor': true}),
        t,
      ).map((e) => e.id),
      contains('users'),
    );
  });

  test('a usable connection alone opens integrations topics (#34)', () {
    const t = Strings('en');
    // No integrations capability, but one usable connection: the web
    // Guide shows integrations + navisionLink on `integrations.usable`.
    final usable = guideEntriesFor(
      reportsTestMeWithUsableIntegrations(1),
      t,
    ).map((e) => e.id).toSet();
    expect(usable, containsAll(['integrations', 'navisionLink']));
    // None usable (and absent/negative readings parse as none): hidden.
    for (final count in [0, -2]) {
      final none = guideEntriesFor(
        reportsTestMeWithUsableIntegrations(count),
        t,
      ).map((e) => e.id).toSet();
      expect(none, isNot(contains('integrations')), reason: '$count');
      expect(none, isNot(contains('navisionLink')), reason: '$count');
    }
    expect(reportsTestMe().integrationsUsable, 0);
    expect(reportsTestMeWithUsableIntegrations(3).integrationsUsable, 3);
  });

  test('every ported target resolves; desk topics open by desk route', () {
    for (final entry in guideCatalogue) {
      final target = entry.target;
      expect(target, isNotNull, reason: entry.id);
      if (const {
        'home',
        'archive',
        'tracking',
        'newDocument',
        'deskMine',
        'deskApprovals',
        'deskAll',
        'deskNotifications',
        'deskMessages',
      }.contains(target)) {
        continue;
      }
      expect(
        guideTargetScreen(target, reportsTestMe()),
        isNotNull,
        reason: '${entry.id} -> $target',
      );
    }
    expect(guideEntryById('allDocuments')!.target, 'deskAll');
    expect(guideEntryById('approvals')!.target, 'deskApprovals');
    expect(guideEntryById('documents')!.target, 'deskMine');
    expect(guideEntryById('paperTools')!.target, 'deskMine');
    expect(guideEntryById('messages')!.target, 'deskMessages');
    expect(guideEntryById('newDocument')!.target, 'newDocument');
    expect(guideEntryById('whatsapp')!.target, 'reports');
    expect(guideEntryById('emailPaper')!.target, 'reports');
    expect(guideEntryById('notificationPrefs')!.target, 'notifications');
    expect(guideEntryById('notifications')!.target, 'deskNotifications');
  });
}
