part of '../shell_widgets.dart';

class NoteCard extends StatelessWidget {
  const NoteCard({
    super.key,
    required this.note,
    required this.t,
    required this.onTap,
  });
  final Map<String, dynamic> note;
  final Strings t;
  final VoidCallback onTap;
  String _text() {
    final event = '${note['event']}';
    final p = (note['payload'] as Map<String, dynamic>?) ?? const {};
    // A granted role/capability reuses access_granted with kind role_guide:
    // its sentence points at the Guide, where the new grant is named and
    // explained step by step. Tapping the card opens the Guide (shell).
    if (p['kind'] == 'role_guide') return t('guide.newGrantNotice');
    // The event sentences live under notifications.events.* in the web's catalogue, which the
    // mobile lookup carries as notificationsEvents<Name>. A sentence the catalogue does not have
    // is a gap to fix in the catalogue, never a reason to put a key on the screen: the card says
    // nothing readable and the log names the event that is missing.
    final key =
        'notificationsEvents${event.split('_').where((s) => s.isNotEmpty).map((s) => s[0].toUpperCase() + s.substring(1)).join()}';
    final template = t(key);
    if (template == key) {
      debugPrint(
        'flow: no sentence in the catalogue for the notification event "$event" (looked up $key)',
      );
      return '';
    }
    final type = '${p['typeCode'] ?? ''}';
    final types = ((p['typeCodes'] as List<dynamic>?) ?? const [])
        .map((c) => t('type.$c'))
        .join(', ');
    return template
        .replaceAll('{type}', type.isEmpty ? '' : t('type.$type'))
        .replaceAll('{sender}', '${p['senderName'] ?? ''}')
        .replaceAll('{excerpt}', '${p['excerpt'] ?? ''}')
        .replaceAll('{hours}', '${p['hours'] ?? ''}')
        .replaceAll('{step}', '${p['step'] ?? ''}')
        .replaceAll('{types}', types)
        .replaceAll('{note}', '${p['note'] ?? ''}')
        .replaceAll('{title}', '${p['title'] ?? ''}')
        .replaceAll('{from}', '${p['from'] ?? ''}')
        .replaceAll('{reason}', '${p['reason'] ?? ''}')
        .replaceAll('{endsAt}', '${p['endsAt'] ?? ''}'.split('T').first)
        .replaceAll('{number}', '${p['number'] ?? ''}')
        .replaceAll('{name}', '${p['name'] ?? ''}')
        .replaceAll('{due}', '${p['due'] ?? ''}'.split('T').first);
  }

  @override
  Widget build(BuildContext context) {
    final unread = note['readAt'] == null;
    return FlowCard(
      onTap: onTap,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsetsDirectional.only(top: 6, end: Tk.s3),
            child: Container(
              width: 8,
              height: 8,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: unread ? Palette.info : Tk.transparent,
              ),
            ),
          ),
          Expanded(
            child: Text(
              _text(),
              style: flowText(
                Tk.tSm,
                w: unread ? FontWeight.w600 : FontWeight.w400,
                color: unread ? Palette.text : Palette.muted,
                height: 1.5,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
