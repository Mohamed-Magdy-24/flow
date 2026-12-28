import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/text_entry_cubit.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/presentation/dtos/messages_view_dto.dart';

/// Pick who to message: a search field over the people the server lets
/// this account talk to.
class ContactSheet extends StatelessWidget {
  const ContactSheet({super.key, required this.contacts, required this.t});
  final List<ContactDto> contacts;
  final Strings t;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => TextEntryCubit(),
    child: ContactSheetBody(contacts: contacts, t: t),
  );
}

/// The sheet's body; the search query lives in [TextEntryCubit].
class ContactSheetBody extends StatelessWidget {
  const ContactSheetBody({super.key, required this.contacts, required this.t});
  final List<ContactDto> contacts;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final layout = ContactSheetLayoutDto.fromMetrics(
      screenHeight: MediaQuery.sizeOf(context).height,
      keyboard: MediaQuery.of(context).viewInsets.bottom,
    );
    return BlocSelector<TextEntryCubit, String, String>(
      selector: (state) => state,
      builder: (context, query) {
        final dto = ContactSheetDto.fromContacts(
          contacts,
          query: query,
          strings: t,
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
                  label: t('searchPeople'),
                  initialValue: query,
                  rtlAware: true,
                  onChanged: context.read<TextEntryCubit>().changed,
                ),
                const SizedBox(height: Tk.s3),
                Expanded(
                  child: ContactList(strings: t, dto: dto),
                ),
              ],
            ),
          ),
        );
      },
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
    onTap: () => FlowPop.safePop<Object?>(context, contact.contact),
  );
}
