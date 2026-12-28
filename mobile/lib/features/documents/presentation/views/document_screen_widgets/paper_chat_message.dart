import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_view_dto.dart';

/// One chat bubble, mine at the reading end, theirs at the start,
/// with the author, time, edited mark, mentions and attachment name
/// the web panel shows.
class PaperChatMessage extends StatelessWidget {
  const PaperChatMessage({super.key, required this.bubble});

  final PaperChatBubbleDto bubble;

  @override
  Widget build(BuildContext context) => Align(
    alignment: bubble.mine
        ? AlignmentDirectional.centerEnd
        : AlignmentDirectional.centerStart,
    child: Container(
      margin: const EdgeInsets.only(bottom: Tk.s2),
      padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
      constraints: const BoxConstraints(maxWidth: 560),
      decoration: BoxDecoration(
        color: bubble.mine ? Palette.inverseBg : Palette.surfaceMuted,
        borderRadius: BorderRadius.circular(Tk.rMd),
        border: Border.all(color: Palette.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          PaperChatMessageMeta(bubble: bubble),
          if (bubble.body != null)
            Text(
              bubble.body!,
              style: flowText(
                Tk.tSm,
                color: bubble.mine ? Palette.inverseText : Palette.text,
                height: 1.5,
              ),
            ),
          if (bubble.mentionedLabel != null)
            PaperChatMessageNote(bubble: bubble, text: bubble.mentionedLabel!),
          if (bubble.attachmentName != null)
            PaperChatMessageNote(bubble: bubble, text: bubble.attachmentName!),
        ],
      ),
    ),
  );
}

/// The meta line over a bubble: author, public id, time, edited.
class PaperChatMessageMeta extends StatelessWidget {
  const PaperChatMessageMeta({super.key, required this.bubble});

  final PaperChatBubbleDto bubble;

  @override
  Widget build(BuildContext context) {
    final color = bubble.mine ? Palette.inverseText : Palette.muted;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s1),
      child: Wrap(
        spacing: Tk.s2,
        children: [
          Text(
            bubble.authorName,
            style: flowText(Tk.tXs, w: FontWeight.w600, color: color),
          ),
          if (bubble.authorPublicId != null)
            Text(bubble.authorPublicId!, style: flowText(Tk.tXs, color: color)),
          Text(bubble.timeLabel, style: flowText(Tk.tXs, color: color)),
          if (bubble.editedLabel != null)
            Text(bubble.editedLabel!, style: flowText(Tk.tXs, color: color)),
        ],
      ),
    );
  }
}

/// A quiet note under a bubble: who was mentioned, or the file name.
class PaperChatMessageNote extends StatelessWidget {
  const PaperChatMessageNote({
    super.key,
    required this.bubble,
    required this.text,
  });

  final PaperChatBubbleDto bubble;
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s1),
    child: Text(
      text,
      style: flowText(
        Tk.tXs,
        color: bubble.mine ? Palette.inverseText : Palette.muted,
      ),
    ),
  );
}
