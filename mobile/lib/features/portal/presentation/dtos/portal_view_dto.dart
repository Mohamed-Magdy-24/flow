import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/portal/domain/entities/portal_rows.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// Which of the three resource states the portal screen is showing.
enum PortalPhase { loading, failed, ready }

/// The portal environment a connection signs in to, with its label key.
enum PortalEnvironment {
  production('production', 'portal.production'),
  preproduction('preproduction', 'portal.preproduction');

  const PortalEnvironment(this.value, this.labelKey);

  final String value;
  final String labelKey;
}

/// What can be done to a portal paper from inside Flow. Reject and cancel
/// record a reason on the portal; accept does not.
enum PortalAction {
  accept('accept', 'portal.accept', needsReason: false),
  reject('reject', 'portal.reject', needsReason: true),
  cancel('cancel', 'portal.cancelPaper', needsReason: true);

  const PortalAction(this.value, this.labelKey, {required this.needsReason});

  final String value;
  final String labelKey;
  final bool needsReason;
}

/// A picked date as the ISO day the portal papers query takes.
String portalDateIso(DateTime date) =>
    '${date.year.toString().padLeft(4, '0')}-'
    '${date.month.toString().padLeft(2, '0')}-'
    '${date.day.toString().padLeft(2, '0')}';

/// One portal connection, display-ready for the picker.
class PortalConnectionDto {
  const PortalConnectionDto({required this.id, required this.label});

  factory PortalConnectionDto.fromRow(PortalConnectionRow connection) =>
      PortalConnectionDto(
        id: connection.id,
        label:
            '${connection.companyName ?? connection.username}'
            ' · ${connection.taxRegistrationNo}',
      );

  final String id;
  final String label;
}

/// One portal paper, display-ready, with the uuid its actions open.
class PortalPaperDto {
  const PortalPaperDto({
    required this.uuid,
    required this.title,
    required this.typeLabel,
    required this.metaLine,
    required this.amountLine,
  });

  factory PortalPaperDto.fromRow(
    PortalPaperRow paper, {
    required Strings strings,
  }) => PortalPaperDto(
    uuid: paper.uuid,
    title: paper.internalId ?? paper.uuid,
    typeLabel: paper.type,
    metaLine: '${paper.issueDate} · ${paper.receiverName} · ${paper.status}',
    amountLine:
        '${paper.totalAmount} ${paper.currency}'
        ' · ${strings('portal.download')}',
  );

  final String uuid;
  final String title;
  final String typeLabel;
  final String metaLine;
  final String amountLine;

  static List<PortalPaperDto> listFrom(
    List<PortalPaperRow> papers, {
    required Strings strings,
  }) => [
    for (final paper in papers) PortalPaperDto.fromRow(paper, strings: strings),
  ];
}

/// Everything the portal screen prints about its connections.
class PortalViewDto {
  const PortalViewDto({
    required this.phase,
    required this.failureLabel,
    required this.connections,
  });

  factory PortalViewDto.fromState(
    ResourceState<List<PortalConnectionRow>> state, {
    required Strings strings,
    required DateTime now,
  }) => switch (state) {
    ResourceLoading<List<PortalConnectionRow>>() => const PortalViewDto(
      phase: PortalPhase.loading,
      failureLabel: null,
      connections: [],
    ),
    ResourceFailed<List<PortalConnectionRow>>(:final failure) => PortalViewDto(
      phase: PortalPhase.failed,
      failureLabel: failure.sentence(strings),
      connections: const [],
    ),
    ResourceLoaded<List<PortalConnectionRow>>(:final data) => PortalViewDto(
      phase: PortalPhase.ready,
      failureLabel: null,
      connections: [
        for (final connection in data) PortalConnectionDto.fromRow(connection),
      ],
    ),
  };

  final PortalPhase phase;
  final String? failureLabel;
  final List<PortalConnectionDto> connections;

  bool get showEmpty => phase == PortalPhase.ready && connections.isEmpty;
  String? get firstConnectionId =>
      connections.isEmpty ? null : connections.first.id;
}
