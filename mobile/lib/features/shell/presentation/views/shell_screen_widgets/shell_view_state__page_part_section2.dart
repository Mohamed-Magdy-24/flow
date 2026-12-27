part of '../shell_screen.dart';

extension _ShellViewStateParts2Section2 on _ShellViewState {
  Widget _shellViewStatePagePartSection2(
    BuildContext context,
    dynamic isNotes,
    PayloadDto raw,
    Strings t,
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
                      flowRoute<Object?>(
                        (_) => ThreadScreen(
                          id: raw.string('id')!,
                          peer: '${raw.value('peer_name')}',
                        ),
                      ),
                    )
                    .then((_) => _reload()),
              )
            : (isNotes as bool)
            ? NoteCard(note: raw, t: t, onTap: () => _openNote(raw))
            : DocCard(
                doc: raw,
                t: t,
                onTap: () => _openDoc(raw.string('id')!),
              ),
      ),
    );
  }
}
