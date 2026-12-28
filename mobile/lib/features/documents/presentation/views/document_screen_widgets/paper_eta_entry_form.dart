import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta_draft.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_eta_line_fields.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_eta_receiver_fields.dart';

/// Receiver and line entry for the paper's e-invoice (#34), prefilled
/// from what is saved, saving through the web screen's endpoint. The
/// server validates and decides who may save; this only gathers entry.
class PaperEtaEntryForm extends StatefulWidget {
  const PaperEtaEntryForm({
    super.key,
    required this.t,
    required this.eta,
    required this.taxCodes,
    required this.busy,
    required this.onSave,
  });

  final Strings t;
  final PaperEta eta;
  final List<EtaTaxCode> taxCodes;
  final bool busy;
  final ValueChanged<EtaInvoiceDraft> onSave;

  @override
  State<PaperEtaEntryForm> createState() => _PaperEtaEntryFormState();
}

class _PaperEtaEntryFormState extends State<PaperEtaEntryForm> {
  late String _receiverType;
  late final TextEditingController _receiverId;
  late final TextEditingController _receiverName;
  late final TextEditingController _invoiceDate;
  late final TextEditingController _governate;
  late final TextEditingController _regionCity;
  late final TextEditingController _street;
  late final TextEditingController _buildingNumber;
  late final TextEditingController _postalCode;
  late final TextEditingController _paymentTerms;
  late final List<EtaLineDraftControllers> _lines;

  @override
  void initState() {
    super.initState();
    final receiver = widget.eta.receiver;
    _receiverType = receiver?.type ?? 'B';
    _receiverId = TextEditingController(text: receiver?.id ?? '');
    _receiverName = TextEditingController(text: receiver?.name ?? '');
    _invoiceDate = TextEditingController(text: receiver?.invoiceDate ?? '');
    _governate = TextEditingController(text: receiver?.governate ?? '');
    _regionCity = TextEditingController(text: receiver?.regionCity ?? '');
    _street = TextEditingController(text: receiver?.street ?? '');
    _buildingNumber = TextEditingController(
      text: receiver?.buildingNumber ?? '',
    );
    _postalCode = TextEditingController(text: receiver?.postalCode ?? '');
    _paymentTerms = TextEditingController(text: receiver?.paymentTerms ?? '');
    _lines = widget.eta.lines.isEmpty
        ? [EtaLineDraftControllers(null)]
        : [for (final line in widget.eta.lines) EtaLineDraftControllers(line)];
  }

  @override
  void dispose() {
    for (final controller in [
      _receiverId,
      _receiverName,
      _invoiceDate,
      _governate,
      _regionCity,
      _street,
      _buildingNumber,
      _postalCode,
      _paymentTerms,
    ]) {
      controller.dispose();
    }
    for (final line in _lines) {
      line.dispose();
    }
    super.dispose();
  }

  void _save() {
    final saved = widget.eta.receiver;
    widget.onSave(
      EtaInvoiceDraft(
        receiver: EtaReceiver(
          type: _receiverType,
          id: _receiverId.text,
          name: _receiverName.text,
          governate: _governate.text,
          regionCity: _regionCity.text,
          street: _street.text,
          buildingNumber: _buildingNumber.text,
          postalCode: _postalCode.text,
          floor: saved?.floor,
          room: saved?.room,
          landmark: saved?.landmark,
          additionalInformation: saved?.additionalInformation,
          invoiceDate: _invoiceDate.text,
          paymentTerms: _paymentTerms.text,
        ),
        invoiceDate: _invoiceDate.text,
        paymentTerms: _paymentTerms.text,
        lines: [for (final line in _lines) line.toLine()],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.t;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        PaperEtaReceiverFields(
          t: t,
          receiverType: _receiverType,
          onTypeChanged: (value) => setState(() => _receiverType = value),
          receiverId: _receiverId,
          receiverName: _receiverName,
          invoiceDate: _invoiceDate,
          governate: _governate,
          regionCity: _regionCity,
          street: _street,
          buildingNumber: _buildingNumber,
          postalCode: _postalCode,
          paymentTerms: _paymentTerms,
        ),
        const SizedBox(height: Tk.s3),
        Text(t('etaLinesTitle'), style: flowText(Tk.tMd, w: FontWeight.w600)),
        for (var i = 0; i < _lines.length; i++) ...[
          const SizedBox(height: Tk.s2),
          PaperEtaLineFields(
            t: t,
            line: _lines[i],
            taxCodes: widget.taxCodes,
            canRemove: _lines.length > 1,
            onChanged: () => setState(() {}),
            onRemove: () => setState(() => _lines.removeAt(i).dispose()),
          ),
        ],
        const SizedBox(height: Tk.s2),
        Wrap(
          spacing: Tk.s2,
          children: [
            OutlinedButton(
              onPressed: widget.busy
                  ? null
                  : () => setState(
                      () => _lines.add(EtaLineDraftControllers(null)),
                    ),
              child: Text(t('etaAddLine')),
            ),
            FilledButton(
              onPressed: widget.busy ? null : _save,
              child: Text(t('etaSaveData')),
            ),
          ],
        ),
      ],
    );
  }
}
