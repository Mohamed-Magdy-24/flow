import 'dart:convert';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';

/// Automations on the phone, and the line the phone holds: it reads. A workflow is built, edited,
/// published, cancelled and replayed on the web, and every screen here says so instead of offering a
/// control that would only work on a desk.

PreferredSizeWidget _bar(Strings t, BuildContext context) => FlowTopBar(
      leading: RoundIconButton(
        icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
        tooltip: t('back'),
        onPressed: () => Navigator.of(context).pop(),
      ),
    );

/// A closed set of statuses, so a badge always has a tone; anything unknown reads as neutral.
Tone _tone(String status) => switch (status) {
      'succeeded' || 'live' => Tone.success,
      'failed' || 'dead' => Tone.danger,
      'running' || 'waiting' || 'paused' => Tone.warning,
      _ => Tone.neutral,
    };

/// A code as the catalogue's sentence. A code the catalogue does not know reads as a dash: the
/// screen never prints a machine's word for a person.
String _sentence(Strings t, String prefix, Object? code) {
  final value = '${code ?? ''}'.trim();
  if (value.isEmpty) return '—';
  final key = '$prefix.$value';
  final sentence = t(key);
  return sentence == key ? '—' : sentence;
}

String _when(Strings t, Object? iso) => formatTimestamp('${iso ?? ''}', isAr: t.isAr);

/// One labelled fact on a card, the way the web's run page lists its meta.
Widget _fact(Strings t, String label, String value, {bool mono = false, bool ltr = false}) => Padding(
      padding: const EdgeInsets.only(bottom: Tk.s2),
      child: LayoutBuilder(builder: (context, box) => Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        SizedBox(width: (box.maxWidth * 0.38).clamp(72.0, 150.0), child: Text(label, style: flowText(Tk.tXs, color: Palette.muted))),
        const SizedBox(width: Tk.s2),
        Expanded(
          child: Text(
            value,
            textDirection: ltr ? TextDirection.ltr : null,
            style: mono ? flowMono(Tk.tXs, height: 1.45) : flowText(Tk.tXs, height: 1.45),
          ),
        ),
      ])),
    );

class AutomationWorkflowsScreen extends StatelessWidget {
  const AutomationWorkflowsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => WorkflowsCubit(context.read<AutomationRepository>()),
        child: const _WorkflowsView(),
      );
}

class _WorkflowsView extends StatelessWidget {
  const _WorkflowsView();

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocBuilder<WorkflowsCubit, ResourceState<List<JsonMap>>>(
      builder: (context, state) {
        final rows = state is ResourceLoaded<List<JsonMap>> ? state.data : const <JsonMap>[];
        return Scaffold(
          appBar: _bar(t, context),
          body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('automationTitle'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('automationReadOnlyWorkflows'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            if (state is ResourceFailed<List<JsonMap>>) FlowCard(child: Text(t(state.failure.messageKey), style: flowText(Tk.tSm, color: Palette.muted))),
            if (state is! ResourceLoading<List<JsonMap>> && state is! ResourceFailed<List<JsonMap>> && rows.isEmpty)
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('automationWorkflowsEmpty'), style: flowText(Tk.tSm, w: FontWeight.w600)),
                const SizedBox(height: Tk.s2),
                Text(t('automationWorkflowsEmptyBody'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5)),
              ])),
            for (final w in rows) ...[
              FlowCard(child: _WorkflowCard(t: t, workflow: w)),
              const SizedBox(height: Tk.s3),
            ],
            if (state is ResourceLoading<List<JsonMap>>) const FlowCard(child: Center(child: FlowLoading(size: 64))),
          ]),
        );
      },
    );
  }
}

class _WorkflowCard extends StatelessWidget {
  const _WorkflowCard({required this.t, required this.workflow});
  final Strings t;
  final JsonMap workflow;

  @override
  Widget build(BuildContext context) {
    final status = '${workflow['status'] ?? ''}';
    final version = workflow['version'];
    final versionNo = version is Map ? '${version['versionNo'] ?? ''}'.trim() : '';
    final trigger = workflow['trigger'];
    final triggerType = trigger is Map ? trigger['type'] : null;
    final stats = workflow['stats'];
    final failed = stats is Map ? (stats['failed24h'] as num?)?.toInt() ?? 0 : 0;
    final dead = stats is Map ? (stats['deadSteps'] as num?)?.toInt() ?? 0 : 0;
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        Expanded(child: Text(automationName(t, workflow), style: flowText(Tk.tMd, w: FontWeight.w600))),
        FlowBadge(_sentence(t, 'automation.workflows.state', status), tone: _tone(status)),
      ]),
      const SizedBox(height: Tk.s2),
      Text(
        '${versionNo.isEmpty ? t('automationWorkflowsNeverPublished') : 'v$versionNo'} · ${triggerName(t, triggerType)}',
        style: flowText(Tk.tXs, color: Palette.muted),
      ),
      if (failed > 0 || dead > 0) ...[
        const SizedBox(height: Tk.s2),
        Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
          if (failed > 0) FlowBadge(t('automationWorkflowsFailedCount').replaceAll('{count}', '$failed'), tone: Tone.danger),
          if (dead > 0) FlowBadge(t('automationWorkflowsOverviewDead').replaceAll('{count}', '$dead'), tone: Tone.warning),
        ]),
      ],
    ]);
  }
}

class AutomationRunsScreen extends StatelessWidget {
  const AutomationRunsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => RunsCubit(context.read<AutomationRepository>()),
        child: const _RunsView(),
      );
}

class _RunsView extends StatelessWidget {
  const _RunsView();

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocBuilder<RunsCubit, ResourceState<RunsData>>(
      builder: (context, state) {
        final data = state is ResourceLoaded<RunsData> ? state.data : null;
        return Scaffold(
          appBar: _bar(t, context),
          body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('automationTabsRuns'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('automationRunsSubtitle'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            if (state is ResourceFailed<RunsData>) FlowCard(child: Text(t(state.failure.messageKey), style: flowText(Tk.tSm, color: Palette.muted))),
            if (state is ResourceLoading<RunsData>) const FlowCard(child: Center(child: FlowLoading(size: 64))),
            if (data != null && data.runs.isEmpty) FlowCard(child: Text(t('automationRunsEmpty'), style: flowText(Tk.tSm, color: Palette.muted))),
            for (final run in data?.runs ?? const <JsonMap>[]) ...[
              FlowCard(
                onTap: () => Navigator.of(context).push(flowRoute((_) => AutomationRunScreen(runId: '${run['id']}'))),
                child: _RunCard(t: t, run: run, workflow: data?.workflowOf(run)),
              ),
              const SizedBox(height: Tk.s3),
            ],
          ]),
        );
      },
    );
  }
}

class _RunCard extends StatelessWidget {
  const _RunCard({required this.t, required this.run, this.workflow});
  final Strings t;
  final JsonMap run;
  final JsonMap? workflow;

  @override
  Widget build(BuildContext context) {
    final status = '${run['status'] ?? ''}';
    final why = reasonSentence(t, run['reasonCode']);
    final paper = '${run['documentNumber'] ?? ''}'.trim();
    final name = workflow == null ? t('automationRunsWorkflowGone') : automationName(t, workflow!);
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      Row(children: [
        FlowBadge(_sentence(t, 'automation.runStatus', status), tone: _tone(status)),
        const Spacer(),
        Text(_when(t, run['startedAt'] ?? run['createdAt']), style: flowText(Tk.tXs, color: Palette.muted)),
      ]),
      const SizedBox(height: Tk.s2),
      Text(name, style: flowText(Tk.tMd, w: FontWeight.w600)),
      const SizedBox(height: Tk.s1),
      Text(
        [
          if (paper.isNotEmpty) Strings.ltr(paper),
          if ('${run['versionNo'] ?? ''}'.trim().isNotEmpty) 'v${run['versionNo']}',
          '${t('automationRunsColumnsTook')} ${durationLine(t, run)}',
        ].join(' · '),
        style: flowText(Tk.tXs, color: Palette.muted),
      ),
      if (why.isNotEmpty) ...[
        const SizedBox(height: Tk.s2),
        Text(why, style: flowText(Tk.tXs, color: Palette.danger, height: 1.4)),
      ],
    ]);
  }
}

class AutomationRunScreen extends StatelessWidget {
  const AutomationRunScreen({super.key, required this.runId});
  final String runId;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => RunDetailCubit(context.read<AutomationRepository>(), runId),
        child: const _RunView(),
      );
}

class _RunView extends StatelessWidget {
  const _RunView();

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocBuilder<RunDetailCubit, ResourceState<JsonMap>>(
      builder: (context, state) {
        final detail = state is ResourceLoaded<JsonMap> ? state.data : null;
        return Scaffold(
          appBar: _bar(t, context),
          body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('automationRunsDetailTitle'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('automationReadOnlyRuns'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            if (state is ResourceFailed<JsonMap>) FlowCard(child: Text(t(state.failure.messageKey), style: flowText(Tk.tSm, color: Palette.muted))),
            if (state is ResourceLoading<JsonMap>) const FlowCard(child: Center(child: FlowLoading(size: 64))),
            if (detail != null) ...[
              FlowCard(child: Text(verdictLine(t, detail), style: flowText(Tk.tSm, w: FontWeight.w600, height: 1.5))),
              const SizedBox(height: Tk.s3),
              _MetaCard(t: t, detail: detail),
              const SizedBox(height: Tk.s3),
              _EventCard(t: t, detail: detail),
              const SizedBox(height: Tk.s3),
              _Steps(t: t, detail: detail),
            ],
          ]),
        );
      },
    );
  }
}

class _MetaCard extends StatelessWidget {
  const _MetaCard({required this.t, required this.detail});
  final Strings t;
  final JsonMap detail;

  @override
  Widget build(BuildContext context) {
    final run = (detail['run'] as JsonMap?) ?? const <String, dynamic>{};
    final workflow = detail['workflow'] as JsonMap?;
    final version = detail['version'] as JsonMap?;
    final paper = detail['document'] as JsonMap?;
    final status = '${run['status'] ?? ''}';
    return FlowCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        CardTitle(t('automationRunsDetailTitle')),
        _fact(t, t('automationRunsColumnsWorkflow'), workflow == null ? t('automationRunsWorkflowGone') : automationName(t, workflow)),
        _fact(t, t('commonStatus'), _sentence(t, 'automation.runStatus', status)),
        _fact(t, t('automationWorkflowsVersion'), version == null ? '—' : 'v${version['versionNo']}'),
        _fact(
          t,
          t('automationRunsColumnsPaper'),
          paper == null ? '—' : Strings.ltr('${paper['number'] ?? t('automationRunsDraftPaper')}'),
          ltr: paper != null,
        ),
        _fact(t, t('automationRunsActsAs'), '${detail['actorName'] ?? '—'}'),
        _fact(t, t('automationRunsColumnsStarted'), _when(t, run['startedAt'] ?? run['createdAt'])),
        _fact(t, t('automationRunsColumnsTook'), durationLine(t, run)),
      ]),
    );
  }
}

class _EventCard extends StatelessWidget {
  const _EventCard({required this.t, required this.detail});
  final Strings t;
  final JsonMap detail;

  @override
  Widget build(BuildContext context) {
    final event = detail['event'] as JsonMap?;
    final payload = event?['payload'];
    final eventPayload = payload is Map && payload['event'] is Map && (payload['event'] as Map).isNotEmpty ? payload['event'] : (payload is Map ? payload['trigger'] : null);
    final body = payload is Map ? short(_json(eventPayload ?? const <String, dynamic>{})) : '—';
    return FlowCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        CardTitle('${t('automationRunsColumnsEvent')}${event == null ? '' : ' · ${_when(t, event['occurredAt'])}'}'),
        Text(
          event == null ? '—' : '${_sentence(t, 'automation.triggerKind', event['type'])}\n$body',
          textDirection: TextDirection.ltr,
          style: flowMono(Tk.tXs, height: 1.45),
        ),
      ]),
    );
  }
}

/// The payload as the engine stored it, so the reader sees the JSON rather than a description of it.
String _json(Object? value) {
  try {
    return jsonEncode(value);
  } catch (_) {
    return '$value';
  }
}

class _Steps extends StatelessWidget {
  const _Steps({required this.t, required this.detail});
  final Strings t;
  final JsonMap detail;

  @override
  Widget build(BuildContext context) {
    final version = detail['version'] as JsonMap?;
    final steps = ((detail['steps'] as List<dynamic>?) ?? const []).whereType<Map>().map((e) => e.cast<String, dynamic>()).toList();
    if (steps.isEmpty) return FlowCard(child: Text(t('automationRunsNoSteps'), style: flowText(Tk.tSm, color: Palette.muted)));
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      for (final step in steps) ...[
        _StepCard(t: t, version: version, step: step),
        const SizedBox(height: Tk.s3),
      ],
    ]);
  }
}

class _StepCard extends StatelessWidget {
  const _StepCard({required this.t, required this.step, this.version});
  final Strings t;
  final JsonMap step;
  final JsonMap? version;

  @override
  Widget build(BuildContext context) {
    final status = '${step['status'] ?? ''}';
    final attempt = lastAttempt(step);
    final did = didLine(t, step, attempt);
    final back = returnedLine(attempt);
    final leftOut = leftOutLine(t, attempt);
    final why = reasonSentence(t, step['reasonCode']);
    final isCall = RegExp(r'^(POST|PUT|PATCH|GET|DELETE) ').hasMatch(did);
    return FlowCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Expanded(
            child: Text(
              '${step['seq']} · ${nodeLabel(t, version, '${step['nodeId']}')}',
              style: flowText(Tk.tSm, w: FontWeight.w600),
            ),
          ),
          FlowBadge(_sentence(t, 'automation.stepStatus', status), tone: _tone(status)),
        ]),
        const SizedBox(height: Tk.s2),
        Text(
          '${_sentence(t, 'automation.nodeKind', step['nodeKind'])} · ${t('automationRunsColumnsAttempt')} ${step['attempt']}',
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        if (why.isNotEmpty) ...[
          const SizedBox(height: Tk.s2),
          Text(why, style: flowText(Tk.tXs, color: Palette.danger, height: 1.4)),
        ],
        const SizedBox(height: Tk.s3),
        Text(t('automationRunsColumnsSent'), style: flowText(Tk.tXs, color: Palette.muted)),
        const SizedBox(height: Tk.s1),
        Text(did, textDirection: isCall ? TextDirection.ltr : null, style: isCall ? flowMono(Tk.tXs, height: 1.45) : flowText(Tk.tXs, height: 1.45)),
        if (leftOut.isNotEmpty) ...[
          const SizedBox(height: Tk.s2),
          Text(leftOut, textDirection: TextDirection.ltr, style: flowMono(Tk.tXs, color: Palette.warning, height: 1.45)),
          const SizedBox(height: Tk.s1),
          Text(t('automationRunsLeftOutHint'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.4)),
        ],
        const SizedBox(height: Tk.s3),
        Text(t('automationRunsColumnsBack'), style: flowText(Tk.tXs, color: Palette.muted)),
        const SizedBox(height: Tk.s1),
        Text(back, textDirection: TextDirection.ltr, style: flowMono(Tk.tXs, height: 1.45)),
      ]),
    );
  }
}
