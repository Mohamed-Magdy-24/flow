import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';

/// The controllers and picks of one invoice line being entered. The
/// details the phone does not edit ride along from the saved line, so
/// saving here never drops what the web screen entered.
class EtaLineDraftControllers {
  EtaLineDraftControllers(EtaLine? line)
    : description = TextEditingController(text: line?.description ?? ''),
      itemCode = TextEditingController(text: line?.itemCode ?? ''),
      unitType = TextEditingController(text: line?.unitType ?? ''),
      quantity = TextEditingController(text: line?.quantity ?? ''),
      unitPrice = TextEditingController(text: line?.unitPrice ?? ''),
      discountRate = TextEditingController(text: line?.discountRate ?? ''),
      itemType = line?.itemType ?? 'EGS',
      taxKey = line == null || line.taxCode.isEmpty ? '' : line.taxKey,
      saved = line;

  final TextEditingController description;
  final TextEditingController itemCode;
  final TextEditingController unitType;
  final TextEditingController quantity;
  final TextEditingController unitPrice;
  final TextEditingController discountRate;
  String itemType;
  String taxKey;
  final EtaLine? saved;

  EtaLine toLine() {
    final parts = taxKey.split('|');
    return EtaLine(
      description: description.text,
      itemType: itemType,
      itemCode: itemCode.text,
      unitType: unitType.text,
      quantity: quantity.text,
      unitPrice: unitPrice.text,
      discountRate: discountRate.text,
      taxCode: parts.first,
      taxSubtype: parts.length > 1 ? parts[1] : '',
      discountAmount: saved?.discountAmount,
      fixedTaxAmount: saved?.fixedTaxAmount,
      internalCode: saved?.internalCode,
    );
  }

  void dispose() {
    description.dispose();
    itemCode.dispose();
    unitType.dispose();
    quantity.dispose();
    unitPrice.dispose();
    discountRate.dispose();
  }
}

/// One line's fields: what it is, its code scheme and code, unit,
/// quantity, price, discount and the factory rate it is taxed at.
class PaperEtaLineFields extends StatelessWidget {
  const PaperEtaLineFields({
    super.key,
    required this.t,
    required this.line,
    required this.taxCodes,
    required this.canRemove,
    required this.onChanged,
    required this.onRemove,
  });

  final Strings t;
  final EtaLineDraftControllers line;
  final List<EtaTaxCode> taxCodes;
  final bool canRemove;
  final VoidCallback onChanged;
  final VoidCallback onRemove;

  @override
  Widget build(BuildContext context) {
    final active = [
      for (final code in taxCodes)
        if (code.active) code,
    ];
    final keys = {for (final code in active) code.key};
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FlowField(label: t('etaLineDescription'), controller: line.description, required: true),
        const SizedBox(height: Tk.s2),
        FlowField(label: t('etaItemCode'), controller: line.itemCode, required: true),
        const SizedBox(height: Tk.s2),
        DropdownButtonFormField<String>(
          initialValue: line.itemType,
          decoration: InputDecoration(labelText: t('etaItemType')),
          items: const [
            DropdownMenuItem(value: 'EGS', child: Text('EGS')),
            DropdownMenuItem(value: 'GS1', child: Text('GS1')),
          ],
          onChanged: (value) {
            line.itemType = value ?? 'EGS';
            onChanged();
          },
        ),
        const SizedBox(height: Tk.s2),
        FlowField(label: t('etaUnitType'), controller: line.unitType, required: true),
        const SizedBox(height: Tk.s2),
        EtaLineNumberFields(strings: t, line: line),
        const SizedBox(height: Tk.s2),
        DropdownButtonFormField<String>(
          initialValue: line.taxKey,
          decoration: InputDecoration(labelText: t('etaTaxLabel')),
          items: [
            DropdownMenuItem(value: '', child: Text(t('etaChooseTax'))),
            if (line.taxKey.isNotEmpty && !keys.contains(line.taxKey))
              DropdownMenuItem(
                value: line.taxKey,
                child: Text(line.taxKey.replaceAll('|', ' / ')),
              ),
            for (final code in active)
              DropdownMenuItem(value: code.key, child: Text(code.label)),
          ],
          onChanged: (value) {
            line.taxKey = value ?? '';
            onChanged();
          },
        ),
        if (canRemove)
          TextButton(onPressed: onRemove, child: Text(t('commonDelete'))),
      ],
    );
  }
}

/// The three typed figures on an invoice line: quantity, unit price and the
/// discount rate, each opening the decimal keyboard.
class EtaLineNumberFields extends StatelessWidget {
  const EtaLineNumberFields({super.key, required this.strings, required this.line});

  final Strings strings;
  final EtaLineDraftControllers line;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FlowField(
        label: strings('etaQuantity'),
        required: true,
        controller: line.quantity,
        keyboard: const TextInputType.numberWithOptions(decimal: true),
      ),
      const SizedBox(height: Tk.s2),
      FlowField(
        label: strings('etaUnitPrice'),
        required: true,
        controller: line.unitPrice,
        keyboard: const TextInputType.numberWithOptions(decimal: true),
      ),
      const SizedBox(height: Tk.s2),
      FlowField(
        label: strings('etaDiscountRate'),
        optional: true,
        controller: line.discountRate,
        keyboard: const TextInputType.numberWithOptions(decimal: true),
      ),
    ],
  );
}
