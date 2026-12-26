part of '../new_document_screen.dart';

extension _NewDocumentFormStateParts4Section2 on _NewDocumentFormState {
  Widget _newDocumentFormStatePagePartSection2(
    dynamic f,
    dynamic index,
    NewDocumentState state,
    dynamic type,
  ) {
    return FlowField(
      key: _keyFor('${f['key']}'),
      label: _fieldLabel((f as PayloadDto)),
      controller: _controllerFor('${f['key']}'),
      rtlAware: f['type'] != 'number',
      maxLines: f['type'] == 'longtext' ? 4 : 1,
      // Next walks the form from the keyboard; the last field
      // offers Done instead of a Next to nowhere.
      textInputAction: f['type'] == 'longtext'
          ? TextInputAction.newline
          : index == _fields.length - 1
          ? TextInputAction.done
          : TextInputAction.next,
      errorText: _errorFor('${f['key']}', state),
      onChanged: (_) {
        if (_errors.remove('${f['key']}') != null) _updateState(() {});
      },
      keyboard: f['type'] == 'number'
          ? const TextInputType.numberWithOptions(decimal: true)
          : (f['type'] == 'longtext' ? TextInputType.multiline : null),
    );
  }
}
