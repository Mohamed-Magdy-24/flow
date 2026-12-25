part of '../messages_screens.dart';

class _ThreadViewState extends State<_ThreadView> {
  final _text = TextEditingController();

  Future<void> _send() async {
    if (await context.read<ThreadCubit>().send(_text.text)) _text.clear();
  }

  @override
  Widget build(BuildContext context) => BlocBuilder<ThreadCubit, ThreadState>(
    builder: (context, state) => _page(context, state),
  );

  Widget _page(BuildContext context, ThreadState state) {
    final t = context.watch<LocaleCubit>().state;
    final data = state.data;
    final me = data is ResourceLoaded<ThreadData> ? data.data.myId : null;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => Navigator.of(context).pop(),
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(left: Tk.s2, right: Tk.s2),
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: (MediaQuery.sizeOf(context).width * 0.55).clamp(
                  96.0,
                  320.0,
                ),
              ),
              child: Text(
                widget.peer,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: flowText(Tk.tMd, w: FontWeight.w600),
              ),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: Builder(
              builder: (context) {
                if (data is ResourceLoading<ThreadData>) {
                  return const Center(child: FlowLoading(size: 64));
                }
                if (data is ResourceFailed<ThreadData>) {
                  return Center(
                    child: Text(
                      data.failure.sentence(t),
                      style: flowText(Tk.tSm, color: Palette.muted),
                    ),
                  );
                }
                final items =
                    (data as ResourceLoaded<ThreadData>).data.messages;
                if (items.isEmpty) {
                  return Center(
                    child: Text(
                      t('noMessages'),
                      style: flowText(Tk.tSm, color: Palette.muted),
                    ),
                  );
                }
                return ListView(
                  padding: const EdgeInsets.all(Tk.s4),
                  children: [
                    for (final m in items)
                      Align(
                        alignment: m['sender_id'] == me
                            ? AlignmentDirectional.centerEnd
                            : AlignmentDirectional.centerStart,
                        child: Container(
                          margin: const EdgeInsets.only(bottom: Tk.s2),
                          padding: const EdgeInsets.symmetric(
                            horizontal: Tk.s3,
                            vertical: Tk.s2,
                          ),
                          constraints: BoxConstraints(
                            maxWidth: (MediaQuery.sizeOf(context).width * 0.82)
                                .clamp(0.0, 560.0),
                          ),
                          decoration: BoxDecoration(
                            color: m['sender_id'] == me
                                ? Palette.inverseBg
                                : Palette.surface,
                            borderRadius: BorderRadius.circular(Tk.rMd),
                            border: Border.all(color: Palette.border),
                          ),
                          child: Text(
                            '${m['body']}',
                            style: flowText(
                              Tk.tSm,
                              color: m['sender_id'] == me
                                  ? Palette.inverseText
                                  : Palette.text,
                              height: 1.5,
                            ),
                          ),
                        ),
                      ),
                  ],
                );
              },
            ),
          ),
          if (state.failure != null)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
              child: Text(
                t(state.failure!.messageKey),
                style: flowText(Tk.tSm, color: Palette.danger),
              ),
            ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.all(Tk.s3),
              child: Row(
                children: [
                  Expanded(
                    child: FlowField(
                      label: t('composer'),
                      controller: _text,
                      rtlAware: true,
                      onSubmitted: (_) => _send(),
                    ),
                  ),
                  const SizedBox(width: Tk.s2),
                  RoundIconButton(
                    icon: LucideIcons.send,
                    tooltip: t('send'),
                    onPressed: _send,
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
