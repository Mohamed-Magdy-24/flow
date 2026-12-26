part of '../shell_screen.dart';

extension _ShellViewStateParts2Section3 on _ShellViewState {
  Widget _shellViewStatePagePartSection3(String Function(String) t) {
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s4),
        child: DropdownButton<String?>(
          isExpanded: true,
          value: _cubit.activeSite,
          hint: Text(t('factory')),
          items: [
            DropdownMenuItem(value: null, child: Text(t('allFactories'))),
            for (final si in _sites)
              DropdownMenuItem(
                value: '${si['id']}',
                child: Text('${si['code'] ?? si['nameEn']}'),
              ),
          ],
          onChanged: (v) {
            _cubit.activeSite = v;
            _reload();
          },
        ),
      ),
    );
  }
}
