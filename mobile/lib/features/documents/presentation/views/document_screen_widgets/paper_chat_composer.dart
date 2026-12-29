import 'package:flutter/services.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/paper_chat_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_chat_view_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_chat_mention_chips.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/paper_chat_mention_combobox.dart';

/// The composer under the messages: who is named, the mention label
/// and hint, the inline `@` combobox, the draft field and the send
/// button. The field's controller and focus live here so a pick can
/// land the cursor behind the inserted name; every decision about
/// the draft itself is the cubit's, reported as text plus cursor.
class PaperChatComposer extends StatefulWidget {
  const PaperChatComposer({
    super.key,
    required this.dto,
    required this.t,
    required this.onDraftChanged,
    required this.onSend,
    required this.onPickMention,
    required this.onRemoveMention,
    required this.onMentionNext,
    required this.onMentionPrevious,
    required this.onMentionPickActive,
    required this.onMentionDismiss,
  });

  final PaperChatViewDto dto;
  final Strings t;
  final void Function(String draft, int cursor) onDraftChanged;
  final VoidCallback onSend;
  final ValueChanged<MentionPersonDto> onPickMention;
  final ValueChanged<MentionPersonDto> onRemoveMention;
  final VoidCallback onMentionNext;
  final VoidCallback onMentionPrevious;
  final VoidCallback onMentionPickActive;
  final VoidCallback onMentionDismiss;

  @override
  State<PaperChatComposer> createState() => _PaperChatComposerState();
}

class _PaperChatComposerState extends State<PaperChatComposer> {
  late final TextEditingController _controller;
  late final FocusNode _focusNode;
  bool _syncing = false;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.dto.draft)
      ..selection = TextSelection.collapsed(offset: widget.dto.cursor)
      ..addListener(_report);
    _focusNode = FocusNode(onKeyEvent: _onKeyEvent);
  }

  @override
  void didUpdateWidget(PaperChatComposer oldWidget) {
    super.didUpdateWidget(oldWidget);
    // A draft pushed in from outside (a pick's inserted name, a
    // sent message clearing) replaces what the field shows, cursor
    // where the cubit put it; the echo of typing matches already.
    if (widget.dto.draft == _controller.text) return;
    _syncing = true;
    _controller.value = TextEditingValue(
      text: widget.dto.draft,
      selection: TextSelection.collapsed(
        offset: widget.dto.cursor.clamp(0, widget.dto.draft.length),
      ),
    );
    _syncing = false;
  }

  @override
  void dispose() {
    _controller
      ..removeListener(_report)
      ..dispose();
    _focusNode.dispose();
    super.dispose();
  }

  void _report() {
    if (_syncing) return;
    final selection = _controller.selection;
    widget.onDraftChanged(
      _controller.text,
      selection.isValid ? selection.baseOffset : _controller.text.length,
    );
  }

  /// The web combobox's keys, while it is open: arrows move the
  /// active row, Enter picks it instead of breaking the line, and
  /// Escape closes the list for the word as typed.
  KeyEventResult _onKeyEvent(FocusNode node, KeyEvent event) {
    final combobox = widget.dto.mentionCombobox;
    if (!combobox.open || event is KeyUpEvent) return KeyEventResult.ignored;
    final key = event.logicalKey;
    if (key == LogicalKeyboardKey.arrowDown) {
      widget.onMentionNext();
    } else if (key == LogicalKeyboardKey.arrowUp) {
      widget.onMentionPrevious();
    } else if (key == LogicalKeyboardKey.escape) {
      widget.onMentionDismiss();
    } else if ((key == LogicalKeyboardKey.enter ||
            key == LogicalKeyboardKey.numpadEnter) &&
        combobox.options.isNotEmpty) {
      widget.onMentionPickActive();
    } else {
      return KeyEventResult.ignored;
    }
    return KeyEventResult.handled;
  }

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      if (widget.dto.mentions.isNotEmpty)
        PaperChatMentionChips(
          mentions: widget.dto.mentions,
          t: widget.t,
          onRemove: widget.onRemoveMention,
        ),
      if (widget.dto.mentionAvailable) PaperChatMentionLabel(t: widget.t),
      PaperChatMentionCombobox(
        dto: widget.dto.mentionCombobox,
        t: widget.t,
        onPick: widget.onPickMention,
      ),
      const SizedBox(height: Tk.s2),
      Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: FlowField(
              required: true,
              label: widget.t('chatPlaceholder'),
              controller: _controller,
              focusNode: _focusNode,
              maxLines: 3,
              maxLength: paperChatMaxLength,
              rtlAware: true,
            ),
          ),
          const SizedBox(width: Tk.s2),
          FilledButton.icon(
            onPressed: widget.dto.canSend ? widget.onSend : null,
            icon: const Icon(LucideIcons.send, size: 16),
            label: Text(widget.t('chatSend')),
          ),
        ],
      ),
    ],
  );
}
