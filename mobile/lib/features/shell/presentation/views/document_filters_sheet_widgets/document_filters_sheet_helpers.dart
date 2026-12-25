part of '../document_filters_sheet.dart';

Future<void> documentFiltersSheet(BuildContext context) async {
  final cubit = context.read<ShellCubit>();
  await cubit.loadFilterSheet();
  if (!context.mounted) return;
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    builder: (_) =>
        BlocProvider.value(value: cubit, child: const _FiltersSheet()),
  );
}
