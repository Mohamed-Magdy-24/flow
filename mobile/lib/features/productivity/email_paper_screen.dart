import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/imap_status_card.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/insight_top_bar.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// Paper from email (#55) on the phone: paste a raw email you sent yourself
/// and it becomes your draft paper, attachments included. The server checks
/// the sender is your own account address, maps the body onto the type's
/// form, stores attachment files through the ordinary upload policy and
/// dedupes by Message-ID — a replay creates nothing twice. When the
/// operator has configured the papers mailbox, the same pipeline also
/// polls it; its health card below shows for integration administrators.
class EmailPaperScreen extends StatefulWidget {
  const EmailPaperScreen({super.key});

  @override
  State<EmailPaperScreen> createState() => _EmailPaperScreenState();
}

class _EmailPaperScreenState extends State<EmailPaperScreen> {
  final _rawEmail = TextEditingController();
  bool _sending = false;
  String? _note;

  @override
  void dispose() {
    _rawEmail.dispose();
    super.dispose();
  }

  Future<void> _create() async {
    final t = context.read<LocaleCubit>().state;
    setState(() {
      _sending = true;
      _note = null;
    });
    try {
      final result = await context
          .read<ProductivityRepository>()
          .createPaperFromEmail(_rawEmail.text);
      if (!mounted) return;
      final parts = <String>[
        t(result.replayed ? 'emailPaperReplayed' : 'emailPaperDone'),
        if (result.storedAttachments > 0)
          t('emailPaperAttachmentsStored')
              .replaceAll('{count}', '${result.storedAttachments}'),
        if (result.refusedAttachments > 0)
          t('emailPaperAttachmentsRefused')
              .replaceAll('{count}', '${result.refusedAttachments}'),
      ];
      setState(() => _note = parts.join(' '));
      if (!result.replayed) _rawEmail.clear();
    } catch (_) {
      if (mounted) setState(() => _note = t('emailPaperFailed'));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const InsightTopBar(),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          Text(
            t('emailPaperTitle'),
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s2),
          Text(
            t('emailPaperHint'),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s4),
          FlowCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                FlowField(
                  label: t('emailPaperRaw'),
          required: true,
                  controller: _rawEmail,
                  maxLines: 10,
                ),
                const SizedBox(height: Tk.s4),
                FilledButton(
                  onPressed: _sending ? null : _create,
                  child: Text(t('emailPaperAction')),
                ),
                if (_note != null) ...[
                  const SizedBox(height: Tk.s3),
                  Text(_note!, style: flowText(Tk.tSm, color: Palette.muted)),
                ],
              ],
            ),
          ),
          const ImapStatusCard(),
        ],
      ),
    );
  }
}
