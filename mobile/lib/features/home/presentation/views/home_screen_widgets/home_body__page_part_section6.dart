part of '../home_screen.dart';

extension _HomeBodyParts2Section6 on _HomeBody {
  Widget _homeBodyPagePartSection6(
    dynamic submitted,
    String Function(String) t,
    dynamic thisMonth,
  ) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        if (thisMonth?['submitted'] case final num count)
          Text(
            '$count',
            textDirection: TextDirection.ltr,
            style: flowText(
              Tk.tHero,
              w: FontWeight.w700,
              color: Palette.heroText,
              height: 1.0,
              letter: -0.03,
            ),
          ),
        const SizedBox(width: Tk.s2),
        Padding(
          padding: const EdgeInsets.only(bottom: 4),
          child: Text(
            t('home.thisMonth'),
            style: flowText(Tk.tXs, color: Palette.heroMuted),
          ),
        ),
      ],
    );
  }
}
