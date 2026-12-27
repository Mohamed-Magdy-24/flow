import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_dashboard_dto.dart';

/// Time-of-day greeting on home; carries its translation key.
enum HomeGreeting {
  morning('home.morning'),
  afternoon('home.afternoon'),
  evening('home.evening');

  const HomeGreeting(this.labelKey);

  final String labelKey;

  static HomeGreeting at(DateTime now) => switch (now.hour) {
    < 12 => HomeGreeting.morning,
    < 18 => HomeGreeting.afternoon,
    _ => HomeGreeting.evening,
  };
}

/// One entry of the location picker.
class HomeSiteDto {
  const HomeSiteDto({required this.id, required this.label});

  /// Null when the payload has no usable id or label; such a location is
  /// left out of the picker instead of shown as a blank or "null" entry.
  static HomeSiteDto? fromPayload(PayloadDto site) {
    final id = _text(site.string('id'));
    final label = _text(site.string('code')) ?? _text(site.string('nameEn'));
    if (id == null || label == null) return null;
    return HomeSiteDto(id: id, label: label);
  }

  final String id;
  final String label;
}

/// One recent-document row, display-ready.
class HomeRecentDocumentDto {
  const HomeRecentDocumentDto({
    required this.id,
    required this.summary,
    required this.secondaryLabel,
    required this.statusCode,
    required this.statusLabel,
  });

  /// Null when the row has no id to open or nothing to print; the row is
  /// hidden instead of crashing on a cast or showing "null".
  static HomeRecentDocumentDto? fromPayload(PayloadDto document, Strings t) {
    final id = _text(document.string('id'));
    if (id == null) return null;
    final summary = _text(document.string('summary'));
    final statusCode = _text(document.string('status'));
    final statusLabel = statusCode == null ? null : t(statusCode);
    final secondaryLabel = _text(document.string('number')) ?? statusLabel;
    if (summary == null && secondaryLabel == null && statusLabel == null) {
      return null;
    }
    return HomeRecentDocumentDto(
      id: id,
      summary: summary,
      secondaryLabel: secondaryLabel,
      statusCode: statusCode,
      statusLabel: statusLabel,
    );
  }

  final String id;
  final String? summary;
  final String? secondaryLabel;
  final String? statusCode;
  final String? statusLabel;
}

/// Everything the home page prints, parsed once from the summary, the
/// signed-in account and the location list.
///
/// [HomeViewDto.fromSummary] takes the current time as [now] so the
/// greeting is testable; widgets only render the fields. Missing numbers
/// stay null and their piece of UI is hidden — nothing is invented.
class HomeViewDto {
  const HomeViewDto({
    required this.greetingLine,
    required this.subtitle,
    required this.approver,
    required this.queueCount,
    required this.sites,
    required this.selectedSiteId,
    required this.dashboard,
    required this.awaiting,
    required this.returned,
    required this.review,
    required this.recent,
    required this.recentLoading,
    required this.recentEmpty,
  });

  factory HomeViewDto.fromSummary({
    required HomeSummary? summary,
    required PayloadDto? me,
    required List<PayloadDto> sites,
    required String? activeSiteId,
    required bool approver,
    required bool loading,
    required Strings strings,
    required DateTime now,
  }) {
    final siteDtos = [
      for (final site in sites)
        if (HomeSiteDto.fromPayload(site) case final HomeSiteDto dto) dto,
    ];
    final recent = [
      for (final document in summary?.recent ?? const <PayloadDto>[])
        if (HomeRecentDocumentDto.fromPayload(document, strings)
            case final HomeRecentDocumentDto dto)
          dto,
    ];
    final dashboard = summary?.dashboard;
    return HomeViewDto(
      greetingLine: _greetingLine(me, strings, now),
      subtitle: _subtitle(summary, approver, strings),
      approver: approver,
      queueCount: approver ? summary?.awaiting : null,
      sites: siteDtos,
      selectedSiteId: siteDtos.any((site) => site.id == activeSiteId)
          ? activeSiteId
          : null,
      dashboard: dashboard == null
          ? null
          : HomeDashboardDto.fromPayload(dashboard, strings),
      awaiting: summary?.awaiting,
      returned: summary?.returned,
      review: summary?.review,
      recent: recent,
      recentLoading: loading,
      recentEmpty: summary != null && recent.isEmpty,
    );
  }

  final String greetingLine;
  final String? subtitle;
  final bool approver;
  final int? queueCount;
  final List<HomeSiteDto> sites;

  /// The active location, or null for all of them. An active id that is
  /// not among [sites] reads as "all" so the picker never holds a value
  /// it cannot show.
  final String? selectedSiteId;
  final HomeDashboardDto? dashboard;
  final int? awaiting;
  final int? returned;
  final int? review;
  final List<HomeRecentDocumentDto> recent;
  final bool recentLoading;
  final bool recentEmpty;

  bool get showSitePicker => sites.length > 1;

  /// Whether the account may see the dashboard numbers, per its effective
  /// permissions. The server still decides what the numbers contain.
  static bool dashboardsEnabled(PayloadDto? me) =>
      me?.dto('effective').value('dashboards') == true;

  static String _greetingLine(PayloadDto? me, Strings t, DateTime now) {
    final greeting = t(HomeGreeting.at(now).labelKey);
    final firstName = _text(me?.string('fullName'))?.split(' ').first;
    if (firstName == null || firstName.isEmpty) return greeting;
    return '$greeting${t.isAr ? '، ' : ', '}${Strings.iso(firstName)}';
  }

  static String? _subtitle(HomeSummary? summary, bool approver, Strings t) {
    if (!approver || summary == null) return null;
    final awaiting = summary.awaiting;
    final review = summary.review;
    final returned = summary.returned;
    if (awaiting == null || review == null || returned == null) return null;
    return t('home.subtitle')
        .replaceAll('{awaiting}', '$awaiting')
        .replaceAll('{mine}', '${review + returned}');
  }
}

/// The value as printed, or null when it is missing or blank.
String? _text(String? value) =>
    value == null || value.trim().isEmpty ? null : value;
