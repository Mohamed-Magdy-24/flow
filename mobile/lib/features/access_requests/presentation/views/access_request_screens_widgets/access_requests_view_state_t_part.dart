// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../access_request_screens.dart';

extension _AccessRequestsViewStateParts1 on _AccessRequestsViewState {
  Strings get t => context.read<LocaleCubit>().state;

  Future<void> _reject(Map<String, dynamic> r) async {
    final note = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        backgroundColor: Palette.surface,
        title: Text(
          t('req.rejectTitle'),
          style: flowText(Tk.tLg, w: FontWeight.w600),
        ),
        content: SingleChildScrollView(
          child: FlowField(
            label: t('req.note'),
            controller: note,
            rtlAware: true,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: Text(t('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: Text(t('req.reject')),
          ),
        ],
      ),
    );
    if (ok == true && _isMounted) {
      context.read<AccessRequestsCubit>().decide(
        '${r['id']}',
        'reject',
        note.text.trim().isEmpty ? {} : {'note': note.text.trim()},
        'settings.saved',
      );
    }
  }

  Future<void> _edit(Map<String, dynamic> r, AccessOptions opts) async {
    final cubit = context.read<AccessRequestsCubit>();
    final ok = await showModalBottomSheet<Map<String, dynamic>>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) =>
          _EditGrantSheet(request: r, opts: opts, canRoles: _canRoles),
    );
    if (ok != null) cubit.decide('${r['id']}', 'approve', ok, 'settings.saved');
  }

  Widget _buildImpl(BuildContext context) {
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body: BlocBuilder<AccessRequestsCubit, ResourceState<ApprovalInbox>>(
        builder: (context, state) {
          if (state is ResourceFailed<ApprovalInbox>) {
            return Center(
              child: Text(
                state.failure.sentence(t),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            );
          }
          if (state is! ResourceLoaded<ApprovalInbox>) {
            return const Center(child: FlowLoading(size: 64));
          }
          final items = state.data.items;
          final opts = state.data.options;
          _canRoles = state.data.canGrantRoles;
          if (items.isEmpty) {
            return Center(
              child: Text(
                t('req.empty'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            );
          }
          final pend = items.where((x) => x['status'] == 'pending').toList();
          final hist = items.where((x) => x['status'] != 'pending').toList();
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                t('req.title'),
                style: flowText(
                  Tk.tDisplay,
                  w: FontWeight.w600,
                  height: 1.15,
                  letter: -0.68,
                ),
              ),
              Text(
                t('req.subtitle'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s3),
              for (final r in pend) _pendingCard(r, opts),
              if (hist.isNotEmpty) ...[
                Padding(
                  padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2),
                  child: Text(
                    t('req.history'),
                    style: flowText(
                      Tk.tSm,
                      w: FontWeight.w600,
                      color: Palette.muted,
                    ),
                  ),
                ),
                for (final r in hist)
                  FlowCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                '${(r['requester'] as Map?)?['fullName'] ?? ''}',
                                style: flowText(Tk.tSm, w: FontWeight.w600),
                              ),
                            ),
                            _StatusBadge(t: t, status: '${r['status']}'),
                          ],
                        ),
                        const SizedBox(height: Tk.s2),
                        _badges(t, _askedLabels(t, opts, r)),
                        if (r['decisionNote'] != null)
                          Padding(
                            padding: const EdgeInsets.only(top: Tk.s2),
                            child: Text(
                              '${r['decisionNote']}',
                              style: flowText(Tk.tXs, color: Palette.muted),
                            ),
                          ),
                        if (r['decidedByName'] != null)
                          Padding(
                            padding: const EdgeInsets.only(top: Tk.s1),
                            child: Text(
                              t(
                                'req.decidedBy',
                              ).replaceAll('{name}', '${r['decidedByName']}'),
                              style: flowText(Tk.tXs, color: Palette.subtle),
                            ),
                          ),
                      ],
                    ),
                  ),
              ],
            ],
          );
        },
      ),
    );
  }
}
