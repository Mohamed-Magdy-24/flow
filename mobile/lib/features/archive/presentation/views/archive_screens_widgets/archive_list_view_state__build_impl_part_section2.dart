part of '../archive_screens.dart';

extension _ArchiveListViewStateParts2Section2 on _ArchiveListViewState {
  Widget _archiveListViewStateBuildImplPartSection2(String Function(String) t) {
    return Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s2,
      children: [
        OutlinedButton(
          onPressed: () => _pickDate(true),
          child: Text(
            '${t('archive.dateFrom')}${_dateFrom == null ? '' : ' $_dateFrom'}',
          ),
        ),
        OutlinedButton(
          onPressed: () => _pickDate(false),
          child: Text(
            '${t('archive.dateTo')}${_dateTo == null ? '' : ' $_dateTo'}',
          ),
        ),
        FilterChip(
          label: Text(t('archive.mineOnly')),
          selected: _mine,
          onSelected: (v) {
            _updateState(() => _mine = v);
            _search();
          },
        ),
        FilterChip(
          label: Text(t('archive.hasFiles')),
          selected: _hasFiles == true,
          onSelected: (v) {
            _updateState(() => _hasFiles = v ? true : null);
            _search();
          },
        ),
        FilterChip(
          label: Text(t('archive.noFiles')),
          selected: _hasFiles == false,
          onSelected: (v) {
            _updateState(() => _hasFiles = v ? false : null);
            _search();
          },
        ),
      ],
    );
  }
}
