part of '../home_screen.dart';

extension _HomeBodyParts2Section2 on _HomeBody {
  Widget _homeBodyPagePartSection2(
    dynamic maxCount,
    dynamic pending,
    dynamic pendingTotal,
    dynamic returnedPct,
    dynamic submitted,
    Strings t,
  ) {
    return PageIn(
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CardTitle(t('home.stageMix'), icon: LucideIcons.chartBar),
            Text(
              t('home.stageMixSub').replaceAll('{total}', '$pendingTotal'),
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s3),
            if ((pending.isEmpty as bool))
              Text(
                t('home.noPending'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            for (final s in (pending as List<PayloadDto>))
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            '${t('home.stage').replaceAll('{n}', '${s.value('stepNo')}')}  ·  ${t('roles.${s.value('roleCode')}') == 'roles.${s.value('roleCode')}' ? Strings.iso('${s.value('roleCode')}') : t('roles.${s.value('roleCode')}')}',
                            style: flowText(Tk.tSm, color: Palette.muted),
                          ),
                        ),
                        Text(
                          '${s.value('count')}',
                          textDirection: TextDirection.ltr,
                          style: flowText(
                            Tk.tSm,
                            w: FontWeight.w700,
                            color: Palette.text,
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    ClipRRect(
                      borderRadius: BorderRadius.circular(Tk.rXs),
                      child: LinearProgressIndicator(
                        value: (s.number('count')!) / (maxCount as num),
                        minHeight: 4,
                        backgroundColor: Palette.surfaceMuted,
                        color: Palette.accent,
                      ),
                    ),
                  ],
                ),
              ),
            if (submitted != null && (submitted as num) > 0 && returnedPct != null)
              Text(
                t('home.cleanRate').replaceAll('{pct}', '${100 - (returnedPct as num)}'),
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
              ),
          ],
        ),
      ),
    );
  }
}
