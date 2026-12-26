part of '../document_screen.dart';

extension _DocumentViewParts5Section3 on _DocumentView {
  Widget _documentViewBuildImplPartSection3(
    dynamic doc,
    dynamic status,
    String Function(String) t,
  ) {
    return FlowCard(
      child: Column(
        children: [
          _Row(t('status'), t(status)),
          // Grouped the same way the budget screen groups it: one paper must not read as two numbers.
          _Row(
            t('amount'),
            Strings.ltr(formatMoney(doc['amount'], '${doc['currency'] ?? ''}')),
          ),
          _Row(t('creator'), Strings.iso('${doc['creatorName']}')),
          if (doc['currentStep'] != null)
            _Row(
              t('stage'),
              Strings.ltr(
                '${doc['currentStep']} / ${(doc['workflowSteps'] as List?)?.length ?? ''}',
              ),
            ),
        ],
      ),
    );
  }
}
