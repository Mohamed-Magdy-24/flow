import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/presentation/dtos/messages_view_dto.dart';

/// Pick who to message: a search field over the people the server lets
/// this account talk to.
class ContactSheet extends StatefulWidget {
  const ContactSheet({super.key, required this.contacts, required this.t});
  final List<ContactDto> contacts;
  final Strings t;

  @override
  State<ContactSheet> createState() => _ContactSheetState();
}

class _ContactSheetState extends State<ContactSheet> {
  final _query = TextEditingController();

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final layout = ContactSheetLayoutDto.fromMetrics(
      screenHeight: MediaQuery.sizeOf(context).height,
      keyboard: MediaQuery.of(context).viewInsets.bottom,
    );
    final dto = ContactSheetDto.fromContacts(
      widget.contacts,
      query: _query.text,
      strings: widget.t,
    );
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SizedBox(
        height: layout.height,
        child: Column(
          children: [
            FlowField(
              label: widget.t('searchPeople'),
              controller: _query,
              rtlAware: true,
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            Expanded(
              child: ContactList(strings: widget.t, dto: dto),
            ),
          ],
        ),
      ),
    );
  }
}

/// The people the search shows, or the no-matches note.
class ContactList extends StatelessWidget {
  const ContactList({super.key, required this.strings, required this.dto});

  final Strings strings;
  final ContactSheetDto dto;

  @override
  Widget build(BuildContext context) => dto.isEmpty
      ? FlowEmptyView(message: strings('noMatches'))
      : ListView.builder(
          itemCount: dto.shown.length,
          itemBuilder: (context, index) =>
              ContactTile(contact: dto.shown[index]),
        );
}

class ContactTile extends StatelessWidget {
  const ContactTile({super.key, required this.contact});

  final ContactRowDto contact;

  @override
  Widget build(BuildContext context) => ListTile(
    title: Text(contact.fullName, style: flowText(Tk.tMd, w: FontWeight.w600)),
    subtitle: Text(
      contact.rolesLabel,
      style: flowText(Tk.tXs, color: Palette.muted),
    ),
    onTap: () => context.safePop<Object?>(contact.contact),
  );
}
