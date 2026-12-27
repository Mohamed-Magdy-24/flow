import 'dart:convert';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// Which way an integration call crossed, with the row's icon.
enum IntegrationDirection {
  inbound(LucideIcons.download),
  outbound(LucideIcons.upload);

  const IntegrationDirection(this.icon);

  final IconData icon;

  static IntegrationDirection fromWire(Object? wire) =>
      wire == 'inbound' ? inbound : outbound;
}

/// A call's state, with the badge tone the web gives it. A code the
/// catalogue does not know is shown as it is rather than under a made-up
/// label, and carries the warning tone, as before.
enum IntegrationCallState {
  pending('pending', Tone.warning),
  delivered('delivered', Tone.success),
  failed('failed', Tone.warning),
  dead('dead', Tone.danger),
  unknown('', Tone.warning);

  const IntegrationCallState(this.wire, this.tone);

  final String wire;
  final Tone tone;

  String get labelKey => 'integrations.stateKind.$wire';

  static IntegrationCallState fromWire(Object? wire) => values.firstWhere(
    (state) => state.wire == '$wire',
    orElse: () => unknown,
  );

  String labelFor(Strings strings, Object? rawState) {
    final key = 'integrations.stateKind.$rawState';
    final label = strings(key);
    return label == key ? '$rawState' : label;
  }
}

/// The two log filters, as the pickers print them.
enum IntegrationDirectionFilter {
  all(''),
  outbound('outbound'),
  inbound('inbound');

  const IntegrationDirectionFilter(this.wire);
  final String wire;
}

enum IntegrationStateFilter {
  all(''),
  pending('pending'),
  delivered('delivered'),
  failed('failed'),
  dead('dead');

  const IntegrationStateFilter(this.wire);
  final String wire;

  String get labelKey => 'integrations.stateKind.$wire';
}

/// One logged call as the log row and its detail sheet print it.
class IntegrationCallDto {
  const IntegrationCallDto({
    required this.id,
    required this.direction,
    required this.rawDirection,
    required this.event,
    required this.endpointUrl,
    required this.createdAt,
    required this.responseStatus,
    required this.latencyMs,
    required this.state,
    required this.rawState,
    required this.mine,
    required this.error,
    required this.requestJson,
  });

  factory IntegrationCallDto.fromPayload(PayloadDto call) =>
      IntegrationCallDto(
        id: call.value('id'),
        direction: IntegrationDirection.fromWire(call.value('direction')),
        rawDirection: call.value('direction'),
        event: '${call.value('event') ?? ''}',
        endpointUrl: call.value('endpointUrl'),
        createdAt: '${call.value('createdAt')}',
        responseStatus: call.value('responseStatus'),
        latencyMs: call.value('latencyMs'),
        state: IntegrationCallState.fromWire(call.value('state')),
        rawState: call.value('state'),
        mine: call.boolean('mine'),
        error: call.hasValue('error') ? '${call.value('error')}' : null,
        requestJson: _prettyJson(call.value('request')),
      );

  static List<IntegrationCallDto> listFromPayloads(List<PayloadDto> calls) => [
    for (final call in calls) IntegrationCallDto.fromPayload(call),
  ];

  final Object? id;
  final IntegrationDirection direction;
  final Object? rawDirection;
  final String event;
  final Object? endpointUrl;
  final String createdAt;
  final Object? responseStatus;
  final Object? latencyMs;
  final IntegrationCallState state;
  final Object? rawState;
  final bool mine;
  final String? error;
  final String requestJson;

  /// The web translates the event code too, and falls back to the code
  /// when it has no wording; no event at all names the endpoint instead.
  String eventLabel(Strings strings) {
    if (event.isEmpty) return '${endpointUrl ?? '-'}';
    final key = 'integrations.eventKind.$event';
    final label = strings(key);
    return label == key ? event : label;
  }

  String stateLabel(Strings strings) => state.labelFor(strings, rawState);

  String metaLabel(Strings strings) =>
      '${formatTimestamp(createdAt, isAr: strings.isAr)} · '
      '${responseStatus ?? '-'} · ${latencyMs ?? '-'} ms';

  String get endpointLabel => '${endpointUrl ?? ''}';

  String receivedLabel(Strings strings) =>
      error ?? '${strings('common.status')}: ${responseStatus ?? '-'}';

  /// Only my own failed outbound call can be replayed from the phone.
  bool get canReplay =>
      mine &&
      rawDirection == 'outbound' &&
      (rawState == 'dead' || rawState == 'failed');

  static String _prettyJson(Object? value) {
    try {
      return const JsonEncoder.withIndent('  ').convert(value);
    } catch (_) {
      return '$value';
    }
  }
}
