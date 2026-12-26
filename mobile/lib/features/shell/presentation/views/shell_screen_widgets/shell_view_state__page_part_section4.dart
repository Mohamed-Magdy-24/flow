part of '../shell_screen.dart';

extension _ShellViewStateParts2Section4 on _ShellViewState {
  Widget _shellViewStatePagePartSection4(BuildContext context, String Function(String) t) {
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s4),
        child: Row(
          children: [
            OutlinedButton.icon(
              onPressed: () => documentFiltersSheet(context),
              icon: const Icon(LucideIcons.slidersHorizontal, size: 16),
              label: Text(t('documents.moreFilters')),
            ),
            if (_st.filters.values.any((v) => v.isNotEmpty)) ...[
              const SizedBox(width: Tk.s3),
              TextButton(
                onPressed: _cubit.clearFilters,
                child: Text(t('documents.clearFilters')),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
