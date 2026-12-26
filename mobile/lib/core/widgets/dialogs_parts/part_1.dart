part of '../dialogs.dart';

class MyActivityScreen extends StatelessWidget {
  const MyActivityScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ResourceCubit<List<PayloadDto>>(
      context.read<CollaborationRepository>().myActivity,
    ),
    child: const _MyActivityView(),
  );
}

/// The audit log's own words, resolved the way the settings log resolves them: an action or an entity
/// with a label reads as a sentence, and a code with none keeps the code rather than a blank. This screen
/// printed the code straight from the row, so an automation entry read `publish` on an Arabic page while
/// the same entry in settings read its sentence.
String _auditName(String Function(String) t, String prefix, String key) {
  if (key.isEmpty) return '';
  final v = t('$prefix.$key');
  return v == '$prefix.$key' ? key : v;
}

class _MyActivityView extends StatelessWidget {
  const _MyActivityView();
  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => Navigator.of(context).pop(),
        ),
      ),
      body:
          BlocBuilder<
            ResourceCubit<List<PayloadDto>>,
            ResourceState<List<PayloadDto>>
          >(
            builder: (context, state) {
              final rows = state is ResourceLoaded<List<PayloadDto>>
                  ? state.data
                  : const <PayloadDto>[];
              return ListView(
                padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
                children: [
                  Text(
                    t('g.activityTitle'),
                    style: flowText(
                      Tk.tDisplay,
                      w: FontWeight.w600,
                      height: 1.15,
                      letter: -0.68,
                    ),
                  ),
                  const SizedBox(height: Tk.s2),
                  Text(
                    t('g.activitySubtitle'),
                    style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                  ),
                  const SizedBox(height: Tk.s4),
                  if (state is ResourceLoading<List<PayloadDto>>)
                    const FlowCard(child: Center(child: FlowLoading(size: 64)))
                  else if (state is ResourceFailed<List<PayloadDto>>)
                    FlowCard(
                      child: Text(
                        state.failure.sentence(t),
                        style: flowText(Tk.tSm, color: Palette.muted),
                      ),
                    ),
                  for (final r in rows)
                    Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s2),
                      child: FlowCard(
                        padding: const EdgeInsets.all(Tk.s4),
                        child: Row(
                          children: [
                            Icon(
                              LucideIcons.history,
                              size: 16,
                              color: Palette.muted,
                            ),
                            const SizedBox(width: Tk.s3),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    _auditName(
                                      t.call,
                                      'audit.action',
                                      '${r['action']}',
                                    ),
                                    style: flowText(Tk.tSm, w: FontWeight.w600),
                                  ),
                                  Text(
                                    '${_auditName(t.call, 'audit.entity', '${r['entity'] ?? ''}')} · ${'${r['at']}'.split('T').first}',
                                    style: flowText(
                                      Tk.tXs,
                                      color: Palette.muted,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
    );
  }
}
