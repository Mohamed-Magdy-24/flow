import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/imap_status_cubit.dart';
import 'package:flow_mobile/features/productivity/productivity_tools.dart';

/// Mailbox poller health (#55) on the paper-from-email screen: configured
/// or not, polling or off, last check and last problem category. The
/// server only answers integration administrators and never sends the
/// host, user or password; anyone else simply does not see this card.
class ImapStatusCard extends StatelessWidget {
  const ImapStatusCard({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) =>
          ImapStatusCubit(context.read<ProductivityRepository>()),
      child: const ImapStatusCardBody(),
    );
  }
}

/// The card itself once [ImapStatusCubit] has an answer; nothing while
/// loading or when the server refused this account.
class ImapStatusCardBody extends StatelessWidget {
  const ImapStatusCardBody({super.key});

  @override
  Widget build(BuildContext context) {
    final status = context.watch<ImapStatusCubit>().state;
    if (status == null) return const SizedBox.shrink();
    final t = context.watch<LocaleCubit>().state;
    final lines = imapStatusLines(status, t);
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s4),
      child: FlowCard(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t('imapTitle'), style: flowText(Tk.tMd, w: FontWeight.w600)),
            for (final line in lines) ...[
              const SizedBox(height: Tk.s2),
              Text(line, style: flowText(Tk.tSm, color: Palette.muted)),
            ],
          ],
        ),
      ),
    );
  }
}

/// The card's sentences in the language on screen, in reading order:
/// readiness first, then last check, last result and last problem.
List<String> imapStatusLines(ImapStatus status, Strings t) {
  return <String>[
    if (!status.configured)
      t('imapMissing').replaceAll('{missing}', status.missing.join(', '))
    else if (!status.enabled)
      t('imapConfiguredOff')
    else
      t('imapPolling').replaceAll('{seconds}', '${status.pollSeconds}'),
    if (status.lastPollAt != null)
      t('imapLastPoll').replaceAll('{at}', status.lastPollAt!),
    if (status.hasLastResult)
      t('imapLastResult')
          .replaceAll('{created}', '${status.created}')
          .replaceAll('{replayed}', '${status.replayed}')
          .replaceAll('{failed}', '${status.failed}'),
    if (status.lastErrorCategory != null)
      // The category is a server code (`auth`, `sender_unknown`); Strings
      // camelCases this key to the ARB name (`imapErrorAuth`,
      // `imapErrorSenderUnknown`), so the ARB keys carry no underscore.
      t('imapLastError')
          .replaceAll('{category}', t('imapError_${status.lastErrorCategory}')),
  ];
}
