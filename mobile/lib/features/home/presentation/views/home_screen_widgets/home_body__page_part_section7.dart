part of '../home_screen.dart';

extension _HomeBodyParts2Section7 on _HomeBody {
  Widget _homeBodyPagePartSection7(
    List<PayloadDto> byMonth,
    BuildContext context,
    dynamic delta,
    dynamic pendingTotal,
    dynamic returnedPct,
    dynamic submitted,
    Strings t,
    dynamic thisMonth,
  ) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('home.throughput').toUpperCase(),
          style: flowText(
            Tk.t2xs,
            w: FontWeight.w700,
            color: Palette.heroMuted,
            letter: Tk.trackLabel,
          ),
        ),
        const SizedBox(height: Tk.s1),
        _homeBodyPagePartSection6(submitted, t, thisMonth),
        if (delta != null)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s2),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
              decoration: BoxDecoration(
                color: Tk.tint(Palette.heroText, 0.12),
                borderRadius: BorderRadius.circular(Tk.rXs),
              ),
              child: Text(
                '${(delta as num) >= 0 ? '+' : '-'}${delta.abs()}% ${t('home.vsLastMonth')}',
                textDirection: TextDirection.ltr,
                style: flowText(
                  Tk.t2xs,
                  w: FontWeight.w700,
                  color: Palette.heroText,
                ),
              ),
            ),
          ),
        const SizedBox(height: Tk.s4),
        Row(
          children: [
            _Kpi('$pendingTotal', t('home.pendingNow')),
            if (returnedPct != null)
              _Kpi('$returnedPct%', t('home.returnedRate')),
            if (thisMonth?['approved'] case final num count)
              _Kpi('$count', t('home.approvedMonth')),
          ],
        ),
        // A line needs a history to draw. One month of data, or a run of empty months,
        // is a straight diagonal that means nothing, so nothing is drawn instead.
        if (byMonth.where((PayloadDto m) => (m.number('submitted')!) > 0).length > 1) ...[
          const SizedBox(height: Tk.s4),
          SizedBox(
            height: (MediaQuery.sizeOf(context).width * 0.25).clamp(
              72.0,
              150.0,
            ),
            width: double.infinity,
            child: CustomPaint(
              painter: _LinePainter(
                [for (final m in byMonth) (m.number('submitted')!).toDouble()],
                [for (final m in byMonth) (m.number('approved')!).toDouble()],
              ),
            ),
          ),
        ],
      ],
    );
  }
}
