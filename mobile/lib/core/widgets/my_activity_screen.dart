import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/domain/entities/staff_directory.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';

/// The audit log's own words, resolved the way the settings log resolves
/// them: an action or an entity with a label reads as a sentence, and a
/// code with none keeps the code rather than a blank.
String auditName(Strings t, String prefix, String key) {
  if (key.isEmpty) return '';
  final value = t('$prefix.$key');
  return value == '$prefix.$key' ? key : value;
}

/// Which of the three resource states the activity list is showing.
enum MyActivityPhase { loading, failed, ready }

/// One audit entry, display-ready.
class MyActivityRowDto {
  const MyActivityRowDto({required this.actionLabel, required this.metaLine});

  factory MyActivityRowDto.fromEntry(
    AuditEntry entry, {
    required Strings strings,
  }) => MyActivityRowDto(
    actionLabel: auditName(strings, 'audit.action', entry.action ?? ''),
    metaLine:
        '${auditName(strings, 'audit.entity', entry.entity ?? '')}'
        ' · ${(entry.at ?? '').split('T').first}',
  );

  final String actionLabel;
  final String metaLine;
}

/// Everything the activity screen prints.
class MyActivityDto {
  const MyActivityDto({
    required this.phase,
    required this.failureLabel,
    required this.rows,
  });

  factory MyActivityDto.fromState(
    ResourceState<List<AuditEntry>> state, {
    required Strings strings,
  }) => switch (state) {
    ResourceLoading<List<AuditEntry>>() => const MyActivityDto(
      phase: MyActivityPhase.loading,
      failureLabel: null,
      rows: [],
    ),
    ResourceFailed<List<AuditEntry>>(:final failure) => MyActivityDto(
      phase: MyActivityPhase.failed,
      failureLabel: failure.sentence(strings),
      rows: const [],
    ),
    ResourceLoaded<List<AuditEntry>>(:final data) => MyActivityDto(
      phase: MyActivityPhase.ready,
      failureLabel: null,
      rows: [
        for (final row in data)
          MyActivityRowDto.fromEntry(row, strings: strings),
      ],
    ),
  };

  final MyActivityPhase phase;
  final String? failureLabel;
  final List<MyActivityRowDto> rows;
}

/// The account's own audit trail (security.ownAudit).
class MyActivityScreen extends StatelessWidget {
  const MyActivityScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => ResourceCubit<List<AuditEntry>>(
      context.read<CollaborationRepository>().myActivity,
    ),
    child: const MyActivityView(),
  );
}

/// One audit entry row.
class MyActivityRow extends StatelessWidget {
  const MyActivityRow({super.key, required this.row});

  final MyActivityRowDto row;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: FlowCard(
      padding: const EdgeInsets.all(Tk.s4),
      child: Row(
        children: [
          Icon(LucideIcons.history, size: 16, color: Palette.muted),
          const SizedBox(width: Tk.s3),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  row.actionLabel,
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
                Text(
                  row.metaLine,
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

/// The activity list under its title.
class MyActivityView extends StatelessWidget {
  const MyActivityView({super.key});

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
          BlocSelector<
            ResourceCubit<List<AuditEntry>>,
            ResourceState<List<AuditEntry>>,
            MyActivityDto
          >(
            selector: (state) => MyActivityDto.fromState(state, strings: t),
            builder: (context, dto) => ListView(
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
                if (dto.phase == MyActivityPhase.loading)
                  const FlowCard(child: Center(child: FlowLoading(size: 64)))
                else if (dto.failureLabel case final String message)
                  FlowCard(
                    child: Text(
                      message,
                      style: flowText(Tk.tSm, color: Palette.muted),
                    ),
                  ),
                for (final row in dto.rows) MyActivityRow(row: row),
              ],
            ),
          ),
    );
  }
}
