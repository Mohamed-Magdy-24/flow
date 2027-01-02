import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_fact_row.dart';

/// Status, amount, creator and stage: the paper at a glance.
class DocumentFactsCard extends StatelessWidget {
  const DocumentFactsCard({super.key, required this.header, required this.t});

  final DocumentHeaderDto header;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final status = header.status;
    return FlowCard(
      child: Column(
        children: [
          if (status != null) DocumentFactRow(t('status'), t(status)),
          DocumentFactRow(t('amount'), header.amountLabel),
          // His 17.7: the paper says what pays for it, where its figures are.
          DocumentFactRow(
            t('paidFrom'),
            header.custody
                ? t(
                    'paidFromCustody',
                  ).replaceAll('{name}', header.custodyHolderName ?? '${header.creatorName ?? ''}')
                : t('paidFromBudget'),
          ),
          DocumentFactRow(t('creator'), header.creatorLabel),
          if (header.currentStep != null)
            DocumentFactRow(
              t('stage'),
              Strings.ltr(
                header.totalSteps == null
                    ? '${header.currentStep}'
                    : '${header.currentStep} / ${header.totalSteps}',
              ),
            ),
        ],
      ),
    );
  }
}
