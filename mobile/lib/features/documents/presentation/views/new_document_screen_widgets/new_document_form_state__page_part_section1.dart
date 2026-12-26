part of '../new_document_screen.dart';

extension _NewDocumentFormStateParts4Section1 on _NewDocumentFormState {
  Widget _newDocumentFormStatePagePartSection1(
    dynamic state,
    String Function(String) t,
    dynamic type,
  ) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          flex: 2,
          child: FlowField(
            key: _keyFor('amount'),
            label:
                '${t('amount')}${PayloadDto.fromDynamic(type['formSchema'])['amountRequired'] == true ? '' : ' (${t('optional')})'}',
            controller: _amount,
            keyboard: const TextInputType.numberWithOptions(decimal: true),
            errorText: _errorFor('amount', state),
            onChanged: (_) {
              if (_errors.remove('amount') != null) _updateState(() {});
            },
          ),
        ),
        const SizedBox(width: Tk.s3),
        Expanded(
          child: FlowField(
            key: _keyFor('currency'),
            label: t('currencyLabel'),
            controller: _currency,
            errorText: _errorFor('currency', state),
            onChanged: (_) {
              if (_errors.remove('currency') != null) _updateState(() {});
            },
          ),
        ),
      ],
    );
  }
}
