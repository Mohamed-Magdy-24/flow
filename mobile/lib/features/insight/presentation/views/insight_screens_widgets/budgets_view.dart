import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/insight_phase.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/budget_card.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/insight_top_bar.dart';

/// One year of budgets, with the year stepper above them.
class BudgetsView extends StatelessWidget {
  const BudgetsView({super.key, this.canEdit = false});

  /// The server grants this account `budgets`: its lines can be set
  /// here, as on the web. Everyone else reads.
  final bool canEdit;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const InsightTopBar(),
      body:
          BlocSelector<
            BudgetsCubit,
            ResourceState<List<BudgetLineRow>>,
            BudgetsViewDto
          >(
            selector: (state) => BudgetsViewDto.fromState(
              state,
              strings: t,
              year: context.read<BudgetsCubit>().year,
              now: DateTime.now(),
              canEdit: canEdit,
            ),
            builder: (context, dto) => ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                InsightScreenHead(
                  titleKey: 'budgetsTitle',
                  subtitleKey: 'budgetsSubtitle',
                  readOnlyKey: canEdit
                      ? 'budgetsEditableHint'
                      : 'budgetsReadOnly',
                ),
                BudgetYearSwitch(
                  strings: t,
                  yearLabel: dto.yearLabel,
                  onPrevious: () => context.read<BudgetsCubit>().moveYear(-1),
                  onNext: () => context.read<BudgetsCubit>().moveYear(1),
                ),
                const SizedBox(height: Tk.s4),
                if (dto.failureLabel case final String message)
                  InsightMessageCard(message: message),
                if (dto.phase == InsightPhase.loading)
                  FlowLoadingView(size: 64, inCard: true),
                if (dto.showEmpty) InsightMessageCard(message: dto.emptyLabel),
                for (final line in dto.rows) ...[
                  FlowCard(child: BudgetCard(line: line)),
                  const SizedBox(height: Tk.s3),
                ],
              ],
            ),
          ),
    );
  }
}

/// The year with the two arrows that move it.
class BudgetYearSwitch extends StatelessWidget {
  const BudgetYearSwitch({
    super.key,
    required this.strings,
    required this.yearLabel,
    required this.onPrevious,
    required this.onNext,
  });

  final Strings strings;
  final String yearLabel;
  final VoidCallback onPrevious;
  final VoidCallback onNext;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      RoundIconButton(
        icon: LucideIcons.chevronRight,
        tooltip: strings('budgetsPreviousYear'),
        onPressed: onPrevious,
      ),
      Expanded(
        child: Text(
          yearLabel,
          textAlign: TextAlign.center,
          style: flowText(Tk.tLg, w: FontWeight.w600),
        ),
      ),
      RoundIconButton(
        icon: LucideIcons.chevronLeft,
        tooltip: strings('budgetsNextYear'),
        onPressed: onNext,
      ),
    ],
  );
}
