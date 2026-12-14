import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// Filled round "+" for creating a document, shown only to accounts the server lets create one.
class NewButton extends StatelessWidget {
  const NewButton({super.key, required this.tooltip, required this.onPressed});
  final String tooltip;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => Tooltip(
        message: tooltip,
        child: GestureDetector(
          onTap: onPressed,
          child: Container(width: Tk.control, height: Tk.control, decoration: BoxDecoration(shape: BoxShape.circle, color: Palette.inverseBg), child: Icon(LucideIcons.plus, size: 20, color: Palette.inverseText)),
        ),
      );
}

class CountBadge extends StatelessWidget {
  const CountBadge(this.count, {super.key});
  final int count;
  @override
  Widget build(BuildContext context) => Container(
        constraints: const BoxConstraints(minWidth: 20),
        height: 20,
        padding: const EdgeInsets.symmetric(horizontal: 6),
        alignment: Alignment.center,
        decoration: BoxDecoration(color: Palette.danger, borderRadius: BorderRadius.circular(Tk.rPill)),
        child: Text(count > 99 ? '99+' : '$count', textDirection: TextDirection.ltr, style: flowText(11, w: FontWeight.w600, color: Tk.white)),
      );
}

class ShellBell extends StatelessWidget {
  const ShellBell({super.key, required this.count, required this.tooltip, required this.onPressed});
  final int count;
  final String tooltip;
  final VoidCallback onPressed;
  @override
  Widget build(BuildContext context) => Stack(clipBehavior: Clip.none, children: [
        RoundIconButton(icon: LucideIcons.bell, tooltip: tooltip, onPressed: onPressed),
        if (count > 0) PositionedDirectional(top: -4, end: -4, child: CountBadge(count)),
      ]);
}

class NoteCard extends StatelessWidget {
  const NoteCard({super.key, required this.note, required this.t, required this.onTap});
  final Map<String, dynamic> note;
  final Strings t;
  final VoidCallback onTap;
  String _text() {
    final event = '${note['event']}';
    final p = (note['payload'] as Map<String, dynamic>?) ?? const {};
    // The event sentences live under notifications.events.* in the web's catalogue, which the
    // mobile lookup carries as notificationsEvents<Name>. A sentence the catalogue does not have
    // is a gap to fix in the catalogue, never a reason to put a key on the screen: the card says
    // nothing readable and the log names the event that is missing.
    final key = 'notificationsEvents${event.split('_').where((s) => s.isNotEmpty).map((s) => s[0].toUpperCase() + s.substring(1)).join()}';
    final template = t(key);
    if (template == key) {
      debugPrint('flow: no sentence in the catalogue for the notification event "$event" (looked up $key)');
      return '';
    }
    final type = '${p['typeCode'] ?? ''}';
    final types = ((p['typeCodes'] as List<dynamic>?) ?? const []).map((c) => t('type.$c')).join(', ');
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
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Padding(padding: const EdgeInsetsDirectional.only(top: 6, end: Tk.s3), child: Container(width: 8, height: 8, decoration: BoxDecoration(shape: BoxShape.circle, color: unread ? Palette.info : Tk.transparent))),
        Expanded(child: Text(_text(), style: flowText(Tk.tSm, w: unread ? FontWeight.w600 : FontWeight.w400, color: unread ? Palette.text : Palette.muted, height: 1.5))),
      ]),
    );
  }
}

class DocCard extends StatelessWidget {
  const DocCard({super.key, required this.doc, required this.t, required this.onTap});
  final Map<String, dynamic> doc;
  final Strings t;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final status = doc['status'] as String;
    return FlowCard(
      onTap: onTap,
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(doc['number'] as String, textDirection: TextDirection.ltr, style: flowText(Tk.tMd, w: FontWeight.w600)),
            const SizedBox(height: Tk.s1),
            Text('${doc['summary']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s3),
            FlowBadge(t(status), tone: statusTone(status)),
          ]),
        ),
        const SizedBox(width: Tk.s3),
        Padding(padding: const EdgeInsets.only(top: 2), child: Icon(t.isAr ? LucideIcons.chevronLeft : LucideIcons.chevronRight, size: 18, color: Palette.subtle)),
      ]),
    );
  }
}

