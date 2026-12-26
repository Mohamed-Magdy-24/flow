part of '../home_screen.dart';

extension _HomeBodyParts2Section3 on _HomeBody {
  Widget _homeBodyPagePartSection3(dynamic d, String Function(String) t) {
    return PageIn(
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: FilledButton(
          onPressed: () => onGo('approvals'),
          style: FilledButton.styleFrom(
            backgroundColor: Palette.accent,
            foregroundColor: Palette.accentInk,
            minimumSize: const Size(0, Tk.control),
            padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(Tk.rSm),
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                t('home.queue'),
                style: flowText(
                  Tk.tSm,
                  w: FontWeight.w700,
                  color: Palette.accentInk,
                ),
              ),
              if (d != null) ...[
                const SizedBox(width: Tk.s2),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6),
                  decoration: BoxDecoration(
                    color: Tk.tint(Palette.accentInk, 0.22),
                    borderRadius: BorderRadius.circular(Tk.rXs),
                  ),
                  child: Text(
                    '${d.awaiting}',
                    textDirection: TextDirection.ltr,
                    style: flowText(
                      Tk.t2xs,
                      w: FontWeight.w700,
                      color: Palette.accentInk,
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
