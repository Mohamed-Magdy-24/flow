part of '../home_screen.dart';

extension _HomeBodyParts2 on _HomeBody {
  Widget _page(BuildContext context, ResourceState<HomeSummary> state) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<HomeCubit>();
    final hour = (screen.now ?? DateTime.now)().hour;
    final greeting = hour < 12
        ? t('home.morning')
        : hour < 18
        ? t('home.afternoon')
        : t('home.evening');
    final first = '${me?['fullName'] ?? ''}'.split(' ').first;
    final d = state is ResourceLoaded<HomeSummary> ? state.data : null;
    final dash = d?.dashboard;
    final byMonth = d?.byMonth ?? const <Map<String, dynamic>>[];
    final pending = d?.pendingByStage ?? const <Map<String, dynamic>>[];
    final submitted = d?.submitted;
    final returnedPct = d?.returnedPercent;
    final thisMonth = d?.thisMonth;
    final delta = d?.monthDelta;
    final pendingTotal = d?.pendingTotal;
    final maxCount = d?.maxPending ?? 1;
    // Without this the page printed the greeting and then "0 waiting" over numbers it never got.
    if (state is ResourceFailed<HomeSummary>) {
      return _homeBodyPagePartSection5(
        context,
        cubit,
        first,
        greeting,
        state,
        t,
      );
    }
    {
      return FlowRefreshIndicator(
        onRefresh: cubit.reload,
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.fromLTRB(
            context.pagePad,
            Tk.s5,
            context.pagePad,
            Tk.s8,
          ),
          children: [
            if (sites.length > 1) ...[
              DropdownButton<String?>(
                isExpanded: true,
                value: cubit.activeSite,
                hint: Text(t('factory')),
                items: [
                  DropdownMenuItem(value: null, child: Text(t('allFactories'))),
                  for (final si in sites)
                    DropdownMenuItem(
                      value: '${si['id']}',
                      child: Text('${si['code'] ?? si['nameEn']}'),
                    ),
                ],
                onChanged: (v) {
                  cubit.activeSite = v;
                  screen.onSite?.call();
                },
              ),
              const SizedBox(height: Tk.s3),
            ],
            PageIn(
              child: Text(
                '$greeting${t.isAr ? '، ' : ', '}${Strings.iso(first)}',
                style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2),
              ),
            ),
            if (d != null && approver) ...[
              const SizedBox(height: Tk.s2),
              PageIn(
                child: Text(
                  t('home.subtitle')
                      .replaceAll('{awaiting}', '${d.awaiting}')
                      .replaceAll('{mine}', '${d.review + d.returned}'),
                  style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                ),
              ),
            ],
            const SizedBox(height: Tk.s4),
            if (approver) _homeBodyPagePartSection3(d, t),
            if (dash != null) ...[
              const SizedBox(height: Tk.s4),
              PageIn(
                child: Container(
                  padding: const EdgeInsets.all(Tk.s5),
                  decoration: BoxDecoration(
                    color: Palette.heroBg,
                    border: Border.all(color: Palette.heroBorder),
                    borderRadius: BorderRadius.circular(Tk.rLg),
                  ),
                  child: _homeBodyPagePartSection7(
                    byMonth,
                    context,
                    delta,
                    pendingTotal,
                    returnedPct,
                    submitted,
                    t,
                    thisMonth,
                  ),
                ),
              ),
              const SizedBox(height: Tk.s4),
              _homeBodyPagePartSection2(
                maxCount,
                pending,
                pendingTotal,
                returnedPct,
                submitted,
                t,
              ),
            ],
            const SizedBox(height: Tk.s4),
            _homeBodyPagePartSection4(d, t),
            const SizedBox(height: Tk.s4),
            _homeBodyPagePartSection1(d, state, t),
          ],
        ),
      );
    }
  }
}
