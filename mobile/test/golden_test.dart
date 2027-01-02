import 'package:flow_mobile/core/domain/effective_capabilities_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

import 'package:flow_mobile/features/shell/presentation/views/shell_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/archive/presentation/views/archive_screens.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/access_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/doc_types_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

/// UI parity: these images were rendered by the code as it was before the architecture refactor. The refactored screens must reproduce them pixel for pixel.
void main() {
  Future<void> shot(
    WidgetTester tester,
    String name,
    Widget Function(ApiClient, Strings) build,
    String lang, {
    bool privileged = true,
  }) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(800, 1600);
    addTearDown(tester.view.reset);
    final (api, _) = await fakeServerClient(privileged: privileged);
    final s = Strings(lang);
    await tester.pumpWidget(
      flowTestApp(api, s, build(api, s), themed: true, debugBanner: false),
    );
    await tester.pumpAndSettle();
    await expectLater(
      find.byType(MaterialApp),
      matchesGoldenFile('goldens/${name}_$lang.png'),
    );
  }

  for (final lang in ['en', 'ar']) {
    testWidgets(
      'golden login $lang',
      (t) => shot(t, 'login', (a, s) => const LoginScreen(), lang),
    );
    testWidgets(
      'golden documents $lang',
      (t) => shot(
        t,
        'documents',
        (a, s) => DocumentsScreen(now: () => DateTime(2026, 1, 1, 9)),
        lang,
      ),
    );
    testWidgets(
      'golden document $lang',
      (t) => shot(t, 'document', (a, s) => DocumentScreen(id: 'd1'), lang),
    );
    testWidgets(
      'golden account $lang',
      (t) => shot(t, 'account', (a, s) => AccountScreen(), lang),
    );
    testWidgets(
      'golden archive $lang',
      (t) => shot(
        t,
        'archive',
        (a, s) => ArchiveScreen(
          crossSearch: false,
          onOpenDoc: (_) {},
          sites: [ArchiveSiteDto(id: 's1', label: 'F1')],
          canUpload: true,
        ),
        lang,
      ),
    );
    testWidgets(
      'golden archive item $lang',
      (t) => shot(
        t,
        'archive_item',
        (a, s) =>
            ArchiveItemScreen(id: 'a1', onOpenDoc: (_) {}, canUpload: true),
        lang,
      ),
    );
    testWidgets(
      'golden access $lang',
      // The account list alone: the rules section under it is new, and this image is the parity
      // baseline the refactor had to reproduce, so it keeps showing the list it always showed.
      (t) => shot(t, 'access', (a, s) => AccessScreen(canRules: false), lang),
    );
    testWidgets(
      'golden users $lang',
      (t) => shot(
        t,
        'users',
        (a, s) => UsersScreen(
          eff: const EffectiveCapabilitiesDto({'manageUserRoles': true}),
          roleCatalog: const ['standard_user', 'dept_manager'],
        ),
        lang,
      ),
    );
    testWidgets(
      'golden factories $lang',
      (t) => shot(t, 'factories', (a, s) => FactoriesScreen(), lang),
    );
    testWidgets(
      'golden doctypes $lang',
      (t) => shot(t, 'doctypes', (a, s) => DocTypesScreen(), lang),
    );
    testWidgets(
      'golden access requests $lang',
      (t) => shot(t, 'access_requests', (a, s) => AccessRequestsScreen(), lang),
    );
  }
}
