part of '../automation_screens.dart';

class _EventCard extends StatelessWidget {
  const _EventCard({required this.t, required this.detail});
  final Strings t;
  final PayloadDto detail;

  @override
  Widget build(BuildContext context) {
    final event = PayloadDto.fromDynamic(detail.value('event'));
    final payload = event.value('payload');
    final eventPayload =
        payload is Map &&
            payload.value('event') is Map &&
            (payload.value('event') as Map).isNotEmpty
        ? payload.value('event')
        : (payload is Map ? payload.value('trigger') : null);
    final body = payload is Map ? short(_json(eventPayload)) : '—';
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CardTitle(
            '${t('automationRunsColumnsEvent')}${' · ${_when(t, event.value('occurredAt'))}'}',
          ),
          Text(
            '${_sentence(t, 'automation.triggerKind', event.value('type'))}\n$body',
            textDirection: TextDirection.ltr,
            style: flowMono(Tk.tXs, height: 1.45),
          ),
        ],
      ),
    );
  }
}
