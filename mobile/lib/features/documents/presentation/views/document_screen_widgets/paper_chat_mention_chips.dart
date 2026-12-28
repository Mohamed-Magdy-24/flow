import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';

/// The people named on the draft, each removable before sending.
class PaperChatMentionChips extends StatelessWidget {
  const PaperChatMentionChips({
    super.key,
    required this.mentions,
    required this.t,
    required this.onRemove,
  });

  final List<MentionPersonDto> mentions;
  final Strings t;
  final ValueChanged<MentionPersonDto> onRemove;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s2,
      children: [
        for (final person in mentions)
          Chip(
            label: Text('@${person.fullName}'),
            deleteIcon: Icon(
              LucideIcons.x,
              size: 14,
              semanticLabel: '${t('chatMentionLabel')}: ${person.fullName}',
            ),
            onDeleted: () => onRemove(person),
          ),
      ],
    ),
  );
}

/// Who may be named and how: type `@` in the message, then pick.
/// The hint says naming them notifies them, as on the web.
class PaperChatMentionLabel extends StatelessWidget {
  const PaperChatMentionLabel({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('chatMentionLabel'),
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s1),
        Text(
          t('chatMentionHint'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
      ],
    ),
  );
}
