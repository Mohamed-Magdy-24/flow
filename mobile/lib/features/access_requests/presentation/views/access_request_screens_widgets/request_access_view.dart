part of '../access_request_screens.dart';

class _RequestAccessView extends StatelessWidget {
  const _RequestAccessView({required this.me});
  final PayloadDto me;

  Future<void> _ask(BuildContext context, AccessOptions opts) async {
    final cubit = context.read<RequestAccessCubit>();
    final sent = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => _AskSheet(opts: opts, me: me),
    );
    if (sent == true) cubit.sent();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<RequestAccessCubit>();
    return BlocSelector<RequestAccessCubit, ResourceState<MyRequests>, ResourceState<MyRequests>>(selector: (state) => state, builder: (context, state) {
        final data = state is ResourceLoaded<MyRequests> ? state.data : null;
        final items = data?.items ?? const <PayloadDto>[];
        final opts = data?.options;
        final pend = items.where((x) => x.value('status') == 'pending').firstOrNull;
        final hist = items.where((x) => x.value('status') != 'pending').take(5);
        return FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                t('req.requestTitle'),
                style: flowText(Tk.tMd, w: FontWeight.w600),
              ),
              const SizedBox(height: Tk.s3),
              if (pend != null) ...[
                _badges(t, _askedLabels(t, opts, pend)),
                const SizedBox(height: Tk.s2),
                Text(
                  '${pend.value('reason') ?? ''}',
                  style: flowText(Tk.tXs, color: Palette.muted, height: 1.4),
                ),
                const SizedBox(height: Tk.s2),
                Row(
                  children: [
                    FlowBadge(t('req.pending'), tone: Tone.warning),
                    const Spacer(),
                    TextButton(
                      onPressed: () => cubit.cancel('${pend.value('id')}'),
                      child: Text(t('req.cancel')),
                    ),
                  ],
                ),
              ] else
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: OutlinedButton(
                    onPressed: opts == null ? null : () => _ask(context, opts),
                    child: Text(t('req.request')),
                  ),
                ),
              if (hist.isNotEmpty) ...[
                const SizedBox(height: Tk.s3),
                Text(
                  t('req.history'),
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
                for (final r in hist)
                  Padding(
                    padding: const EdgeInsets.only(top: Tk.s2),
                    child: Row(
                      children: [
                        _StatusBadge(t: t, status: '${r.value('status')}'),
                        const SizedBox(width: Tk.s2),
                        Expanded(
                          child: Text(
                            '${r.value('decisionNote') ?? (r.hasValue('decidedByName') ? t('req.decidedBy').replaceAll('{name}', '${r.value('decidedByName')}') : '')}',
                            style: flowText(Tk.tXs, color: Palette.muted),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                  ),
              ],
            ],
          ),
        );
      },
    );
  }
}
