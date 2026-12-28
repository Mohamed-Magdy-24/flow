import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/portal/domain/entities/portal_rows.dart';
import 'package:flow_mobile/features/tracking/domain/entities/tracking_rows.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/portal/presentation/dtos/portal_view_dto.dart';
import 'package:flow_mobile/features/tracking/presentation/cubit/tracking_cubit.dart';
import 'package:flow_mobile/features/tracking/presentation/dtos/tracking_view_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _t = Strings('en');
final _now = DateTime.utc(2026, 12, 27, 12);

void main() {
  group('tracking DTOs', () {
    test('wait labels split days and hours', () {
      expect(trackingWaitLabel(_t, 5), contains('5'));
      expect(trackingWaitLabel(_t, 24), contains('1'));
      expect(trackingWaitLabel(_t, 50), contains('2'));
      expect(trackingWaitLabel(_t, 50), contains('2'));
    });

    test('view resolves picker, choices, stuck and holder rows', () {
      final dto = TrackingViewDto.fromState(
        TrackingState(
          hours: 48,
          siteId: 's1',
          stuck: ResourceLoaded([
            StuckPaperRow.fromPayload(
              const PayloadDto({
                'id': 'doc-1',
                'number': 'CDV-7',
                'hours': 50,
                'summary': 'Waiting',
                'typeCode': 'CDV',
                'siteCode': 'BNF',
                'step': 2,
              }),
            ),
          ]),
          workload: ResourceLoaded([
            HolderWorkloadRow.fromPayload(
              const PayloadDto({
                'name': 'Mona',
                'count': '4',
                'oldestNumber': 'CDV-1',
                'oldestHours': 30,
                'oldestDocumentId': 'doc-2',
              }),
            ),
            HolderWorkloadRow.fromPayload(const PayloadDto({'name': 'Omar'})),
          ]),
        ),
        sites: const [
          SiteDto(id: 's1', name: 'First', code: 'BNF'),
          SiteDto(id: 's2', name: 'Second', code: 'RNF'),
        ],
        strings: _t,
        now: _now,
      );
      expect(dto.showSitePicker, isTrue);
      expect(dto.sites.map((site) => site.label), ['BNF', 'RNF']);
      expect(
        dto.hourChoices.singleWhere((choice) => choice.selected).hours,
        48,
      );
      expect(dto.stuck.rows.single.id, 'doc-1');
      expect(dto.stuck.rows.single.number, 'CDV-7');
      expect(dto.workload.rows.first.countLabel, '4');
      expect(dto.workload.rows.first.oldestDocumentId, 'doc-2');
      expect(dto.workload.rows.last.countLabel, '—');
      expect(dto.workload.rows.last.oldestLine, isNull);
    });
  });

  group('portal DTOs', () {
    test('enums carry wire values, label keys and reason rules', () {
      expect(PortalEnvironment.production.value, 'production');
      expect(PortalEnvironment.preproduction.labelKey, 'portal.preproduction');
      expect(PortalAction.accept.needsReason, isFalse);
      expect(PortalAction.reject.needsReason, isTrue);
      expect(PortalAction.cancel.needsReason, isTrue);
      expect(portalDateIso(DateTime(2026, 1, 5)), '2026-01-05');
    });

    test('connections and papers resolve display lines', () {
      final view = PortalViewDto.fromState(
        ResourceLoaded([
          PortalConnectionRow.fromPayload(
            const PayloadDto({
              'id': 'c1',
              'companyName': 'Acme',
              'taxRegistrationNo': '123',
            }),
          ),
        ]),
        strings: _t,
        now: _now,
      );
      expect(view.phase, PortalPhase.ready);
      expect(view.firstConnectionId, 'c1');
      expect(view.connections.single.label, 'Acme · 123');

      final papers = PortalPaperDto.listFrom([
        PortalPaperRow.fromPayload(
          const PayloadDto({
            'uuid': 'u1',
            'internalId': 'INV-1',
            'type': 'invoice',
            'issueDate': '2026-12-01',
            'receiverName': 'Buyer',
            'status': 'valid',
            'totalAmount': '10',
            'currency': 'EGP',
          }),
        ),
      ], strings: _t);
      expect(papers.single.uuid, 'u1');
      expect(papers.single.title, 'INV-1');
      expect(papers.single.metaLine, contains('Buyer'));
      expect(papers.single.amountLine, contains('10 EGP'));
    });
  });
}
