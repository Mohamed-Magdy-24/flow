import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/pending_changes/domain/entities/pending_change.dart';
import 'package:flow_mobile/features/pending_changes/domain/repositories/pending_change_repository.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/admin_hub_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/admin_hub_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/admin_hub_screen_widgets/admin_hub_body.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';

ShellAccountDto account(Map<String, Object?> effective) =>
    ShellAccountDto.fromMe(
      MeAccount.fromPayload(
        PayloadDto({'id': 'u1', 'fullName': 'Magdy', 'effective': effective}),
      ),
    );

const everyGrant = {
  'manageUserRoles': true,
  'manageSites': true,
  'manageDocuments': true,
  'admin.automations': true,
  'manageAccess': true,
  'rulesView': true,
  'etaSettings': true,
  'admin.integrations': true,
  'configTransfer': true,
  'manageDelegations': true,
  'viewAudit': true,
  'security.ownAudit': true,
};

class FakeProfile implements ProfileRepository {
  FakeProfile(this.effective);
  final Map<String, Object?> effective;

  @override
  Future<MeAccount> me() async => MeAccount.fromPayload(
    PayloadDto({'id': 'u1', 'fullName': 'Magdy', 'effective': effective}),
  );

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class FakePending implements PendingChangeRepository {
  FakePending({this.pending = 0, this.fails = false});
  final int pending;
  final bool fails;

  @override
  Future<PendingChangeQueue> queue({bool mine = false}) async {
    if (fails) throw StateError('refused');
    return PendingChangeQueue(items: const [], pending: pending);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  group('admin hub (#34)', () {
    test('a full administrator sees the web rows in web order', () {
      final hub = AdminHubViewDto.forAccount(
        account(everyGrant),
        pendingChanges: 4,
      );
      expect(hub.links.map((l) => l.destination), AdminHubDestination.values);
      final pending = hub.links.singleWhere(
        (l) => l.destination == AdminHubDestination.pendingChanges,
      );
      expect(pending.badge, 4);
      expect(pending.hasBadge, isTrue);
      // Every row's words resolve in both languages, never a raw key.
      for (final link in hub.links) {
        for (final strings in [const Strings('en'), const Strings('ar')]) {
          expect(strings(link.titleKey), isNot(link.titleKey));
          expect(strings(link.descriptionKey), isNot(link.descriptionKey));
        }
      }
    });

    test('gates follow the web hub and drawer, Guide open to all', () {
      final plain = AdminHubViewDto.forAccount(
        account({'documents.create': false}),
        pendingChanges: 9,
      );
      expect(plain.links.map((l) => l.destination), [
        AdminHubDestination.guide,
      ]);
      final cyclesOnly = AdminHubViewDto.forAccount(
        account({'manageDocuments': true, 'documents.create': false}),
        pendingChanges: 0,
      );
      expect(cyclesOnly.links.map((l) => l.destination), [
        AdminHubDestination.guide,
        AdminHubDestination.docTypes,
        AdminHubDestination.cycles,
      ]);
      // The web users gate includes resetting two-factor sign-in.
      final resetOnly = account({
        'security.resetTwoFactor': true,
        'documents.create': false,
      });
      expect(resetOnly.capabilities.canOpenUsers, isTrue);
      expect(resetOnly.capabilities.canOpenAdminHub, isTrue);
      expect(
        AdminHubViewDto.forAccount(
          resetOnly,
          pendingChanges: 0,
        ).links.map((l) => l.destination),
        [AdminHubDestination.guide, AdminHubDestination.users],
      );
    });

    test('cubit carries the pending badge, a refusal only loses it', () async {
      final cubit = AdminHubCubit(
        FakeProfile(everyGrant),
        FakePending(pending: 2),
      );
      final state = await cubit.stream.firstWhere(
        (s) => s is ResourceLoaded<AdminHubViewDto>,
      );
      final hub = (state as ResourceLoaded<AdminHubViewDto>).data;
      expect(
        hub.links
            .singleWhere(
              (l) => l.destination == AdminHubDestination.pendingChanges,
            )
            .badge,
        2,
      );
      await cubit.close();

      final refused = AdminHubCubit(
        FakeProfile(everyGrant),
        FakePending(fails: true),
      );
      final refusedState = await refused.stream.firstWhere(
        (s) => s is ResourceLoaded<AdminHubViewDto>,
      );
      expect(
        (refusedState as ResourceLoaded<AdminHubViewDto>).data.links,
        hasLength(AdminHubDestination.values.length),
      );
      await refused.close();
    });

    testWidgets('hub renders rows, badge and Arabic, tap hands on', (
      tester,
    ) async {
      tester.view.physicalSize = const Size(800, 2400);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.reset);
      final cubit = AdminHubCubit(
        FakeProfile(everyGrant),
        FakePending(pending: 3),
      );
      AdminHubDestination? opened;
      Widget body(Strings strings) => MaterialApp(
        home: BlocProvider.value(
          value: cubit,
          child: Scaffold(
            body: AdminHubBody(
              strings: strings,
              onOpen: (destination, _) => opened = destination,
            ),
          ),
        ),
      );
      await tester.pumpWidget(body(const Strings('en')));
      await tester.pumpAndSettle();
      expect(find.text('Administration'), findsOneWidget);
      expect(find.text('Approval cycles'), findsOneWidget);
      expect(
        find.text(
          'The approval route for each paper: who decides at each '
          'stage, and the branches.',
        ),
        findsOneWidget,
      );
      expect(find.text('3'), findsOneWidget);
      await tester.tap(find.text('Approval cycles'));
      expect(opened, AdminHubDestination.cycles);

      await tester.pumpWidget(body(const Strings('ar')));
      await tester.pumpAndSettle();
      expect(find.text('الإدارة'), findsOneWidget);
      expect(find.text('دورات الاعتماد'), findsOneWidget);
      await cubit.close();
    });
  });
}
