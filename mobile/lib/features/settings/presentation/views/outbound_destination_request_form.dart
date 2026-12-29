import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';

/// Ask for a new outbound address: pick an approved one or type a
/// new one (it waits, and nothing is called), say what it is for, and
/// see the registry's answer.
class DestinationRequestForm extends StatelessWidget {
  const DestinationRequestForm({
    super.key,
    required this.t,
    required this.url,
    required this.note,
    required this.purpose,
    required this.approved,
    required this.showPicker,
    required this.busy,
    required this.answer,
    required this.onPick,
    required this.onPurpose,
    required this.onRequest,
  });

  final Strings t;
  final TextEditingController url;
  final TextEditingController note;
  final DestinationPurpose purpose;
  final List<OutboundDestinationDto> approved;
  final bool showPicker;
  final bool busy;
  final OutboundDestinationDto? answer;
  final ValueChanged<String> onPick;
  final ValueChanged<DestinationPurpose> onPurpose;
  final VoidCallback onRequest;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (showPicker) ...[
          FlowPicker(
            label: t('destinations.selectLabel'),
            placeholder: t('destinations.selectNew'),
            value: approved.any((d) => d.label == url.text.trim())
                ? url.text.trim()
                : null,
            options: () => [
              for (final d in approved)
                FlowPickerOptionDto(value: d.label, label: d.label),
            ],
            onChanged: onPick,
          ),
          const SizedBox(height: Tk.s3),
        ],
        FlowField(
          label: t('destinations.url'),
          hint: t('destinations.urlHint'),
          required: true,
          controller: url,
          keyboard: TextInputType.url,
        ),
        const SizedBox(height: Tk.s3),
        FlowPicker(
          label: t('destinations.purpose'),
          placeholder: t(purpose.labelKey),
          value: purpose.wire,
          options: () => [
            for (final option in DestinationPurpose.values)
              FlowPickerOptionDto(
                value: option.wire,
                label: t(option.labelKey),
              ),
          ],
          onChanged: (wire) => onPurpose(DestinationPurpose.fromWire(wire)),
        ),
        const SizedBox(height: Tk.s3),
        FlowField(label: t('destinations.note'), controller: note, optional: true),
        const SizedBox(height: Tk.s3),
        FilledButton(
          onPressed: busy ? null : onRequest,
          child: Text(t('destinations.request')),
        ),
        if (answer != null) ...[
          const SizedBox(height: Tk.s3),
          DestinationRequestAnswer(t: t, answer: answer!),
        ],
      ],
    );
  }
}

/// The registry's answer to a request: its status, and why calls to
/// it are blocked while it waits.
class DestinationRequestAnswer extends StatelessWidget {
  const DestinationRequestAnswer({
    super.key,
    required this.t,
    required this.answer,
  });

  final Strings t;
  final OutboundDestinationDto answer;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s2,
      children: [
        FlowBadge(t(answer.status.labelKey), tone: answer.status.tone),
        if (answer.status.blockedReasonKey != null)
          Text(
            t(answer.status.blockedReasonKey!),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
      ],
    );
  }
}
