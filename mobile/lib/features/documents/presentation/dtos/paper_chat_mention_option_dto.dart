import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';

/// One row of the inline @mention combobox, display-ready: the
/// person, their `@name` label and the initials disc the web picker
/// draws beside it.
class PaperChatMentionOptionDto {
  const PaperChatMentionOptionDto({
    required this.person,
    required this.label,
    required this.initials,
    required this.active,
  });

  final MentionPersonDto person;
  final String label;
  final String initials;

  /// The row a hardware keyboard's Enter would pick, as on the web.
  final bool active;

  @override
  bool operator ==(Object other) =>
      other is PaperChatMentionOptionDto &&
      other.person == person &&
      other.label == label &&
      other.initials == initials &&
      other.active == active;

  @override
  int get hashCode => Object.hash(person, label, initials, active);
}

/// The draft after a pick: the `@query` token replaced by the full
/// `@name`, and where the cursor lands behind it.
class PaperChatMentionInsertionDto {
  const PaperChatMentionInsertionDto({
    required this.draft,
    required this.cursor,
  });

  final String draft;
  final int cursor;
}
