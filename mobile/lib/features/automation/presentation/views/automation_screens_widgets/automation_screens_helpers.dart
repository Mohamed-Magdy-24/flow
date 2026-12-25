part of '../automation_screens.dart';

PreferredSizeWidget _bar(Strings t, BuildContext context) => FlowTopBar(
  leading: RoundIconButton(
    icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
    tooltip: t('back'),
    onPressed: () => Navigator.of(context).pop(),
  ),
);

/// A closed set of statuses, so a badge always has a tone; anything unknown reads as neutral.
Tone _tone(String status) => switch (status) {
  'succeeded' || 'live' => Tone.success,
  'failed' || 'dead' => Tone.danger,
  'running' || 'waiting' || 'paused' => Tone.warning,
  _ => Tone.neutral,
};

/// A code as the catalogue's sentence. A code the catalogue does not know reads as a dash: the
/// screen never prints a machine's word for a person.
String _sentence(Strings t, String prefix, Object? code) {
  final value = '${code ?? ''}'.trim();
  if (value.isEmpty) return '—';
  final key = '$prefix.$value';
  final sentence = t(key);
  return sentence == key ? '—' : sentence;
}

String _when(Strings t, Object? iso) =>
    formatTimestamp('${iso ?? ''}', isAr: t.isAr);

/// One labelled fact on a card, the way the web's run page lists its meta.
Widget _fact(
  Strings t,
  String label,
  String value, {
  bool mono = false,
  bool ltr = false,
}) => Padding(
  padding: const EdgeInsets.only(bottom: Tk.s2),
  child: LayoutBuilder(
    builder: (context, box) => Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SizedBox(
          width: (box.maxWidth * 0.38).clamp(72.0, 150.0),
          child: Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
        ),
        const SizedBox(width: Tk.s2),
        Expanded(
          child: Text(
            value,
            textDirection: ltr ? TextDirection.ltr : null,
            style: mono
                ? flowMono(Tk.tXs, height: 1.45)
                : flowText(Tk.tXs, height: 1.45),
          ),
        ),
      ],
    ),
  ),
);
