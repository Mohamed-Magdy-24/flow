part of '../guide_screen.dart';

extension _GuideViewParts3 on _GuideView {
  Widget _newGrantsCard(Strings t, Set<String> fresh) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(LucideIcons.sparkles, size: 18, color: Palette.accent),
            const SizedBox(width: Tk.s2),
            Text(
              t('guide.newTitle'),
              style: flowText(Tk.tMd, w: FontWeight.w600),
            ),
          ],
        ),
        const SizedBox(height: Tk.s2),
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            for (final grant in fresh)
              FlowBadge(
                grant.startsWith('role:')
                    ? t(
                        'guide.newRole',
                      ).replaceAll('{name}', t('roles.${grant.substring(5)}'))
                    : t('guide.newCapability'),
                tone: Tone.success,
              ),
          ],
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t('guide.newBody'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
      ],
    ),
  );
}
