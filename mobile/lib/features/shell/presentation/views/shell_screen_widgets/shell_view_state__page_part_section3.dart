part of '../shell_screen.dart';

extension _ShellViewStateParts2Section3 on _ShellViewState {
  Widget _shellViewStatePagePartSection3(Strings t) {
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
                value: '${si.value('id')}',
                child: Text('${si.value('code') ?? si.value('nameEn')}'),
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
