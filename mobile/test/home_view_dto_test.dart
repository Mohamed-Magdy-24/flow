import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/home/data/dtos/home_summary_dto.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _strings = Strings('en');

HomeViewDto _dto({
  HomeSummary? summary,
  PayloadDto? me,
  List<PayloadDto> sites = const [],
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
  PayloadDto? dashboard,
  List<PayloadDto> recent = const [],
}) => HomeSummary(
  awaiting: awaiting,
  review: review,
  returned: returned,
  dashboard: dashboard,
  recent: recent,
);

void main() {
  group('greeting', () {
    test('follows the injected clock at the boundaries', () {
      final me = PayloadDto({'fullName': 'Sara Ahmed'});
      expect(
        _dto(me: me, now: DateTime(2026, 12, 14, 11, 59)).greetingLine,
        contains(_strings('home.morning')),
      );
      expect(
        _dto(me: me, now: DateTime(2026, 12, 14, 12)).greetingLine,
        contains(_strings('home.afternoon')),
      );
      expect(
        _dto(me: me, now: DateTime(2026, 12, 14, 17, 59)).greetingLine,
        contains(_strings('home.afternoon')),
      );
      expect(
        _dto(me: me, now: DateTime(2026, 12, 14, 18)).greetingLine,
        contains(_strings('home.evening')),
      );
      expect(_dto(me: me).greetingLine, contains(Strings.iso('Sara')));
    });

    test(
      'missing or blank name leaves the greeting alone, no invented name',
      () {
        expect(_dto().greetingLine, _strings('home.morning'));
        expect(
          _dto(me: PayloadDto({'fullName': '  '})).greetingLine,
          _strings('home.morning'),
        );
        expect(
          _dto(me: PayloadDto({'fullName': 42})).greetingLine,
          contains(Strings.iso('42')),
        );
      },
    );
  });

  group('counts', () {
    test('subtitle and queue count only with loaded approver counts', () {
      final dto = _dto(summary: _summary());
      expect(
        dto.subtitle,
        _strings('home.subtitle')
            .replaceAll('{awaiting}', '2')
            .replaceAll('{mine}', '4'),
      );
      expect(dto.queueCount, 2);
    });

    test('missing counts hide subtitle and chip instead of showing zero', () {
      final dto = _dto(summary: _summary(awaiting: null));
      expect(dto.subtitle, isNull);
      expect(dto.queueCount, isNull);
      expect(dto.awaiting, isNull);
      expect(_dto(loading: true).subtitle, isNull);
      expect(_dto(summary: _summary(), approver: false).subtitle, isNull);
      expect(_dto(summary: _summary(), approver: false).queueCount, isNull);
    });

    test('summary DTO keeps missing counts null', () {
      final dto = HomeSummaryDto.fromJson(const PayloadDto.empty());
      expect(dto.awaiting, isNull);
      expect(dto.review, isNull);
      expect(dto.returned, isNull);
    });
  });

  group('sites', () {
    test('entries without id or label are left out of the picker', () {
      final dto = _dto(
        sites: [
          PayloadDto({'id': 'a', 'code': 'BNF'}),
          PayloadDto({'id': 'b', 'nameEn': 'Second'}),
          PayloadDto({'code': 'NOID'}),
          PayloadDto({'id': 'c'}),
          PayloadDto({'id': '', 'code': 'BLANK'}),
        ],
        activeSiteId: 'b',
      );
      expect(dto.sites.map((s) => s.id), ['a', 'b']);
      expect(dto.sites.last.label, 'Second');
      expect(dto.showSitePicker, isTrue);
      expect(dto.selectedSiteId, 'b');
    });

    test('an active site outside the list reads as all locations', () {
      final dto = _dto(
        sites: [
          PayloadDto({'id': 'a', 'code': 'BNF'}),
          PayloadDto({'id': 'b', 'code': 'RNF'}),
        ],
        activeSiteId: 'gone',
      );
      expect(dto.selectedSiteId, isNull);
    });
  });

  group('recent documents', () {
    test('rows without an id or anything to print are hidden', () {
      final dto = _dto(
        summary: _summary(
          recent: [
            PayloadDto({'summary': 'No id', 'status': 'DRAFT'}),
            PayloadDto({'id': 'empty'}),
            PayloadDto({
              'id': 'doc-1',
              'summary': 'Invoice',
              'number': 'INV-1',
              'status': 'IN_REVIEW',
            }),
            PayloadDto({'id': 7, 'status': 'DRAFT'}),
          ],
        ),
      );
      expect(dto.recent.map((d) => d.id), ['doc-1', '7']);
      expect(dto.recent.first.secondaryLabel, 'INV-1');
      expect(dto.recent.first.statusLabel, _strings('IN_REVIEW'));
      // No number: the status label is the secondary line.
      expect(dto.recent.last.secondaryLabel, _strings('DRAFT'));
      expect(dto.recentEmpty, isFalse);
    });

    test('empty and loading states stay distinct', () {
      expect(_dto(summary: _summary()).recentEmpty, isTrue);
      expect(_dto(loading: true).recentEmpty, isFalse);
      expect(_dto(loading: true).recentLoading, isTrue);
    });
  });

  group('dashboards permission', () {
    test('only an explicit true enables the dashboard', () {
      expect(
        HomeViewDto.dashboardsEnabled(
          PayloadDto({
            'effective': {'dashboards': true},
          }),
        ),
        isTrue,
      );
      expect(
        HomeViewDto.dashboardsEnabled(
          PayloadDto({
            'effective': {'dashboards': 'true'},
          }),
        ),
        isFalse,
      );
      expect(HomeViewDto.dashboardsEnabled(const PayloadDto.empty()), isFalse);
      expect(HomeViewDto.dashboardsEnabled(null), isFalse);
    });
  });
}
