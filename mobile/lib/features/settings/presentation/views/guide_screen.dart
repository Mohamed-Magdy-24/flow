import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen.dart';
import 'package:flow_mobile/features/settings/domain/guide_entries.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/guide_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Settings → Guide: everything the logged-in account's roles can do,
/// A–Z, each configurable topic with a button to its screen. A newly
/// granted role or capability is named at the top, and the role tutorial
/// below it walks the person through their powers step by step.
class GuideScreen extends StatelessWidget {
  const GuideScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => GuideCubit(
            context.read<ProfileRepository>(), context.read<NoticeCubit>()),
        child: const _GuideView(),
      );
}

class _GuideView extends StatelessWidget {
  const _GuideView();

  void _open(BuildContext context, String? target, JsonMap me) {
    final screen = guideTargetScreen(target, me);
    if (screen != null) {
      Navigator.of(context).push(flowRoute((_) => screen));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: adminBar(t, context),
      body: BlocBuilder<GuideCubit, GuideState>(
        builder: (context, state) {
          if (state.loading) {
            return const Center(child: FlowLoading(size: 64));
          }
          if (state.failure != null) {
            return Padding(
              padding: const EdgeInsets.all(Tk.s4),
              child: FlowFailed(
                message: state.failure!.sentence(t),
                onRetry: () => context.read<GuideCubit>().load(),
                retryLabel: t('retry'),
              ),
            );
          }
          final me = state.me!;
          final entries = guideEntriesFor(me, t);
          final tutorial = tutorialFor(me, t);
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              adminPageTitle(t, t('guide.title'), t('guide.subtitle')),
              const SizedBox(height: Tk.s3),
              Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
                for (final role in rolesOf(me))
                  FlowBadge(t('roles.$role'), tone: Tone.info),
              ]),
              if (state.newGrants.isNotEmpty) ...[
                const SizedBox(height: Tk.s4),
                _newGrantsCard(t, state.newGrants),
              ],
              const SizedBox(height: Tk.s4),
              _tutorialCard(context, t, me, state, tutorial),
              const SizedBox(height: Tk.s5),
              for (var i = 0; i < entries.length; i++) ...[
                if (i == 0 ||
                    t(entries[i].titleKey).substring(0, 1) !=
                        t(entries[i - 1].titleKey).substring(0, 1))
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s2),
                    child: Text(t(entries[i].titleKey).substring(0, 1),
                        style: flowText(Tk.tSm,
                            w: FontWeight.w700, color: Palette.subtle)),
                  ),
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(t(entries[i].titleKey),
                            style: flowText(Tk.tMd, w: FontWeight.w600)),
                        const SizedBox(height: Tk.s1),
                        Text(t(entries[i].bodyKey),
                            style: flowText(Tk.tSm,
                                color: Palette.muted, height: 1.5)),
                        if (entries[i].target != null) ...[
                          const SizedBox(height: Tk.s3),
                          Align(
                            alignment: AlignmentDirectional.centerStart,
                            child: OutlinedButton.icon(
                              onPressed: () =>
                                  _open(context, entries[i].target, me),
                              icon: const Icon(LucideIcons.arrowUpRight,
                                  size: 16),
                              label: Text(t('guide.open')),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
              const SizedBox(height: Tk.s2),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: TextButton.icon(
                  onPressed: () => Navigator.of(context).push(
                      flowRoute((_) => OnboardingTourScreen(me: me))),
                  icon: const Icon(LucideIcons.rotateCcw, size: 16),
                  label: Text(t('guide.replayTour')),
                ),
              ),
            ],
          );
        },
      ),
    );
  }

  Widget _newGrantsCard(Strings t, Set<String> fresh) => FlowCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Icon(LucideIcons.sparkles, size: 18, color: Palette.accent),
            const SizedBox(width: Tk.s2),
            Text(t('guide.newTitle'),
                style: flowText(Tk.tMd, w: FontWeight.w600)),
          ]),
          const SizedBox(height: Tk.s2),
          Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
            for (final grant in fresh)
              FlowBadge(
                grant.startsWith('role:')
                    ? t('guide.newRole').replaceAll(
                        '{name}', t('roles.${grant.substring(5)}'))
                    : t('guide.newCapability'),
                tone: Tone.success,
              ),
          ]),
          const SizedBox(height: Tk.s2),
          Text(t('guide.newBody'),
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
        ]),
      );

  Widget _tutorialCard(
    BuildContext context,
    Strings t,
    JsonMap me,
    GuideState state,
    Map<String, List<TutorialStep>> tutorial,
  ) {
    final steps = [for (final path in tutorial.values) ...path];
    final done =
        steps.where((s) => state.progress.doneSteps.contains(s.stepId)).length;
    final remaining =
        steps.where((s) => !state.progress.doneSteps.contains(s.stepId));
    final nextStep = remaining.isEmpty ? null : remaining.first;
    return FlowCard(
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Icon(LucideIcons.route, size: 18, color: Palette.accent),
          const SizedBox(width: Tk.s2),
          Expanded(
            child: Text(t('guide.tutorial.title'),
                style: flowText(Tk.tMd, w: FontWeight.w600)),
          ),
          FlowBadge(
            t('guide.tutorial.progress')
                .replaceAll('{done}', '$done')
                .replaceAll('{total}', '${steps.length}')
                .replaceAll('{points}', '${done * TutorialStep.points}'),
            tone: done == steps.length ? Tone.success : Tone.info,
          ),
        ]),
        const SizedBox(height: Tk.s2),
        Text(t('guide.tutorial.body'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
        const SizedBox(height: Tk.s3),
        ClipRRect(
          borderRadius: BorderRadius.circular(Tk.rPill),
          child: LinearProgressIndicator(
            value: steps.isEmpty ? 1 : done / steps.length,
            minHeight: Tk.s2,
            backgroundColor: Palette.surfaceHover,
            color: Palette.accent,
          ),
        ),
        if (steps.isNotEmpty && done == steps.length) ...[
          const SizedBox(height: Tk.s3),
          Text(t('guide.tutorial.completed'),
              style: flowText(Tk.tSm, color: Palette.success, height: 1.5)),
        ],
        for (final path in tutorial.entries) ...[
          const SizedBox(height: Tk.s4),
          Text(
            t('guide.tutorial.forRole')
                .replaceAll('{name}', t('roles.${path.key}')),
            style: flowText(Tk.tSm, w: FontWeight.w700),
          ),
          for (var i = 0; i < path.value.length; i++)
            _stepRow(context, t, me, state, path.value[i], i + 1,
                isNext: path.value[i].stepId == nextStep?.stepId),
        ],
      ]),
    );
  }

  Widget _stepRow(
    BuildContext context,
    Strings t,
    JsonMap me,
    GuideState state,
    TutorialStep step,
    int number, {
    required bool isNext,
  }) {
    final done = state.progress.doneSteps.contains(step.stepId);
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3),
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Container(
          width: Tk.s6,
          height: Tk.s6,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            color: done
                ? Palette.successBg
                : isNext
                    ? Palette.accentSoft
                    : Palette.surfaceHover,
            border: Border.all(
                color: done
                    ? Palette.success
                    : isNext
                        ? Palette.accent
                        : Palette.rule),
          ),
          child: done
              ? Icon(LucideIcons.check, size: 14, color: Palette.success)
              : Text('$number',
                  style: flowText(Tk.tXs,
                      w: FontWeight.w700,
                      color: isNext ? Palette.accent : Palette.muted)),
        ),
        const SizedBox(width: Tk.s3),
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Wrap(spacing: Tk.s2, runSpacing: Tk.s1, children: [
              Text(t(step.entry.titleKey),
                  style: flowText(Tk.tSm, w: FontWeight.w600)),
              if (isNext) FlowBadge(t('guide.tutorial.nextStep'), tone: Tone.info),
              if (done) FlowBadge(t('guide.tutorial.done'), tone: Tone.success),
            ]),
            const SizedBox(height: Tk.s1),
            Text(t(step.entry.bodyKey),
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s2),
            Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
              if (step.entry.target != null)
                OutlinedButton(
                  onPressed: () => _open(context, step.entry.target, me),
                  child: Text(t('guide.open')),
                ),
              TextButton(
                onPressed: () =>
                    context.read<GuideCubit>().toggleStep(step.stepId, !done),
                child: Text(
                    done ? t('guide.tutorial.done') : t('guide.tutorial.markDone')),
              ),
            ]),
          ]),
        ),
      ]),
    );
  }
}
