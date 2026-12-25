// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../document_filters_sheet.dart';

Future<void> documentFiltersSheet(BuildContext context) async {
  final cubit = context.read<ShellCubit>();
  await cubit.loadFilterSheet();
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    builder: (_) =>
        BlocProvider.value(value: cubit, child: const _FiltersSheet()),
  );
}
