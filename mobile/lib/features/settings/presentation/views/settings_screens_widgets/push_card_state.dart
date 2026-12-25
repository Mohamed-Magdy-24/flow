part of '../settings_screens.dart';

class _PushCardState extends State<_PushCard> {
  bool _testing = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<PushService>().refresh();
    });
  }

  Future<void> _test(PushService push) async {
    final notice = context.read<NoticeCubit>();
    setState(() => _testing = true);
    try {
      await push.sendTest();
      notice.show('push.testSent');
    } catch (e) {
      notice.fail(e);
    } finally {
      if (mounted) setState(() => _testing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final push = context.read<PushService>();
    return ValueListenableBuilder<PushState>(
      valueListenable: push.state,
      builder: (context, state, _) {
        final on =
            state.phase == PushPhase.enabled ||
            state.phase == PushPhase.serverNotConfigured ||
            state.phase == PushPhase.permissionDenied;
        return FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      t('push.title'),
                      style: flowText(Tk.tMd, w: FontWeight.w600),
                    ),
                  ),
                  Switch(
                    value: on,
                    onChanged: state.busy
                        ? null
                        : (value) =>
                              value ? push.enable(t.code) : push.disable(),
                  ),
                ],
              ),
              Text(
                t('push.body'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                t('push.status.${state.phase.name}'),
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
              ),
              if (state.phase == PushPhase.enabled) ...[
                const SizedBox(height: Tk.s3),
                Align(
                  alignment: AlignmentDirectional.centerStart,
                  child: OutlinedButton.icon(
                    onPressed: _testing ? null : () => _test(push),
                    icon: const Icon(LucideIcons.send, size: 16),
                    label: Text(t('push.test')),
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
