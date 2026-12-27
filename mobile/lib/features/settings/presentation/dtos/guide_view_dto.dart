import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/guide_entries.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/guide_cubit.dart';

/// One Guide topic as printed: its finished title and body, and the
/// configure target its Open button pushes (null: explanation only).
class GuideTopicDto {
  const GuideTopicDto({
    required this.entry,
    required this.title,
    required this.body,
  });

  final GuideEntry entry;
  final String title;
  final String body;

  String? get target => entry.target;
}

/// The topics under one A–Z letter heading, in catalogue order.
class GuideLetterGroupDto {
  const GuideLetterGroupDto({required this.letter, required this.topics});

  final String letter;
  final List<GuideTopicDto> topics;
}

/// One tutorial step as printed: numbered, done or next, with its words.
class GuideStepDto {
  const GuideStepDto({
    required this.step,
    required this.number,
    required this.done,
    required this.isNext,
    required this.title,
    required this.body,
  });

  final TutorialStep step;
  final int number;
  final bool done;
  final bool isNext;
  final String title;
  final String body;

  String get stepId => step.stepId;
  String? get target => step.entry.target;
}

/// One role's tutorial path as printed.
class GuideRolePathDto {
  const GuideRolePathDto({
    required this.role,
    required this.heading,
    required this.steps,
  });

  final String role;
  final String heading;
  final List<GuideStepDto> steps;
}

/// The tutorial card's numbers and paths, counted once from the state.
class GuideTutorialDto {
  const GuideTutorialDto({
    required this.done,
    required this.total,
    required this.progressLabel,
    required this.paths,
  });

  final int done;
  final int total;
  final String progressLabel;
  final List<GuideRolePathDto> paths;

  bool get complete => total > 0 && done == total;
  double get fraction => total == 0 ? 1 : done / total;
}

/// Everything the Guide screen prints, grouped and labelled once from the
/// cubit state: role badges, what is new, the tutorial, and the A–Z
/// topics under their letter headings.
class GuideViewDto {
  const GuideViewDto({
    required this.roleLabels,
    required this.newGrantLabels,
    required this.tutorial,
    required this.groups,
  });

  factory GuideViewDto.fromState(GuideState state, {required Strings strings}) {
    final me = state.me!;
    final entries = guideEntriesFor(me, strings);
    final groups = <GuideLetterGroupDto>[];
    for (final entry in entries) {
      final title = strings(entry.titleKey);
      final letter = title.substring(0, 1);
      final topic = GuideTopicDto(
        entry: entry,
        title: title,
        body: strings(entry.bodyKey),
      );
      if (groups.isEmpty || groups.last.letter != letter) {
        groups.add(GuideLetterGroupDto(letter: letter, topics: [topic]));
      } else {
        groups.last.topics.add(topic);
      }
    }
    return GuideViewDto(
      roleLabels: [for (final role in rolesOf(me)) strings('roles.$role')],
      newGrantLabels: [
        for (final grant in state.newGrants)
          grant.startsWith('role:')
              ? strings('guide.newRole').replaceAll(
                  '{name}',
                  strings('roles.${grant.substring(5)}'),
                )
              : strings('guide.newCapability'),
      ],
      tutorial: _tutorial(state, strings),
      groups: groups,
    );
  }

  final List<String> roleLabels;
  final List<String> newGrantLabels;
  final GuideTutorialDto tutorial;
  final List<GuideLetterGroupDto> groups;

  static GuideTutorialDto _tutorial(GuideState state, Strings strings) {
    final tutorial = tutorialFor(state.me!, strings);
    final steps = [for (final path in tutorial.values) ...path];
    final doneSteps = state.progress.doneSteps;
    final done = steps.where((s) => doneSteps.contains(s.stepId)).length;
    final remaining = steps.where((s) => !doneSteps.contains(s.stepId));
    final nextStepId = remaining.isEmpty ? null : remaining.first.stepId;
    return GuideTutorialDto(
      done: done,
      total: steps.length,
      progressLabel: strings('guide.tutorial.progress')
          .replaceAll('{done}', '$done')
          .replaceAll('{total}', '${steps.length}')
          .replaceAll('{points}', '${done * TutorialStep.points}'),
      paths: [
        for (final path in tutorial.entries)
          GuideRolePathDto(
            role: path.key,
            heading: strings(
              'guide.tutorial.forRole',
            ).replaceAll('{name}', strings('roles.${path.key}')),
            steps: [
              for (var i = 0; i < path.value.length; i++)
                GuideStepDto(
                  step: path.value[i],
                  number: i + 1,
                  done: doneSteps.contains(path.value[i].stepId),
                  isNext: path.value[i].stepId == nextStepId,
                  title: strings(path.value[i].entry.titleKey),
                  body: strings(path.value[i].entry.bodyKey),
                ),
            ],
          ),
      ],
    );
  }
}
