part of '../shell_screen.dart';

extension _ShellViewStateParts2Section5 on _ShellViewState {
  Widget _shellViewStatePagePartSection5(String Function(String) t) {
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s4),
        child: Row(
          children: [
            Expanded(
              child: FlowPicker(
                label: t('documents.sortLabel'),
                placeholder: t('documents.sortUpdated'),
                value: _st.sort.isEmpty ? null : _st.sort,
                options: () => {
                  'updated': t('documents.sortUpdated'),
                  'waiting': t('documents.sortWaiting'),
                },
                onChanged: (v) => _cubit.filter(sort: v),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
