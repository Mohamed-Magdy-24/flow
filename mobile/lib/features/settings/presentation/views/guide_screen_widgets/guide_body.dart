import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:go_router/go_router.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/guide_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/guide_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen_widgets/guide_new_grants_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen_widgets/guide_topic_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_screen_widgets/guide_tutorial_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The Guide page: role badges, what is new, the tutorial, then every
/// topic the account reaches, A–Z under letter headings.
class GuideBody extends StatelessWidget {
  const GuideBody({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: adminBar(strings, context),
      body: BlocSelector<GuideCubit, GuideState, GuideState>(
        selector: (state) => state,
        builder: (context, state) {
          if (state.loading) {
            return FlowLoadingView(size: 64);
          }
          if (state.failure != null) {
            return Padding(
              padding: const EdgeInsets.all(Tk.s4),
              child: FlowFailed(
                message: state.failure!.sentence(strings),
                onRetry: () => context.read<GuideCubit>().load(),
                retryLabel: strings('retry'),
              ),
            );
          }
          final me = state.me!;
          final view = GuideViewDto.fromState(state, strings: strings);
          return ListView(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            children: [
              adminPageTitle(
                strings,
                strings('guide.title'),
                strings('guide.subtitle'),
              ),
              const SizedBox(height: Tk.s3),
              Wrap(
                spacing: Tk.s2,
                runSpacing: Tk.s2,
                children: [
                  for (final label in view.roleLabels)
                    FlowBadge(label, tone: Tone.info),
                ],
              ),
              if (view.newGrantLabels.isNotEmpty) ...[
                const SizedBox(height: Tk.s4),
                GuideNewGrantsCard(
                  strings: strings,
                  grantLabels: view.newGrantLabels,
                ),
              ],
              const SizedBox(height: Tk.s4),
              GuideTutorialCard(
                strings: strings,
                me: me,
                tutorial: view.tutorial,
              ),
              const SizedBox(height: Tk.s5),
              GuideTopicList(strings: strings, me: me, groups: view.groups),
            ],
          );
        },
      ),
    );
  }
}

/// The A–Z topics under their letter headings, and the tour replay.
class GuideTopicList extends StatelessWidget {
  const GuideTopicList({
    super.key,
    required this.strings,
    required this.me,
    required this.groups,
  });

  final Strings strings;
  final MeAccount me;
  final List<GuideLetterGroupDto> groups;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final group in groups) ...[
          Padding(
            padding: const EdgeInsets.only(bottom: Tk.s2),
            child: Text(
              group.letter,
              style: flowText(
                Tk.tSm,
                w: FontWeight.w700,
                color: Palette.subtle,
              ),
            ),
          ),
          for (final topic in group.topics)
            GuideTopicCard(strings: strings, me: me, topic: topic),
        ],
        const SizedBox(height: Tk.s2),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: TextButton.icon(
            onPressed: () =>
                context.pushNamed(FlowRoute.onboardingTour.name, extra: me),
            icon: const Icon(LucideIcons.rotateCcw, size: 16),
            label: Text(strings('guide.replayTour')),
          ),
        ),
      ],
    );
  }
}
