import 'dart:async';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

Widget _host(Widget child) => MaterialApp(
  home: Scaffold(body: Center(child: child)),
);

void main() {
  testWidgets('the logo is the still mark at the asked size', (tester) async {
    await tester.pumpWidget(_host(const FlowLogo(size: 56)));
    await tester.pump();
    expect(find.byType(FlowLogo), findsOneWidget);
    expect(tester.getSize(find.byType(FlowLogo)), const Size(56, 56));
    // A still mark schedules no frames: nothing keeps the tree awake.
    expect(tester.binding.hasScheduledFrame, isFalse);
  });

  testWidgets('loading animates on the shared loop and stops when removed', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(const FlowLoading(size: 96, semanticsLabel: 'Loading')),
    );
    expect(find.bySemanticsLabel('Loading'), findsOneWidget);
    expect(tester.getSize(find.byType(FlowLoading)), const Size(96, 96));

    // The loop runs: frames keep being scheduled across a full cycle.
    await tester.pump(FlowLoading.loopDuration ~/ 2);
    expect(tester.binding.hasScheduledFrame, isTrue);
    await tester.pump(FlowLoading.loopDuration ~/ 2);
    expect(tester.binding.hasScheduledFrame, isTrue);
    expect(tester.takeException(), isNull);

    // Removing it disposes the controller: no ticker leaks, no frames left.
    await tester.pumpWidget(_host(const SizedBox()));
    await tester.pump();
    expect(tester.binding.hasScheduledFrame, isFalse);
    expect(tester.takeException(), isNull);
  });

  testWidgets('loading fits a busy button on an inverse surface', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        FlowLoading(
          size: 20,
          ink: Palette.inverseText,
          accent: Palette.inverseText,
        ),
      ),
    );
    expect(tester.getSize(find.byType(FlowLoading)), const Size(20, 20));
    await tester.pump(const Duration(milliseconds: 400));
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(_host(const SizedBox()));
  });

  testWidgets('the mark caps to a small screen instead of cropping', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(200, 200);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      _host(const FlowLoading(size: 96, semanticsLabel: 'Loading')),
    );
    // 40% of the 200px shortest side.
    expect(tester.getSize(find.byType(FlowLoading)), const Size(80, 80));
    await tester.pumpWidget(_host(const SizedBox()));
  });

  testWidgets('the mark caps to its container, not just the screen', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        const SizedBox(width: 40, height: 40, child: FlowLoading(size: 96)),
      ),
    );
    expect(tester.getSize(find.byType(FlowLoading)), const Size(40, 40));
    expect(tester.takeException(), isNull);
    await tester.pumpWidget(_host(const SizedBox()));
  });

  testWidgets('the screen mark scales with the screen', (tester) async {
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    Future<double> at(Size size) async {
      tester.view.physicalSize = size;
      late double value;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (c) {
              value = flowScreenMarkSize(c);
              return const SizedBox();
            },
          ),
        ),
      );
      return value;
    }

    expect(await at(const Size(360, 740)), closeTo(97.2, 0.01));
    expect(await at(const Size(1024, 1366)), 144);
    expect(await at(const Size(280, 653)), closeTo(75.6, 0.01));
  });

  testWidgets('a badge grows with large text instead of clipping', (
    tester,
  ) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: MediaQuery(
            data: const MediaQueryData(textScaler: TextScaler.linear(2)),
            child: Center(child: FlowBadge('Approved')),
          ),
        ),
      ),
    );
    expect(tester.getSize(find.byType(FlowBadge)).height, greaterThan(20));
    expect(tester.takeException(), isNull);
  });

  testWidgets('pull to refresh shows the mark and runs the refresh', (
    tester,
  ) async {
    var refreshes = 0;
    final gate = Completer<void>();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: FlowRefreshIndicator(
            onRefresh: () async {
              refreshes++;
              await gate.future;
            },
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [SizedBox(height: 200, child: Text('row'))],
            ),
          ),
        ),
      ),
    );
    expect(find.byType(FlowLoading), findsNothing);

    await tester.drag(find.byType(ListView), const Offset(0, 160));
    await tester.pump();
    expect(find.byType(FlowLoading), findsOneWidget);

    gate.complete();
    await tester.pumpAndSettle();
    expect(refreshes, 1);
    expect(find.byType(FlowLoading), findsNothing);
  });

  testWidgets('a short pull does not refresh', (tester) async {
    var refreshes = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: FlowRefreshIndicator(
            onRefresh: () async => refreshes++,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [SizedBox(height: 200, child: Text('row'))],
            ),
          ),
        ),
      ),
    );
    await tester.drag(find.byType(ListView), const Offset(0, 24));
    await tester.pumpAndSettle();
    expect(refreshes, 0);
    expect(find.byType(FlowLoading), findsNothing);
  });
}
