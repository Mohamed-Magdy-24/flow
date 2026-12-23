import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';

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
          // The one filled control on the bar: the action the screen exists for, in the accent.
          child: Container(
            width: Tk.control,
            height: Tk.control,
            decoration: BoxDecoration(shape: BoxShape.circle, color: Palette.accent),
            child: Icon(LucideIcons.plus, size: 20, color: Palette.accentInk),
          ),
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
  /// The bell marks that something is unread; it does not print a number. The count belongs on the
  /// screen it opens and beside the word "Notifications" in the drawer, where nothing else on the
  /// bar is also a count - a badge reading 48 next to a line reading "1 waiting for your action"
  /// reads as one wrong number, not two different ones.
  @override
  Widget build(BuildContext context) => Stack(clipBehavior: Clip.none, children: [
        Semantics(
          label: count > 0 ? '$tooltip ($count)' : tooltip,
          child: RoundIconButton(icon: LucideIcons.bell, tooltip: tooltip, onPressed: onPressed),
        ),
        if (count > 0)
          PositionedDirectional(
            top: 6,
            end: 6,
            child: Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(color: Palette.accent, shape: BoxShape.circle, border: Border.all(color: Palette.bg, width: 1.5)),
            ),
          ),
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
    // A granted role/capability reuses access_granted with kind role_guide:
    // its sentence points at the Guide, where the new grant is named and
    // explained step by step. Tapping the card opens the Guide (shell).
    if (p['kind'] == 'role_guide') return t('guide.newGrantNotice');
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

/// The paper's position on its own cycle, as a strip of ticks: decided stages quiet, the stage holding
/// it now in the accent, the ones ahead drawn as empty tracks. Same reading as the web card.
class _StageStrip extends StatelessWidget {
  const _StageStrip({required this.step, required this.total});
  final int? step;
  final int total;
  @override
  Widget build(BuildContext context) {
    final now = step ?? 0;
    return Row(children: [
      for (var i = 1; i <= total; i++) ...[
        if (i > 1) const SizedBox(width: 3),
        Expanded(
          child: Container(
            height: i == now ? 5 : 3,
            decoration: BoxDecoration(
              color: i == now ? Palette.accent : i < now ? Tk.tint(Palette.accent, 0.45) : Palette.surfaceMuted,
              borderRadius: BorderRadius.circular(Tk.rXs),
            ),
          ),
        ),
      ],
    ]);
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
    final step = doc['currentStep'] as num?;
    final total = (doc['workflowSteps'] as List?)?.length ?? (doc['stepTotal'] as num?);
    final amount = doc['amount'];
    final currency = '${doc['currency'] ?? ''}';
    return FlowCard(
      onTap: onTap,
      padding: const EdgeInsets.all(Tk.s3),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(
            child: Row(children: [
              Flexible(child: Text('${doc['number'] ?? ''}', textDirection: TextDirection.ltr, maxLines: 1, overflow: TextOverflow.ellipsis, style: flowText(Tk.t2xs, w: FontWeight.w700, color: Palette.accent, letter: -0.02))),
            ]),
          ),
          FlowBadge(t(status), tone: statusTone(status)),
        ]),
        const SizedBox(height: Tk.s1),
        Text('${doc['summary']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.text, height: 1.35)),
        if (total != null && total > 0) ...[
          const SizedBox(height: Tk.s2),
          _StageStrip(step: step?.toInt(), total: total.toInt()),
        ],
        if (amount != null || step != null) ...[
          const SizedBox(height: Tk.s2),
          Row(children: [
            if (amount != null)
              Text(Strings.ltr(formatMoney(amount, currency)), textDirection: TextDirection.ltr, style: flowText(Tk.t2xs, w: FontWeight.w600, color: Palette.muted)),
            const Spacer(),
            if (step != null && total != null)
              Text(Strings.ltr('$step/$total'), textDirection: TextDirection.ltr, style: flowText(Tk.t2xs, w: FontWeight.w600, color: Palette.subtle)),
          ]),
        ],
      ]),
    );
  }
}
