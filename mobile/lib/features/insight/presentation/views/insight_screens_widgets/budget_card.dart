part of '../insight_screens.dart';

class _BudgetCard extends StatelessWidget {
  const _BudgetCard({required this.t, required this.line});
  final Strings t;
  final PayloadDto line;

  @override
  Widget build(BuildContext context) {
    final currency = '${line.value('currency') ?? 'EGP'}';
    final allocated = line.number('allocated') ?? 0;
    final remaining = line.number('remaining') ?? 0;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          _name(t, line, 'type'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        const SizedBox(height: Tk.s1),
        Text(
          _name(t, line, 'department'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s3),
        Row(
          children: [
            Expanded(
              child: _figure(
                t,
                t('budgetsAllocated'),
                allocated == 0
                    ? t('budgetsNotSet')
                    : _money(t, allocated, currency),
              ),
            ),
            Expanded(
              child: _figure(
                t,
                t('budgetsSpent'),
                _money(t, line.value('spent'), currency),
              ),
            ),
          ],
        ),
        const SizedBox(height: Tk.s2),
        Row(
          children: [
            Expanded(
              child: _figure(
                t,
                t('budgetsConsumed'),
                _money(t, line.value('consumed'), currency),
              ),
            ),
            // Red means one thing: an allocation exists and the money has gone past it. Nothing allocated
            // is an absence, not a warning, and it must not read as an overspend.
            Expanded(
              child: _figure(
                t,
                t('budgetsRemaining'),
                allocated == 0
                    ? t('budgetsNotSet')
                    : _money(t, remaining, currency),
                danger: allocated > 0 && remaining < 0,
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _figure(
    Strings t,
    String label,
    String value, {
    bool danger = false,
  }) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
      const SizedBox(height: Tk.s1),
      Text(
        value,
        style: flowText(
          Tk.tSm,
          w: FontWeight.w600,
          color: danger ? Palette.danger : Palette.text,
        ),
      ),
    ],
  );
}
