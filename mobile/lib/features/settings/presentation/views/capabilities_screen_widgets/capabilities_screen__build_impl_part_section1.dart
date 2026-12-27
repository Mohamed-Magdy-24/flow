part of '../capabilities_screen.dart';

extension _CapabilitiesScreenParts2Section1 on CapabilitiesScreen {
  Widget _capabilitiesScreenBuildImplPartSection1(
    CapabilitiesCubit cubit,
    CapabilitiesState state,
    Strings t,
  ) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(LucideIcons.factory, size: 16),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: Text(
                  t('capabilities.scope'),
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
            ],
          ),
          DropdownButton<String>(
            isExpanded: true,
            value: state.scope,
            items: [
              DropdownMenuItem(
                value: CapabilitiesCubit.global,
                child: Text(t('allFactories')),
              ),
              for (final si in state.sites)
                DropdownMenuItem(
                  value: '${si.value('id')}',
                  child: Text(
                    '${si.value('code')} · ${t.isAr ? si.value('nameAr') : si.value('nameEn')}',
                  ),
                ),
            ],
            onChanged: (v) => cubit.setScope(v ?? CapabilitiesCubit.global),
          ),
          const SizedBox(height: Tk.s3),
          Row(
            children: [
              const Icon(LucideIcons.clock, size: 16),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: Text(
                  t('capabilities.expiry'),
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
              ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          Wrap(
            spacing: Tk.s2,
            runSpacing: Tk.s2,
            children: [
              for (final d in CapabilitiesCubit.durations.keys)
                ChoiceChip(
                  label: Text(t('g.dur.$d')),
                  selected: state.dur == d,
                  onSelected: (_) => cubit.setDur(d),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
