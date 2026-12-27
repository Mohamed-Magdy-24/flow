import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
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
class TrackingListDto<T> {
  const TrackingListDto({
    required this.phase,
    required this.failureLabel,
    required this.rows,
  });

  factory TrackingListDto.fromState(
    ResourceState<List<PayloadDto>> state, {
    required Strings strings,
    required T Function(PayloadDto row) rowOf,
  }) => switch (state) {
    ResourceLoading<List<PayloadDto>>() => TrackingListDto(
      phase: TrackingPhase.loading,
      failureLabel: null,
      rows: const [],
    ),
    ResourceFailed<List<PayloadDto>>(:final failure) => TrackingListDto(
      phase: TrackingPhase.failed,
      failureLabel: failure.sentence(strings),
      rows: const [],
    ),
    ResourceLoaded<List<PayloadDto>>(:final data) => TrackingListDto(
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

  factory TrackingSiteDto.fromPayload(PayloadDto site) => TrackingSiteDto(
    id: site.stringOr('id'),
    label: site.string('code') ?? site.stringOr('nameEn'),
  );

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

  factory TrackingStuckDto.fromPayload(
    PayloadDto row, {
    required Strings strings,
  }) {
    final role = row.stringOr('roleCode');
    return TrackingStuckDto(
      id: row.stringOr('id'),
      number: row.string('number') ?? '-',
      waitLabel: trackingWaitLabel(strings, row.integer('hours') ?? 0),
      summary: row.stringOr('summary'),
      metaLine:
          '${row.stringOr('typeCode')} · ${row.stringOr('siteCode')} · '
          '${strings('tracking.stepN').replaceAll('{step}', '${row.value('step')}')}'
          '${role.isEmpty ? '' : ' · ${strings('roles.$role')}'}',
    );
  }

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

  factory TrackingHolderDto.fromPayload(
    PayloadDto row, {
    required Strings strings,
  }) {
    final oldestNumber = row.value('oldestNumber');
    final oldestHours = row.value('oldestHours');
    final showOldest = row.hasValue('oldestNumber') || oldestHours is num;
    return TrackingHolderDto(
      name: row.stringOr('name'),
      oldestLine: showOldest
          ? '${strings('tracking.oldest')}: ${[if (oldestNumber is String) oldestNumber, if (oldestHours is num) trackingWaitLabel(strings, oldestHours.toInt())].join(' · ')}'
          : null,
      countLabel: row.string('count') ?? '—',
      oldestDocumentId: row.hasValue('oldestDocumentId')
          ? row.stringOr('oldestDocumentId')
          : null,
    );
  }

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
    required List<PayloadDto> sites,
    required Strings strings,
    required DateTime now,
  }) => TrackingViewDto(
    siteId: state.siteId,
    sites: [for (final site in sites) TrackingSiteDto.fromPayload(site)],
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
      rowOf: (row) => TrackingStuckDto.fromPayload(row, strings: strings),
    ),
    workload: TrackingListDto.fromState(
      state.workload,
      strings: strings,
      rowOf: (row) => TrackingHolderDto.fromPayload(row, strings: strings),
    ),
  );

  final String? siteId;
  final List<TrackingSiteDto> sites;
  final List<TrackingHourChoiceDto> hourChoices;
  final TrackingListDto<TrackingStuckDto> stuck;
  final TrackingListDto<TrackingHolderDto> workload;

  bool get showSitePicker => sites.length > 1;
}
