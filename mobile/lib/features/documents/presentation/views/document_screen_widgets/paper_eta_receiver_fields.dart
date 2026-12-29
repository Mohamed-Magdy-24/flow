import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The receiver half of the e-invoice entry: who is invoiced and where,
/// gathered into controllers the form owns and saves as one draft.
class PaperEtaReceiverFields extends StatelessWidget {
  const PaperEtaReceiverFields({
    super.key,
    required this.t,
    required this.receiverType,
    required this.onTypeChanged,
    required this.receiverId,
    required this.receiverName,
    required this.invoiceDate,
    required this.governate,
    required this.regionCity,
    required this.street,
    required this.buildingNumber,
    required this.postalCode,
    required this.paymentTerms,
  });

  final Strings t;
  final String receiverType;
  final ValueChanged<String> onTypeChanged;
  final TextEditingController receiverId;
  final TextEditingController receiverName;
  final TextEditingController invoiceDate;
  final TextEditingController governate;
  final TextEditingController regionCity;
  final TextEditingController street;
  final TextEditingController buildingNumber;
  final TextEditingController postalCode;
  final TextEditingController paymentTerms;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('etaReceiverTitle'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        const SizedBox(height: Tk.s2),
        DropdownButtonFormField<String>(
          initialValue: receiverType,
          decoration: InputDecoration(labelText: t('etaReceiverType')),
          items: [
            DropdownMenuItem(value: 'B', child: Text(t('etaReceiverB'))),
            DropdownMenuItem(value: 'P', child: Text(t('etaReceiverP'))),
            DropdownMenuItem(value: 'F', child: Text(t('etaReceiverF'))),
          ],
          onChanged: (value) => onTypeChanged(value ?? 'B'),
        ),
        const SizedBox(height: Tk.s2),
        FlowField(
          label: t('etaReceiverId'),
          hint: t('etaReceiverIdHint'),
          required: true,
          controller: receiverId,
        ),
        const SizedBox(height: Tk.s2),
        FlowField(label: t('etaReceiverName'), controller: receiverName, required: true),
        const SizedBox(height: Tk.s2),
        FlowField(
          label: t('etaInvoiceDate'),
          hint: 'YYYY-MM-DD',
          required: true,
          controller: invoiceDate,
          keyboard: TextInputType.datetime,
        ),
        const SizedBox(height: Tk.s2),
        FlowField(label: t('etaGovernate'), controller: governate, required: true),
        const SizedBox(height: Tk.s2),
        FlowField(label: t('etaRegionCity'), controller: regionCity, required: true),
        const SizedBox(height: Tk.s2),
        FlowField(label: t('etaStreet'), controller: street, required: true),
        const SizedBox(height: Tk.s2),
        FlowField(label: t('etaBuildingNumber'), controller: buildingNumber, required: true),
        const SizedBox(height: Tk.s2),
        FlowField(label: t('etaPostalCode'), controller: postalCode, optional: true),
        const SizedBox(height: Tk.s2),
        FlowField(
          label: t('etaPaymentTerms'),
          optional: true,
          controller: paymentTerms,
          maxLines: 2,
        ),
      ],
    );
  }
}
