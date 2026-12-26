import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/brand_widgets.dart';
import 'package:flow_mobile/core/theme/surfaces.dart';
import 'package:flow_mobile/core/widgets/flow_state_views.dart';

void main() {
  testWidgets('FlowLoadingView renders brand loading, optionally in a card', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(home: Scaffold(body: FlowLoadingView())),
    );
    expect(find.byType(FlowLoading), findsOneWidget);
    expect(find.byType(FlowCard), findsNothing);
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: FlowLoadingView(size: 48, inCard: true)),
      ),
    );
    expect(find.byType(FlowCard), findsOneWidget);
    expect(find.byType(FlowLoading), findsOneWidget);
  });

  testWidgets('FlowEmptyView and FlowErrorView show their message', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: FlowEmptyView(message: 'none')),
      ),
    );
    expect(find.text('none'), findsOneWidget);
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(body: FlowErrorView(message: 'bad')),
      ),
    );
    expect(find.text('bad'), findsOneWidget);
  });
}
