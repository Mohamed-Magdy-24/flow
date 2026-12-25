part of '../integrations_screen.dart';

extension _IntegrationsScreenStateParts3 on _IntegrationsScreenState {
  Widget _buildImpl(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        actions: [
          LangPill(
            label: t('language'),
            onPressed: context.read<LocaleCubit>().toggle,
          ),
        ],
      ),
      body: _error != null
          ? ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: [
                FlowCard(
                  child: Text(
                    failureText(t, _error!),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              ],
            )
          : _items == null
          ? ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: const [
                FlowCard(child: Center(child: FlowLoading(size: 64))),
              ],
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                PageIn(
                  child: Text(
                    t('navIntegrations'),
                    style: flowText(
                      Tk.tDisplay,
                      w: FontWeight.w600,
                      height: 1.15,
                      letter: -0.68,
                    ),
                  ),
                ),
                const SizedBox(height: Tk.s2),
                PageIn(
                  child: Text(
                    t('integrations.phoneNote'),
                    style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                  ),
                ),
                const SizedBox(height: Tk.s4),
                if (_items!.isEmpty)
                  PageIn(
                    child: FlowCard(
                      child: Text(
                        t('integrations.empty'),
                        style: flowText(Tk.tSm, color: Palette.muted),
                      ),
                    ),
                  ),
                for (final c in _items!)
                  _integrationsScreenStateBuildImplPartSection1(c, t),
                const SizedBox(height: Tk.s2),
                PageIn(
                  child: Text(
                    t('integrations.log'),
                    style: flowText(Tk.tLg, w: FontWeight.w600),
                  ),
                ),
                const SizedBox(height: Tk.s2),
                PageIn(
                  child: Row(
                    children: [
                      Expanded(
                        child: FlowPicker(
                          label: t('integrations.direction'),
                          placeholder: t('common.all'),
                          value: _direction.isEmpty ? null : _direction,
                          options: () => {
                            '': t('common.all'),
                            'outbound': t('integrations.outbound'),
                            'inbound': t('integrations.inbound'),
                          },
                          onChanged: (v) {
                            _updateState(() => _direction = v);
                            _load();
                          },
                        ),
                      ),
                      const SizedBox(width: Tk.s3),
                      Expanded(
                        child: FlowPicker(
                          label: t('common.status'),
                          placeholder: t('common.all'),
                          value: _state.isEmpty ? null : _state,
                          options: () => {
                            '': t('common.all'),
                            'pending': t('integrations.stateKind.pending'),
                            'delivered': t('integrations.stateKind.delivered'),
                            'failed': t('integrations.stateKind.failed'),
                            'dead': t('integrations.stateKind.dead'),
                          },
                          onChanged: (v) {
                            _updateState(() => _state = v);
                            _load();
                          },
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: Tk.s4),
                if ((_calls ?? const []).isEmpty)
                  PageIn(
                    child: FlowCard(
                      child: Text(
                        t('integrations.noCalls'),
                        style: flowText(Tk.tSm, color: Palette.muted),
                      ),
                    ),
                  ),
                for (final call in _calls ?? const <JsonMap>[])
                  PageIn(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s2),
                      child: FlowCard(
                        padding: const EdgeInsets.all(Tk.s4),
                        onTap: () => _openCall(t, call),
                        child: Row(
                          children: [
                            Icon(
                              call['direction'] == 'inbound'
                                  ? LucideIcons.download
                                  : LucideIcons.upload,
                              size: 16,
                              color: Palette.muted,
                            ),
                            const SizedBox(width: Tk.s3),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    _eventLabel(t, call),
                                    style: flowText(Tk.tSm, w: FontWeight.w500),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                  Text(
                                    '${formatTimestamp('${call['createdAt']}', isAr: t.isAr)} · ${call['responseStatus'] ?? '-'} · ${call['latencyMs'] ?? '-'} ms',
                                    style: flowText(
                                      Tk.tXs,
                                      color: Palette.muted,
                                    ),
                                    textDirection: TextDirection.ltr,
                                  ),
                                ],
                              ),
                            ),
                            FlowBadge(
                              _stateLabel(t, call['state']),
                              tone: _stateTone(call['state']),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
              ],
            ),
    );
  }
}
