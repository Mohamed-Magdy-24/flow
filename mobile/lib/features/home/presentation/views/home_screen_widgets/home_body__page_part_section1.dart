part of '../home_screen.dart';

extension _HomeBodyParts2Section1 on _HomeBody {
  Widget _homeBodyPagePartSection1(HomeSummary? d, ResourceState<HomeSummary> state, Strings t) {
    return PageIn(
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    t('home.recent'),
                    style: flowText(Tk.tMd, w: FontWeight.w600),
                  ),
                ),
                GestureDetector(
                  onTap: () => onGo('mine'),
                  child: Text(
                    t('home.viewAll'),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              ],
            ),
            const SizedBox(height: Tk.s3),
            if (state is ResourceLoading<HomeSummary>)
              FlowLoadingView(size: 64),
            if (d != null && d.recent.isEmpty)
              Text(
                t('home.recentEmpty'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            for (final raw in d?.recent ?? const [])
              GestureDetector(
                behavior: HitTestBehavior.opaque,
                onTap: () =>
                    onOpenDoc(PayloadDto.fromDynamic(raw)['id'] as String),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: Tk.s2),
                  child: Row(
                    children: [
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '${raw.value('summary')}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: flowText(Tk.tSm, w: FontWeight.w600),
                            ),
                            Text(
                              '${raw.value('number') ?? t('${raw.value('status')}')}',
                              textDirection: TextDirection.ltr,
                              style: flowText(Tk.tXs, color: Palette.muted),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: Tk.s2),
                      FlowBadge(
                        t('${raw.value('status')}'),
                        tone: statusTone('${raw.value('status')}'),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
