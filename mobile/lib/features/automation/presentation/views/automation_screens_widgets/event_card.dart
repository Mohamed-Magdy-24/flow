part of '../automation_screens.dart';

class _EventCard extends StatelessWidget {
  const _EventCard({required this.t, required this.detail});
  final Strings t;
  final JsonMap detail;

  @override
  Widget build(BuildContext context) {
    final event = detail['event'] as JsonMap?;
    final payload = event?['payload'];
    final eventPayload =
        payload is Map &&
            payload['event'] is Map &&
            (payload['event'] as Map).isNotEmpty
        ? payload['event']
        : (payload is Map ? payload['trigger'] : null);
    final body = payload is Map
        ? short(_json(eventPayload ?? const <String, dynamic>{}))
        : '—';
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CardTitle(
            '${t('automationRunsColumnsEvent')}${event == null ? '' : ' · ${_when(t, event['occurredAt'])}'}',
          ),
          Text(
            event == null
                ? '—'
                : '${_sentence(t, 'automation.triggerKind', event['type'])}\n$body',
            textDirection: TextDirection.ltr,
            style: flowMono(Tk.tXs, height: 1.45),
          ),
        ],
      ),
    );
  }
}
