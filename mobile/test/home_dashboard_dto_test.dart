import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _strings = Strings('en');

HomeViewDto _dto({
  HomeSummary? summary,
  HomeAccountDto? me,
  List<SiteDto> sites = const [],
  String? activeSiteId,
  bool approver = true,
  bool loading = false,
  DateTime? now,
}) => HomeViewDto.fromSummary(
  summary: summary,
  me: me,
  sites: sites,
  activeSiteId: activeSiteId,
  approver: approver,
  loading: loading,
  strings: _strings,
  now: now ?? DateTime(2026, 12, 14, 10),
);

HomeSummary _summary({
  int? awaiting = 2,
  int? review = 3,
  int? returned = 1,
  HomeDashboardData? dashboard,
  List<RecentDocumentRow> recent = const [],
}) => HomeSummary(
  awaiting: awaiting,
  review: review,
  returned: returned,
  dashboard: dashboard,
  recent: recent,
);

void main() {
  group('dashboard', () {
    final dashboard = HomeDashboardData.fromPayload(
      const PayloadDto({
        'byMonth': [
          {'submitted': 10, 'approved': 8},
          {'submitted': 15, 'approved': 12},
        ],
        'pendingByStage': [
          {'stepNo': 1, 'roleCode': 'ZZZ', 'count': 3},
          {'stepNo': 2, 'roleCode': 'ZZZ', 'count': 1},
        ],
        'returnedRate': {'submitted': 20, 'returned': 5},
      }),
    );

    test('parses hero, stage mix and chart numbers', () {
      final dto = _dto(summary: _summary(dashboard: dashboard)).dashboard!;
      expect(dto.thisMonthSubmittedLabel, '15');
      expect(dto.thisMonthApprovedLabel, '12');
      expect(dto.deltaLabel, '+50% ${_strings('home.vsLastMonth')}');
      expect(dto.pendingNowLabel, '4');
      expect(dto.returnedRateLabel, '25%');
      expect(
        dto.cleanRateLabel,
        _strings('home.cleanRate').replaceAll('{pct}', '75'),
      );
      expect(dto.stages.map((s) => s.fraction), [1.0, closeTo(1 / 3, 1e-9)]);
      expect(dto.stages.first.label, contains(Strings.iso('ZZZ')));
      expect(dto.showChart, isTrue);
      expect(dto.chartSubmitted, [10.0, 15.0]);
      expect(dto.chartApproved, [8.0, 12.0]);
    });

    test('missing pieces hide instead of crashing or inventing values', () {
      final dto = _dto(
        summary: _summary(
          dashboard: HomeDashboardData.fromPayload(
            const PayloadDto({
              'byMonth': [
                {'approved': 3},
                {'submitted': 'many', 'approved': 1},
              ],
              'pendingByStage': [
                {'stepNo': 1, 'roleCode': 'ZZZ'},
                {'roleCode': 'ZZZ', 'count': 2},
                {'stepNo': 3, 'count': 2},
                'junk',
              ],
              'returnedRate': {'submitted': 0},
            }),
          ),
        ),
      ).dashboard!;
      expect(dto.thisMonthSubmittedLabel, isNull);
      expect(dto.thisMonthApprovedLabel, '1');
      expect(dto.deltaLabel, isNull);
      expect(dto.returnedRateLabel, isNull);
      expect(dto.cleanRateLabel, isNull);
      expect(dto.stages, isEmpty);
      expect(dto.pendingNowLabel, '0');
      expect(dto.showChart, isFalse);
    });

    test('an empty dashboard payload is an empty state, not a crash', () {
      final dto = _dto(
        summary: _summary(
          dashboard: HomeDashboardData.fromPayload(const PayloadDto.empty()),
        ),
      ).dashboard!;
      expect(dto.thisMonthSubmittedLabel, isNull);
      expect(dto.stages, isEmpty);
      expect(dto.showChart, isFalse);
      expect(_dto(summary: _summary()).dashboard, isNull);
    });

    test('one active month draws no line', () {
      final dto = _dto(
        summary: _summary(
          dashboard: HomeDashboardData.fromPayload(
            const PayloadDto({
              'byMonth': [
                {'submitted': 0, 'approved': 0},
                {'submitted': 5, 'approved': 4},
              ],
            }),
          ),
        ),
      ).dashboard!;
      expect(dto.showChart, isFalse);
      expect(dto.deltaLabel, isNull);
    });
  });
}
