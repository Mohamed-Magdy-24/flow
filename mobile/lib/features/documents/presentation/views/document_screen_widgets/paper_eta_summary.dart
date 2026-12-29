import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/domain/entities/paper_eta.dart';

/// What the e-invoice currently says: receiver, lines, and the built
/// document's state — or why there is nothing to show yet.
class PaperEtaSummary extends StatelessWidget {
  const PaperEtaSummary({super.key, required this.t, required this.eta});

  final Strings t;
  final PaperEta eta;

  @override
  Widget build(BuildContext context) {
    final receiver = eta.receiver;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (!eta.profileConfigured)
          Text(t('etaNotConfiguredBody'), style: flowText(Tk.tSm))
        else if (!eta.hasData)
          Text(t('etaNoDocumentBody'), style: flowText(Tk.tSm))
        else ...[
          Text(
            [
              receiver?.name,
              receiver?.id,
            ].whereType<String>().where((part) => part.isNotEmpty).join(' · '),
            style: flowText(Tk.tSm),
          ),
          for (final line in eta.lines)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s1),
              child: Text(
                '${line.description} — ${line.quantity} × ${line.unitPrice} (${line.taxCode})',
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
        ],
        if (eta.documentStatus != null) ...[
          const SizedBox(height: Tk.s2),
          Text(
            t('etaDocumentStatus${_statusKey(eta.documentStatus!)}'),
            style: flowText(Tk.tSm, w: FontWeight.w600),
          ),
          if (eta.etaUuid != null)
            Text(
              '${t('etaEtaUuid')}: ${eta.etaUuid}',
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
        ],
      ],
    );
  }

  String _statusKey(String status) => switch (status) {
    'generated' => 'Generated',
    'signed' => 'Signed',
    'submitted' => 'Submitted',
    'accepted' => 'Accepted',
    'rejected' => 'Rejected',
    'invalid' => 'Invalid',
    _ => 'Failed',
  };
}

/// Build, sign and send, each enabled only in the state the server
/// allows it; sign/send only for accounts that may submit.
class PaperEtaActions extends StatelessWidget {
  const PaperEtaActions({
    super.key,
    required this.t,
    required this.eta,
    required this.busy,
    required this.canSubmit,
    required this.onGenerate,
    required this.onSign,
    required this.onSubmit,
  });

  final Strings t;
  final PaperEta eta;
  final bool busy;
  final bool canSubmit;
  final VoidCallback onGenerate;
  final VoidCallback onSign;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: Tk.s2,
      children: [
        FilledButton(
          onPressed: busy || !eta.canGenerate ? null : onGenerate,
          child: Text(t('etaGenerate')),
        ),
        if (canSubmit) ...[
          FilledButton(
            onPressed: busy || !eta.canSign ? null : onSign,
            child: Text(t('etaSign')),
          ),
          FilledButton(
            onPressed: busy || !eta.canSubmit ? null : onSubmit,
            child: Text(t('etaSubmit')),
          ),
        ],
      ],
    );
  }
}

/// What was sent before, newest state per attempt as the server kept it.
class PaperEtaAttempts extends StatelessWidget {
  const PaperEtaAttempts({super.key, required this.t, required this.attempts});

  final Strings t;
  final List<EtaAttempt> attempts;

  @override
  Widget build(BuildContext context) {
    if (attempts.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: Tk.s3),
        Text(
          t('etaAttemptsTitle'),
          style: flowText(Tk.tMd, w: FontWeight.w600),
        ),
        for (final attempt in attempts)
          Padding(
            padding: const EdgeInsets.only(top: Tk.s1),
            child: Text(
              '${t('etaOutcome${_outcomeKey(attempt.outcome)}')}'
              '${attempt.httpStatus.isEmpty ? '' : ' · ${attempt.httpStatus}'}'
              '${attempt.errorCode == null ? '' : ' · ${attempt.errorCode}'}'
              '${attempt.etaUuid == null ? '' : ' · ${attempt.etaUuid}'}',
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ),
      ],
    );
  }

  String _outcomeKey(String outcome) => switch (outcome) {
    'accepted' => 'Accepted',
    'rejected' => 'Rejected',
    'failed' => 'Failed',
    _ => 'Unknown',
  };
}
