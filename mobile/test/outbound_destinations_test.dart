import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/outbound_destinations_panel.dart';

OutboundDestinationDto _row(DestinationStatus status) => OutboundDestinationDto(
  id: 'd1',
  label: 'http://nav:7048/DynamicsNAV/OData',
  allowPrivate: true,
  purpose: DestinationPurpose.odataSource,
  note: null,
  requestedByName: 'Magdy',
  status: status,
);

class _Admin implements AdminRepository {
  _Admin({required this.admin});

  final bool admin;
  bool? approvedAllowPrivate;
  String? revokedId;

  @override
  Future<List<OutboundDestinationDto>> outboundDestinations() async {
    if (!admin) throw Exception('forbidden');
    return [_row(DestinationStatus.pending)];
  }

  @override
  Future<OutboundDestinationDto> requestOutboundDestination({
    required String url,
    required DestinationPurpose purpose,
    String? note,
  }) async => _row(DestinationStatus.pending);

  @override
  Future<OutboundDestinationDto> approveOutboundDestination(
    String id, {
    required bool allowPrivate,
  }) async {
    approvedAllowPrivate = allowPrivate;
    return _row(DestinationStatus.approved);
  }

  @override
  Future<OutboundDestinationDto> revokeOutboundDestination(String id) async {
    revokedId = id;
    return _row(DestinationStatus.revoked);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

Widget _app(_Admin repo) => RepositoryProvider<AdminRepository>.value(
  value: repo,
  child: MultiBlocProvider(
    providers: [
      BlocProvider(create: (_) => LocaleCubit('en')),
      BlocProvider(create: (_) => NoticeCubit()),
    ],
    child: MaterialApp(
      theme: flowTheme(),
      home: const Scaffold(
        body: SingleChildScrollView(child: OutboundDestinationsPanel()),
      ),
    ),
  ),
);

Future<void> _settle(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 50));
  await tester.pump(const Duration(milliseconds: 50));
}

void main() {
  group('OutboundDestinationDto', () {
    test('reads a registry row and refuses an unknown status', () {
      final row = OutboundDestinationDto.fromPayload(
        const SettingsPayload(
          PayloadDto({
            'id': 'd1',
            'label': 'https://example.com/api',
            'allowPrivate': false,
            'purpose': 'integration_endpoint',
            'status': 'approved',
          }),
        ),
      );
      expect(row?.status, DestinationStatus.approved);
      expect(row?.status.canCall, isTrue);
      expect(
        OutboundDestinationDto.fromPayload(
          const SettingsPayload(
            PayloadDto({'id': 'd1', 'label': 'x', 'status': 'maybe'}),
          ),
        ),
        isNull,
      );
    });

    test('only approved may be called, with a reason otherwise', () {
      expect(DestinationStatus.pending.canCall, isFalse);
      expect(DestinationStatus.revoked.canCall, isFalse);
      expect(
        DestinationStatus.pending.blockedReasonKey,
        'destinations.pendingReason',
      );
      expect(DestinationStatus.approved.blockedReasonKey, isNull);
    });
  });

  testWidgets('admin approves a private address only after acknowledging', (
    tester,
  ) async {
    final repo = _Admin(admin: true);
    await tester.pumpWidget(_app(repo));
    await _settle(tester);
    expect(find.text('Approval queue'), findsOneWidget);
    final approve = find.widgetWithText(FilledButton, 'Approve');
    expect(tester.widget<FilledButton>(approve).onPressed, isNull);
    final ack = find.byType(Checkbox).last;
    await tester.ensureVisible(ack);
    await _settle(tester);
    await tester.tap(ack);
    await tester.pump();
    expect(tester.widget<FilledButton>(approve).onPressed, isNotNull);
    await tester.ensureVisible(approve);
    await _settle(tester);
    await tester.tap(approve);
    await _settle(tester);
    expect(repo.approvedAllowPrivate, isTrue);
  });

  testWidgets('non-admin sees no queue and a request waits as pending', (
    tester,
  ) async {
    final repo = _Admin(admin: false);
    await tester.pumpWidget(_app(repo));
    await _settle(tester);
    expect(find.text('Approval queue'), findsNothing);
    await tester.enterText(
      find.byType(TextField).first,
      'http://nav:7048/DynamicsNAV/OData',
    );
    await tester.tap(find.widgetWithText(FilledButton, 'Ask for approval'));
    await _settle(tester);
    expect(find.text('Waiting for approval'), findsOneWidget);
  });
}
