import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

import 'support/fake_server.dart';
import 'support/harness.dart';

void main() {
  testWidgets('edit-and-approve sends the full grant payload', (tester) async {
    tester.view.devicePixelRatio = 1.0;
    tester.view.physicalSize = const Size(800, 2400);
    addTearDown(tester.view.reset);
    final (api, calls) = await fakeServerClient(privileged: true);
    await tester.pumpWidget(
      flowTestApp(api, const Strings('en'), const AccessRequestsScreen()),
    );
    await tester.pumpAndSettle();
    final editBtn = find.text('Edit and approve');
    await tester.scrollUntilVisible(
      editBtn,
      200,
      scrollable: find.byType(Scrollable).first,
    );
    await tester.pump();
    await tester.tap(editBtn);
    await tester.pumpAndSettle();
    await tester.tap(find.text('Approve as asked').last);
    await tester.pumpAndSettle();
    expect(
      calls.any((c) => c == 'POST /api/v1/access-requests/r1/approve'),
      isTrue,
    );
    final body = calls.lastWhere((c) => c.startsWith('BODY'));
    expect(body, contains('"roleCodes":["standard_user","dept_manager"]'));
    expect(body, contains('"typeCodes":["CDV"]'));
    expect(body, contains('"siteIds":["s1","s2"]'));
    expect(body, contains('"capabilityKeys":[]'));
  });
}
