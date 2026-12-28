import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/budget_edit_dialog.dart';

/// One money figure: its label over its value.
class BudgetFigure extends StatelessWidget {
  const BudgetFigure({super.key, required this.figure});

  final BudgetFigureDto figure;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(figure.label, style: flowText(Tk.tXs, color: Palette.muted)),
      const SizedBox(height: Tk.s1),
      Text(
        figure.value,
        style: flowText(
          Tk.tSm,
          w: FontWeight.w600,
          color: figure.danger ? Palette.danger : Palette.text,
        ),
      ),
    ],
  );
}

/// A row of two budget figures.
class BudgetFigureRow extends StatelessWidget {
  const BudgetFigureRow({super.key, required this.figures});

  final List<BudgetFigureDto> figures;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      for (final figure in figures)
        Expanded(child: BudgetFigure(figure: figure)),
    ],
  );
}

/// One budget line: type, department, and its four figures.
class BudgetCard extends StatelessWidget {
  const BudgetCard({super.key, required this.line});

  final BudgetCardDto line;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(line.typeName, style: flowText(Tk.tMd, w: FontWeight.w600)),
      const SizedBox(height: Tk.s1),
      Text(line.departmentName, style: flowText(Tk.tXs, color: Palette.muted)),
      const SizedBox(height: Tk.s3),
      BudgetFigureRow(figures: line.firstRow),
      const SizedBox(height: Tk.s2),
      BudgetFigureRow(figures: line.secondRow),
      if (line.editable) ...[
        const SizedBox(height: Tk.s3),
        Align(
          alignment: AlignmentDirectional.centerEnd,
          child: OutlinedButton.icon(
            icon: const Icon(LucideIcons.pencil, size: 16),
            label: Text(context.watch<LocaleCubit>().state('budgetsEdit')),
            onPressed: () => showBudgetEditDialog(
              context,
              strings: context.read<LocaleCubit>().state,
              cubit: context.read<BudgetsCubit>(),
              line: line,
            ),
          ),
        ),
      ],
    ],
  );
}
