import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _strings = Strings('en');
HomeAccountDto _account(Map<String, Object?> me) =>
    HomeAccountDto(fullName: me['fullName']?.toString(), dashboards: false);
SiteDto _site(Map<String, Object?> site) => SiteDto.fromJson(PayloadDto(site));
RecentDocumentRow _recent(Map<String, Object?> row) =>
    RecentDocumentRow.fromPayload(PayloadDto(row));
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
  group('greeting', () {
    test('follows the injected clock at the boundaries', () {
      final me = _account({'fullName': 'Sara Ahmed'});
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
          _dto(me: _account({'fullName': '  '})).greetingLine,
          _strings('home.morning'),
        );
        expect(
          _dto(me: _account({'fullName': 42})).greetingLine,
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

    test('summary keeps missing counts null', () {
      final summary = _summary(awaiting: null, review: null, returned: null);
      expect(summary.awaiting, isNull);
      expect(summary.review, isNull);
      expect(summary.returned, isNull);
    });
  });

  group('sites', () {
    test('entries without id or label are left out of the picker', () {
      final dto = _dto(
        sites: [
          _site({'id': 'a', 'code': 'BNF'}),
          _site({'id': 'b', 'nameEn': 'Second'}),
          _site({'code': 'NOID'}),
          _site({'id': 'c'}),
          _site({'id': '', 'code': 'BLANK'}),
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
          _site({'id': 'a', 'code': 'BNF'}),
          _site({'id': 'b', 'code': 'RNF'}),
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
            _recent({'summary': 'No id', 'status': 'DRAFT'}),
            _recent({'id': 'empty'}),
            _recent({
              'id': 'doc-1',
              'summary': 'Invoice',
              'number': 'INV-1',
              'status': 'IN_REVIEW',
            }),
            _recent({'id': 7, 'status': 'DRAFT'}),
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
    // The strict explicit-true reading lives in ShellCapabilitiesDto,
    // tested with the shell DTOs; home only carries the typed flag.
    test('the typed flag is carried as sent', () {
      expect(
        const HomeAccountDto(fullName: null, dashboards: true).dashboards,
        isTrue,
      );
      expect(
        const HomeAccountDto(fullName: null, dashboards: false).dashboards,
        isFalse,
      );
    });
  });
}
