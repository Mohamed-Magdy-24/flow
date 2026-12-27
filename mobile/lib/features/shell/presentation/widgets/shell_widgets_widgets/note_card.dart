part of '../shell_widgets.dart';

class NoteCard extends StatelessWidget {
  const NoteCard({
    super.key,
    required this.note,
    required this.t,
    required this.onTap,
  });
  final PayloadDto note;
  final Strings t;
  final VoidCallback onTap;
  String _text() {
    final event = '${note.value('event')}';
    final p = PayloadDto.fromDynamic(note.value('payload'));
    // A granted role/capability reuses access_granted with kind role_guide:
    // its sentence points at the Guide, where the new grant is named and
    // explained step by step. Tapping the card opens the Guide (shell).
    if (p.value('kind') == 'role_guide') return t('guide.newGrantNotice');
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
    final type = '${p.value('typeCode') ?? ''}';
    final types = ((p.value('typeCodes') as List<dynamic>?) ?? const [])
        .map((c) => t('type.$c'))
        .join(', ');
    return template
        .replaceAll('{type}', type.isEmpty ? '' : t('type.$type'))
        .replaceAll('{sender}', '${p.value('senderName') ?? ''}')
        .replaceAll('{excerpt}', '${p.value('excerpt') ?? ''}')
        .replaceAll('{hours}', '${p.value('hours') ?? ''}')
        .replaceAll('{step}', '${p.value('step') ?? ''}')
        .replaceAll('{types}', types)
        .replaceAll('{note}', '${p.value('note') ?? ''}')
        .replaceAll('{title}', '${p.value('title') ?? ''}')
        .replaceAll('{from}', '${p.value('from') ?? ''}')
        .replaceAll('{reason}', '${p.value('reason') ?? ''}')
        .replaceAll('{endsAt}', '${p.value('endsAt') ?? ''}'.split('T').first)
        .replaceAll('{number}', '${p.value('number') ?? ''}')
        .replaceAll('{name}', '${p.value('name') ?? ''}')
        .replaceAll('{due}', '${p.value('due') ?? ''}'.split('T').first);
  }

  @override
  Widget build(BuildContext context) {
    final unread = !note.hasValue('readAt');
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
