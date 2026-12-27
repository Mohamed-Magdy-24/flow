part of '../portal_screen.dart';

extension _PortalViewStateParts2 on _PortalViewState {
  Widget _buildImpl(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => context.safePop<Object?>(),
        ),
      ),
      body: BlocSelector<PortalCubit, ResourceState<PayloadDto>, ResourceState<PayloadDto>>(selector: (state) => state, builder: (context, state) {
          final connections = state is ResourceLoaded<PayloadDto>
              ? state.data.list('items')
              : const <PayloadDto>[];
          if (_connectionId == null && connections.isNotEmpty) {
            _connectionId = '${connections.first.value('id')}';
            WidgetsBinding.instance.addPostFrameCallback((_) => _loadPapers());
          }
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              Text(
                t('portal.title'),
                style: flowText(
                  Tk.tDisplay,
                  w: FontWeight.w600,
                  height: 1.15,
                  letter: -0.68,
                ),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                t('portal.subtitle'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                t('portal.liveNote'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s4),
              _portalViewStateBuildImplPartSection2(_isMounted, context, t),
              const SizedBox(height: Tk.s4),
              if (state is ResourceLoading<PayloadDto>)
                FlowLoadingView(size: 64, inCard: true)
              else if (state is ResourceFailed<PayloadDto>)
                FlowCard(
                  child: Text(
                    state.failure.sentence(t),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                )
              else if (connections.isEmpty)
                FlowEmpty(t('portal.noConnections'))
              else ...[
                DropdownButton<String>(
                  isExpanded: true,
                  value: _connectionId,
                  hint: Text(t('portal.selectConnection')),
                  items: [
                    for (final c in connections)
                      DropdownMenuItem(
                        value: '${c.value('id')}',
                        child: Text(
                          '${c.value('companyName') ?? c.value('username')} · ${c.value('taxRegistrationNo') ?? ''}',
                        ),
                      ),
                  ],
                  onChanged: (v) {
                    _updateState(() => _connectionId = v);
                    _loadPapers();
                  },
                ),
                FlowField(
                  label: t('portal.search'),
                  controller: _q,
                  rtlAware: true,
                  onSubmitted: (_) => _loadPapers(),
                ),
                FlowField(
                  label: t('portal.type'),
                  controller: _type,
                  rtlAware: true,
                  onSubmitted: (_) => _loadPapers(),
                ),
                Wrap(
                  spacing: Tk.s2,
                  children: [
                    OutlinedButton(
                      onPressed: () => _pickDate(true),
                      child: Text(
                        '${t('portal.from')}${_from == null ? '' : ' $_from'}',
                      ),
                    ),
                    OutlinedButton(
                      onPressed: () => _pickDate(false),
                      child: Text(
                        '${t('portal.to')}${_to == null ? '' : ' $_to'}',
                      ),
                    ),
                    OutlinedButton(
                      onPressed: () async {
                        final id = _connectionId;
                        if (id == null) return;
                        await context.read<PortalCubit>().disconnect(id);
                        if (_isMounted) {
                          _updateState(() {
                            _connectionId = null;
                            _papers = const [];
                            _papersLoaded = false;
                          });
                        }
                      },
                      child: Text(t('portal.disconnect')),
                    ),
                  ],
                ),
                const SizedBox(height: Tk.s4),
                if (_papersLoaded && _papers.isEmpty)
                  FlowEmpty(t('portal.empty'))
                else
                  for (final paper in _papers)
                    _portalViewStateBuildImplPartSection1(paper, t),
              ],
            ],
          );
        },
      ),
    );
  }
}
