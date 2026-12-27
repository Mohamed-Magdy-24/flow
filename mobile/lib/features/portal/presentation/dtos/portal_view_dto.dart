import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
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

  factory PortalConnectionDto.fromPayload(
    PayloadDto connection,
  ) => PortalConnectionDto(
    id: connection.stringOr('id'),
    label:
        '${connection.string('companyName') ?? connection.stringOr('username')}'
        ' · ${connection.stringOr('taxRegistrationNo')}',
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

  factory PortalPaperDto.fromPayload(
    PayloadDto paper, {
    required Strings strings,
  }) => PortalPaperDto(
    uuid: paper.stringOr('uuid'),
    title: paper.string('internalId') ?? paper.stringOr('uuid'),
    typeLabel: paper.stringOr('type'),
    metaLine:
        '${paper.stringOr('issueDate')} · ${paper.stringOr('receiverName')}'
        ' · ${paper.stringOr('status')}',
    amountLine:
        '${paper.stringOr('totalAmount')} ${paper.stringOr('currency')}'
        ' · ${strings('portal.download')}',
  );

  final String uuid;
  final String title;
  final String typeLabel;
  final String metaLine;
  final String amountLine;

  static List<PortalPaperDto> listFrom(
    PayloadDto result, {
    required Strings strings,
  }) => [
    for (final paper in result.list('items'))
      PortalPaperDto.fromPayload(paper, strings: strings),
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
    ResourceState<PayloadDto> state, {
    required Strings strings,
    required DateTime now,
  }) => switch (state) {
    ResourceLoading<PayloadDto>() => const PortalViewDto(
      phase: PortalPhase.loading,
      failureLabel: null,
      connections: [],
    ),
    ResourceFailed<PayloadDto>(:final failure) => PortalViewDto(
      phase: PortalPhase.failed,
      failureLabel: failure.sentence(strings),
      connections: const [],
    ),
    ResourceLoaded<PayloadDto>(:final data) => PortalViewDto(
      phase: PortalPhase.ready,
      failureLabel: null,
      connections: [
        for (final connection in data.list('items'))
          PortalConnectionDto.fromPayload(connection),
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
