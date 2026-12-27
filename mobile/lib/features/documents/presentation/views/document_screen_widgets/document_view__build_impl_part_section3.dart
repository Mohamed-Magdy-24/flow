part of '../document_screen.dart';

extension _DocumentViewParts5Section3 on _DocumentView {
  Widget _documentViewBuildImplPartSection3(
    PayloadDto doc,
    dynamic status,
    Strings t,
  ) {
    return FlowCard(
      child: Column(
        children: [
          _Row(t('status'), t((status as String))),
          // Grouped the same way the budget screen groups it: one paper must not read as two numbers.
          _Row(
            t('amount'),
            Strings.ltr(formatMoney(doc.value('amount'), '${doc.value('currency') ?? ''}')),
          ),
          _Row(t('creator'), Strings.iso('${doc.value('creatorName')}')),
          if (doc.hasValue('currentStep'))
            _Row(
              t('stage'),
              Strings.ltr(
                '${doc.value('currentStep')} / ${(doc.value('workflowSteps') as List?)?.length ?? ''}',
              ),
            ),
        ],
      ),
    );
  }
}
