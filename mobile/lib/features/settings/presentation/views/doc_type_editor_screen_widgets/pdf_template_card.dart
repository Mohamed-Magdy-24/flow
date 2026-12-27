import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_field_draft.dart';

/// Photograph or pick the printed paper (or its PDF/scan): the server reads
/// its labels and empty boxes and proposes the field map, shown here to
/// check before confirming on the web.
class PdfTemplateCard extends StatelessWidget {
  const PdfTemplateCard({
    super.key,
    required this.strings,
    required this.busy,
    required this.fields,
    required this.ocr,
    required this.onUpload,
  });

  final Strings strings;
  final bool busy;
  final List<TemplateFieldDto> fields;
  final bool ocr;
  final VoidCallback onUpload;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          strings('pdfForm.title'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        Padding(
          padding: const EdgeInsets.only(top: Tk.s2),
          child: Text(
            strings('pdfForm.hint'),
            style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
          ),
        ),
        const SizedBox(height: Tk.s3),
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: FilledButton.tonal(
            onPressed: busy ? null : onUpload,
            child: Text(
              busy
                  ? strings('pdfForm.scanned').replaceAll('{count}', '…')
                  : strings('pdfForm.upload'),
            ),
          ),
        ),
        if (fields.isNotEmpty)
          TemplateScanResults(strings: strings, fields: fields, ocr: ocr),
      ],
    ),
  );
}

/// One detected template field, with how sure the server is of it.
class TemplateFieldRow extends StatelessWidget {
  const TemplateFieldRow({
    super.key,
    required this.strings,
    required this.field,
  });

  final Strings strings;
  final TemplateFieldDto field;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s2),
    child: Row(
      children: [
        Icon(field.icon, size: 16, color: Palette.muted),
        const SizedBox(width: Tk.s2),
        Expanded(
          child: Text(
            field.label,
            style: flowText(Tk.tSm),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
        ),
        Text(
          strings(field.kindLabelKey),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        if (field.confidencePercent != null)
          Text(
            ' · ${strings('pdfForm.confidence').replaceAll('{percent}', '${field.confidencePercent}')}',
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
      ],
    ),
  );
}

/// What the server detected on the uploaded paper, to check before
/// confirming on the web.
class TemplateScanResults extends StatelessWidget {
  const TemplateScanResults({
    super.key,
    required this.strings,
    required this.fields,
    required this.ocr,
  });

  final Strings strings;
  final List<TemplateFieldDto> fields;
  final bool ocr;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Padding(
        padding: const EdgeInsets.only(top: Tk.s3),
        child: Text(
          strings('pdfForm.scanned').replaceAll('{count}', '${fields.length}'),
          style: flowText(Tk.tSm, w: FontWeight.w600),
        ),
      ),
      if (ocr)
        Padding(
          padding: const EdgeInsets.only(top: Tk.s2),
          child: Text(
            strings('pdfForm.ocrNote'),
            style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
          ),
        ),
      for (final field in fields)
        TemplateFieldRow(strings: strings, field: field),
      Padding(
        padding: const EdgeInsets.only(top: Tk.s3),
        child: Text(
          strings('pdfForm.confirmOnWeb'),
          style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
        ),
      ),
    ],
  );
}
