part of '../shell_screen.dart';

extension _ShellViewStateParts2 on _ShellViewState {
  Widget _page(BuildContext context, ShellState state) {
    final t = context.watch<LocaleCubit>().state;
    final counts = state.counts;
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkGuideBadge());
    return Scaffold(
      key: _scaffold,
      drawer: _drawer(t, state),
      appBar: _shellViewStatePagePartSection6(counts, t),
      body: FlowContent(
        child: _current == ShellView.home
            ? HomeView(
                key: ValueKey('${_me != null}-${_cubit.activeSite}'),
                now: widget.now,
                me: _me,
                approver: _approver,
                sites: _sites,
                onSite: () => _updateState(() {}),
                onOpenDoc: _openDoc,
                onGo: (v) => _open(switch (v) {
                  'approvals' => ShellView.approvals,
                  _ => ShellView.mine,
                }),
              )
            : Builder(
                builder: (context) {
                  final listState = state.items;
                  if (listState
                      is ResourceLoading<List<Map<String, dynamic>>>) {
                    return ListView(
                      padding: EdgeInsets.all(context.pagePad),
                      children: [
                        const Padding(
                          padding: EdgeInsets.only(bottom: Tk.s3),
                          child: FlowCard(
                            child: Center(child: FlowLoading(size: 64)),
                          ),
                        ),
                      ],
                    );
                  }
                  if (listState is ResourceFailed<List<Map<String, dynamic>>>) {
                    return Padding(
                      padding: EdgeInsets.all(context.pagePad),
                      child: FlowFailed(
                        message: listState.failure.sentence(t),
                        onRetry: _reload,
                        retryLabel: t('retry'),
                      ),
                    );
                  }
                  final items =
                      (listState as ResourceLoaded<List<Map<String, dynamic>>>)
                          .data;
                  final isNotes = _current == ShellView.notifications;
                  return FlowRefreshIndicator(
                    onRefresh: _cubit.reload,
                    child: ListView(
                      physics: const AlwaysScrollableScrollPhysics(),
                      padding: EdgeInsets.fromLTRB(
                        context.pagePad,
                        Tk.s5,
                        context.pagePad,
                        Tk.s8,
                      ),
                      children: [
                        PageIn(
                          child: Padding(
                            padding: const EdgeInsets.only(bottom: Tk.s4),
                            child: Text(
                              _title(t),
                              style: flowText(
                                Tk.tDisplay,
                                w: FontWeight.w600,
                                height: 1.15,
                                letter: -0.68,
                              ),
                            ),
                          ),
                        ),
                        if (_sites.length > 1 &&
                            (_current == ShellView.mine ||
                                _current == ShellView.all ||
                                _current == ShellView.approvals))
                          _shellViewStatePagePartSection3(t),
                        if (_current == ShellView.mine ||
                            _current == ShellView.all) ...[
                          PageIn(
                            child: Padding(
                              padding: const EdgeInsets.only(bottom: Tk.s3),
                              child: FlowField(
                                label: t('search'),
                                controller: _search,
                                rtlAware: true,
                                onSubmitted: _cubit.search,
                              ),
                            ),
                          ),
                          _shellViewStatePagePartSection1(t),
                          _shellViewStatePagePartSection5(t),
                          _shellViewStatePagePartSection4(context, t),
                        ],
                        if (isNotes &&
                            _me?['effective']?['communication.announce'] ==
                                true)
                          PageIn(
                            child: Padding(
                              padding: const EdgeInsets.only(bottom: Tk.s3),
                              child: Align(
                                alignment: AlignmentDirectional.centerStart,
                                child: FilledButton.icon(
                                  onPressed: () => announceSheet(context),
                                  icon: const Icon(
                                    LucideIcons.megaphone,
                                    size: 16,
                                  ),
                                  label: Text(t('g.announce')),
                                ),
                              ),
                            ),
                          ),
                        if (_current == ShellView.messages)
                          PageIn(
                            child: Padding(
                              padding: const EdgeInsets.only(bottom: Tk.s3),
                              child: Align(
                                alignment: AlignmentDirectional.centerStart,
                                child: FilledButton(
                                  onPressed: () => startConversation(
                                    context,
                                    onDone: _reload,
                                  ),
                                  child: Text(t('newConv')),
                                ),
                              ),
                            ),
                          ),
                        if (isNotes && items.any((n) => n['readAt'] == null))
                          PageIn(
                            child: Padding(
                              padding: const EdgeInsets.only(bottom: Tk.s3),
                              child: Align(
                                alignment: AlignmentDirectional.centerStart,
                                child: TextButton(
                                  onPressed: _cubit.markAllRead,
                                  child: Text(t('notifMarkAll')),
                                ),
                              ),
                            ),
                          ),
                        if (items.isEmpty)
                          PageIn(
                            child: FlowEmpty(
                              isNotes
                                  ? t('notifEmpty')
                                  : _current == ShellView.messages
                                  ? t('inboxEmpty')
                                  : t('empty'),
                            ),
                          ),
                        for (final raw in items)
                          _shellViewStatePagePartSection2(
                            context,
                            isNotes,
                            raw,
                            t,
                          ),
                      ],
                    ),
                  );
                },
              ),
      ),
    );
  }
}
