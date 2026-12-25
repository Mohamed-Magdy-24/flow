part of '../messages_screens.dart';

class ConversationCard extends StatelessWidget {
  const ConversationCard({
    super.key,
    required this.conv,
    required this.t,
    required this.onTap,
  });
  final Map<String, dynamic> conv;
  final Strings t;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final unread = (conv['unread'] as num?)?.toInt() ?? 0;
    final last = conv['last_body'] as String?;
    final doc = conv['document_number'] as String?;
    return FlowCard(
      onTap: onTap,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${conv['peer_name']}',
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
                if (doc != null)
                  Text(
                    doc,
                    textDirection: TextDirection.ltr,
                    style: flowText(Tk.tXs, color: Palette.subtle),
                  ),
                const SizedBox(height: Tk.s1),
                Text(
                  last ?? t('noMessages'),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: flowText(
                    Tk.tSm,
                    color: unread > 0 ? Palette.text : Palette.muted,
                    w: unread > 0 ? FontWeight.w600 : FontWeight.w400,
                    height: 1.5,
                  ),
                ),
              ],
            ),
          ),
          if (unread > 0)
            FlowBadge(
              t('unreadN').replaceAll('{count}', '$unread'),
              tone: Tone.info,
            ),
        ],
      ),
    );
  }
}
