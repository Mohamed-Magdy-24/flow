import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/presentation/dtos/messages_view_dto.dart';

/// One conversation row, as the web inbox shows it: the other person, the
/// last message, an unread count.
class ConversationCard extends StatelessWidget {
  ConversationCard({
    super.key,
    required ConversationDto conv,
    required Strings t,
    required this.onTap,
  }) : dto = ConversationRowDto.fromConversation(conv, strings: t);

  final ConversationRowDto dto;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => FlowCard(
    onTap: onTap,
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(child: ConversationCardText(dto: dto)),
        if (dto.unreadLabel != null)
          FlowBadge(dto.unreadLabel!, tone: Tone.info),
      ],
    ),
  );
}

/// The name, document number and last message of one conversation row.
class ConversationCardText extends StatelessWidget {
  const ConversationCardText({super.key, required this.dto});

  final ConversationRowDto dto;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(dto.peerName, style: flowText(Tk.tMd, w: FontWeight.w600)),
      if (dto.documentNumber != null)
        Text(
          dto.documentNumber!,
          textDirection: TextDirection.ltr,
          style: flowText(Tk.tXs, color: Palette.subtle),
        ),
      const SizedBox(height: Tk.s1),
      Text(
        dto.lastLabel,
        maxLines: 2,
        overflow: TextOverflow.ellipsis,
        style: flowText(
          Tk.tSm,
          color: dto.unread ? Palette.text : Palette.muted,
          w: dto.unread ? FontWeight.w600 : FontWeight.w400,
          height: 1.5,
        ),
      ),
    ],
  );
}
