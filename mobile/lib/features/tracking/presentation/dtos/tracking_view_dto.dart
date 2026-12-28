import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';
import 'package:flow_mobile/features/tracking/domain/entities/tracking_rows.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/tracking/presentation/cubit/tracking_cubit.dart';

/// A waiting time as days and hours, the same way the web does.
String trackingWaitLabel(Strings t, int hours) {
  if (hours >= 24) {
    final d = hours ~/ 24, h = hours % 24;
    return h == 0
        ? t('tracking.daysOnly').replaceAll('{days}', '$d')
        : t('tracking.daysHours')
              .replaceAll('{days}', '$d')
              .replaceAll('{hours}', '$h');
  }
  return t('tracking.hoursOnly').replaceAll('{hours}', '$hours');
}

/// Which of the three resource states a tracking list is showing.
enum TrackingPhase { loading, failed, ready }

/// One tracking list, display-ready: its phase, its failure sentence, and
/// its rows. An empty ready list shows the empty sentence.
class TrackingListDto<T, R> {
  const TrackingListDto({
    required this.phase,
    required this.failureLabel,
    required this.rows,
  });

  factory TrackingListDto.fromState(
    ResourceState<List<R>> state, {
    required Strings strings,
    required T Function(R row) rowOf,
  }) => switch (state) {
    ResourceLoading<List<R>>() => TrackingListDto(
      phase: TrackingPhase.loading,
      failureLabel: null,
      rows: const [],
    ),
    ResourceFailed<List<R>>(:final failure) => TrackingListDto(
      phase: TrackingPhase.failed,
      failureLabel: failure.sentence(strings),
      rows: const [],
    ),
    ResourceLoaded<List<R>>(:final data) => TrackingListDto(
      phase: TrackingPhase.ready,
      failureLabel: null,
      rows: [for (final row in data) rowOf(row)],
    ),
  };

  final TrackingPhase phase;
  final String? failureLabel;
  final List<T> rows;

  bool get showEmpty => phase == TrackingPhase.ready && rows.isEmpty;
}

/// One location the tracking lists can be scoped to.
class TrackingSiteDto {
  const TrackingSiteDto({required this.id, required this.label});

  factory TrackingSiteDto.fromSite(SiteDto site) =>
      TrackingSiteDto(id: site.id, label: site.code ?? site.nameEn ?? '');

  final String id;
  final String label;
}

/// One waiting-time choice above the stuck list.
class TrackingHourChoiceDto {
  const TrackingHourChoiceDto({
    required this.hours,
    required this.label,
    required this.selected,
  });

  final int hours;
  final String label;
  final bool selected;
}

/// One stuck paper, display-ready, with the id its tap opens.
class TrackingStuckDto {
  const TrackingStuckDto({
    required this.id,
    required this.number,
    required this.waitLabel,
    required this.summary,
    required this.metaLine,
  });

  factory TrackingStuckDto.fromRow(
    StuckPaperRow row, {
    required Strings strings,
  }) => TrackingStuckDto(
    id: row.id,
    number: row.number ?? '-',
    waitLabel: trackingWaitLabel(strings, row.hours ?? 0),
    summary: row.summary,
    metaLine:
        '${row.typeCode} · ${row.siteCode} · '
        '${strings('tracking.stepN').replaceAll('{step}', row.stepText)}'
        '${row.roleCode.isEmpty ? '' : ' · ${strings('roles.${row.roleCode}')}'}',
  );

  final String id;
  final String number;
  final String waitLabel;
  final String summary;
  final String metaLine;
}

/// One holder and how many papers they hold. [oldestDocumentId] is null
/// when there is no oldest paper to open, and the card does not tap.
class TrackingHolderDto {
  const TrackingHolderDto({
    required this.name,
    required this.oldestLine,
    required this.countLabel,
    required this.oldestDocumentId,
  });

  factory TrackingHolderDto.fromRow(
    HolderWorkloadRow row, {
    required Strings strings,
  }) => TrackingHolderDto(
    name: row.name,
    oldestLine: row.hasOldest
        ? '${strings('tracking.oldest')}: ${[?row.oldestNumber, if (row.oldestHours case final hours?) trackingWaitLabel(strings, hours.toInt())].join(' · ')}'
        : null,
    countLabel: row.count ?? '—',
    oldestDocumentId: row.oldestDocumentId,
  );

  final String name;
  final String? oldestLine;
  final String countLabel;
  final String? oldestDocumentId;
}

/// Everything the tracking screen prints: the filters and both lists.
class TrackingViewDto {
  const TrackingViewDto({
    required this.siteId,
    required this.sites,
    required this.hourChoices,
    required this.stuck,
    required this.workload,
  });

  factory TrackingViewDto.fromState(
    TrackingState state, {
    required List<SiteDto> sites,
    required Strings strings,
    required DateTime now,
  }) => TrackingViewDto(
    siteId: state.siteId,
    sites: [for (final site in sites) TrackingSiteDto.fromSite(site)],
    hourChoices: [
      for (final hours in TrackingCubit.hourChoices)
        TrackingHourChoiceDto(
          hours: hours,
          label: trackingWaitLabel(strings, hours),
          selected: state.hours == hours,
        ),
    ],
    stuck: TrackingListDto.fromState(
      state.stuck,
      strings: strings,
      rowOf: (row) => TrackingStuckDto.fromRow(row, strings: strings),
    ),
    workload: TrackingListDto.fromState(
      state.workload,
      strings: strings,
      rowOf: (row) => TrackingHolderDto.fromRow(row, strings: strings),
    ),
  );

  final String? siteId;
  final List<TrackingSiteDto> sites;
  final List<TrackingHourChoiceDto> hourChoices;
  final TrackingListDto<TrackingStuckDto, StuckPaperRow> stuck;
  final TrackingListDto<TrackingHolderDto, HolderWorkloadRow> workload;

  bool get showSitePicker => sites.length > 1;
}
