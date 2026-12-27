import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:material_ui/material_ui.dart';

/// One notification: a dot while it is unread, and its sentence.
class NoteCard extends StatelessWidget {
  const NoteCard({super.key, required this.note, required this.onTap});

  final ShellNotificationDto note;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => FlowCard(
    onTap: onTap,
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsetsDirectional.only(top: 6, end: Tk.s3),
          child: Container(
            width: 8,
            height: 8,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: note.unread ? Palette.info : Tk.transparent,
            ),
          ),
        ),
        Expanded(
          child: Text(
            note.text,
            style: flowText(
              Tk.tSm,
              w: note.unread ? FontWeight.w600 : FontWeight.w400,
              color: note.unread ? Palette.text : Palette.muted,
              height: 1.5,
            ),
          ),
        ),
      ],
    ),
  );
}
