part of '../shell_screen.dart';

extension _ShellViewStateParts2Section2 on _ShellViewState {
  Widget _shellViewStatePagePartSection2(
    BuildContext context,
    dynamic isNotes,
    dynamic raw,
    String Function(String) t,
  ) {
    return PageIn(
      child: Padding(
        padding: const EdgeInsets.only(bottom: Tk.s3),
        child: _current == ShellView.messages
            ? ConversationCard(
                conv: ConversationDto.fromJson(raw),
                t: t,
                onTap: () => Navigator.of(context)
                    .push(
                      flowRoute(
                        (_) => ThreadScreen(
                          id: raw['id'] as String,
                          peer: '${raw['peer_name']}',
                        ),
                      ),
                    )
                    .then((_) => _reload()),
              )
            : isNotes
            ? NoteCard(note: raw, t: t, onTap: () => _openNote(raw))
            : DocCard(
                doc: raw,
                t: t,
                onTap: () => _openDoc(raw['id'] as String),
              ),
      ),
    );
  }
}
