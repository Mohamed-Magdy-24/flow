import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_mention_combobox_dto.dart';

/// The inline @mention combobox under its label, as on the web:
/// typing `@` in the message opens the ranked names here, above the
/// composer, and picking one inserts it into the draft. Closed, it
/// draws nothing; open with no match, it says nobody matches.
class PaperChatMentionCombobox extends StatelessWidget {
  const PaperChatMentionCombobox({
    super.key,
    required this.dto,
    required this.t,
    required this.onPick,
  });

  final PaperChatMentionComboboxDto dto;
  final Strings t;
  final ValueChanged<MentionPersonDto> onPick;

  @override
  Widget build(BuildContext context) => dto.open
      ? Padding(
          padding: const EdgeInsets.only(bottom: Tk.s2),
          child: Semantics(
            label: t('chatMentionLabel'),
            child: FlowCard(
              padding: const EdgeInsets.all(Tk.s1),
              child: dto.empty
                  ? PaperChatMentionNone(t: t)
                  : PaperChatMentionOptions(dto: dto, onPick: onPick),
            ),
          ),
        )
      : const SizedBox.shrink();
}

/// The ranked names, capped at eight by the DTO and scrolling past
/// a phone-sized plate the way the web list scrolls.
class PaperChatMentionOptions extends StatelessWidget {
  const PaperChatMentionOptions({
    super.key,
    required this.dto,
    required this.onPick,
  });

  final PaperChatMentionComboboxDto dto;
  final ValueChanged<MentionPersonDto> onPick;

  @override
  Widget build(BuildContext context) => ConstrainedBox(
    constraints: const BoxConstraints(maxHeight: Tk.s12 * 5),
    child: ListView(
      shrinkWrap: true,
      padding: EdgeInsets.zero,
      children: [
        for (final option in dto.options)
          PaperChatMentionOption(
            key: ValueKey('paper-chat-mention-${option.person.id}'),
            option: option,
            onTap: () => onPick(option.person),
          ),
      ],
    ),
  );
}

/// One name row: the initials disc and `@name`, washed when it is
/// the row a hardware Enter would pick.
class PaperChatMentionOption extends StatelessWidget {
  const PaperChatMentionOption({
    super.key,
    required this.option,
    required this.onTap,
  });

  final PaperChatMentionOptionDto option;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Material(
    color: option.active ? Palette.surfaceHover : Tk.transparent,
    borderRadius: BorderRadius.circular(Tk.rMd),
    child: Semantics(
      button: true,
      selected: option.active,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(Tk.rMd),
        child: Padding(
          padding: const EdgeInsets.symmetric(
            horizontal: Tk.s2,
            vertical: Tk.s2,
          ),
          child: Row(
            children: [
              PaperChatMentionInitials(initials: option.initials),
              const SizedBox(width: Tk.s2),
              Expanded(child: Text(option.label, style: flowText(Tk.tSm))),
            ],
          ),
        ),
      ),
    ),
  );
}

/// The initials disc beside a name, in the inverse roles the web
/// picker uses for its avatar.
class PaperChatMentionInitials extends StatelessWidget {
  const PaperChatMentionInitials({super.key, required this.initials});

  final String initials;

  @override
  Widget build(BuildContext context) => Container(
    width: Tk.s5 + Tk.s1,
    height: Tk.s5 + Tk.s1,
    alignment: Alignment.center,
    decoration: BoxDecoration(color: Palette.inverseBg, shape: BoxShape.circle),
    child: Text(
      initials,
      style: flowText(Tk.t2xs, w: FontWeight.w700, color: Palette.inverseText),
    ),
  );
}

/// Open, but the search names nobody.
class PaperChatMentionNone extends StatelessWidget {
  const PaperChatMentionNone({super.key, required this.t});

  final Strings t;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.all(Tk.s2),
    child: Text(
      t('chatMentionNone'),
      style: flowText(Tk.tXs, color: Palette.subtle),
    ),
  );
}
