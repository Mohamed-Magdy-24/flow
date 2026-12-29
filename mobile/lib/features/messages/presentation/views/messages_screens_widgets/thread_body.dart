import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/messages/presentation/dtos/messages_view_dto.dart';

/// Loading mark, failure, empty note, or the bubbles oldest first.
class ThreadBody extends StatelessWidget {
  const ThreadBody({
    super.key,
    required this.strings,
    required this.dto,
    required this.layout,
  });

  final Strings strings;
  final ThreadViewDto dto;
  final ThreadLayoutDto layout;

  @override
  Widget build(BuildContext context) => switch (dto.phase) {
    ThreadPhase.loading => FlowLoadingView(size: 64),
    ThreadPhase.failed => FlowErrorView(message: dto.failureMessage!),
    ThreadPhase.empty => FlowEmptyView(message: strings('noMessages')),
    ThreadPhase.ready => ListView.builder(
      padding: const EdgeInsets.all(Tk.s4),
      itemCount: dto.bubbles.length,
      itemBuilder: (context, index) =>
          MessageBubble(bubble: dto.bubbles[index], layout: layout),
    ),
  };
}

/// One bubble, mine at the reading end, theirs at the start.
class MessageBubble extends StatelessWidget {
  const MessageBubble({super.key, required this.bubble, required this.layout});

  final MessageBubbleDto bubble;
  final ThreadLayoutDto layout;

  @override
  Widget build(BuildContext context) => Align(
    alignment: bubble.mine
        ? AlignmentDirectional.centerEnd
        : AlignmentDirectional.centerStart,
    child: Container(
      margin: const EdgeInsets.only(bottom: Tk.s2),
      padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
      constraints: BoxConstraints(maxWidth: layout.bubbleMaxWidth),
      decoration: BoxDecoration(
        color: bubble.mine ? Palette.inverseBg : Palette.surface,
        borderRadius: BorderRadius.circular(Tk.rMd),
        border: Border.all(color: Palette.border),
      ),
      child: Text(
        bubble.body,
        style: flowText(
          Tk.tSm,
          color: bubble.mine ? Palette.inverseText : Palette.text,
          height: 1.5,
        ),
      ),
    ),
  );
}

/// Why the last send failed, under the list.
class ThreadSendFailure extends StatelessWidget {
  const ThreadSendFailure({
    super.key,
    required this.strings,
    required this.errorKey,
  });

  final Strings strings;
  final String errorKey;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: Tk.s4),
    child: Text(
      strings(errorKey),
      style: flowText(Tk.tSm, color: Palette.danger),
    ),
  );
}

/// The composer row.
class ThreadComposer extends StatelessWidget {
  const ThreadComposer({
    super.key,
    required this.strings,
    required this.draft,
    required this.onDraftChanged,
    required this.onSend,
  });

  final Strings strings;
  final String draft;
  final ValueChanged<String> onDraftChanged;
  final VoidCallback onSend;

  @override
  Widget build(BuildContext context) => SafeArea(
    child: Padding(
      padding: const EdgeInsets.all(Tk.s3),
      child: Row(
        children: [
          Expanded(
            child: FlowField(
              label: strings('composer'),
        required: true,
              initialValue: draft,
              onChanged: onDraftChanged,
              rtlAware: true,
              onSubmitted: (_) => onSend(),
            ),
          ),
          const SizedBox(width: Tk.s2),
          RoundIconButton(
            icon: LucideIcons.send,
            tooltip: strings('send'),
            onPressed: onSend,
          ),
        ],
      ),
    ),
  );
}
