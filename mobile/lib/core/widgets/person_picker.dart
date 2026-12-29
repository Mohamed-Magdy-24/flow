import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/domain/entities/staff_directory.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/person_picker_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';

export 'person_picker_dto.dart';

/// Bottom sheet that lists the staff directory and returns the chosen user id.
Future<String?> pickPerson(BuildContext context, {String? title}) {
  final t = context.read<LocaleCubit>().state;
  return showModalBottomSheet<String>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    builder: (_) => BlocProvider(
      create: (context) => ResourceCubit<List<DirectoryPerson>>(
        context.read<CollaborationRepository>().directory,
      ),
      child: PersonSheet(title: title ?? t('g.choose')),
    ),
  );
}

/// The directory sheet: a search field over the staff list.
class PersonSheet extends StatefulWidget {
  const PersonSheet({super.key, required this.title});

  final String title;

  @override
  State<PersonSheet> createState() => _PersonSheetState();
}

class _PersonSheetState extends State<PersonSheet> {
  final _q = TextEditingController();

  @override
  void dispose() {
    _q.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SizedBox(
        height: personSheetHeight(
          screenHeight: MediaQuery.sizeOf(context).height,
          keyboardHeight: MediaQuery.of(context).viewInsets.bottom,
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            PersonPickerHead(
              title: widget.title,
              query: _q,
              strings: t,
              onQueryChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            Expanded(
              child:
                  BlocSelector<
                    ResourceCubit<List<DirectoryPerson>>,
                    ResourceState<List<DirectoryPerson>>,
                    PersonPickerDto
                  >(
                    selector: (state) => PersonPickerDto.fromState(
                      state,
                      query: _q.text.trim().toLowerCase(),
                      strings: t,
                    ),
                    builder: (context, dto) => switch (dto.phase) {
                      PersonPickerPhase.loading => const FlowLoadingView(
                        inCard: true,
                      ),
                      PersonPickerPhase.failed => FlowErrorView(
                        message: dto.failureLabel!,
                      ),
                      PersonPickerPhase.ready => ListView.builder(
                        itemCount: dto.rows.length,
                        itemBuilder: (context, index) => PersonRow(
                          person: dto.rows[index],
                          onTap: () =>
                              Navigator.pop(context, dto.rows[index].id),
                        ),
                      ),
                    },
                  ),
            ),
          ],
        ),
      ),
    );
  }
}

/// One person row in the directory sheet.
class PersonRow extends StatelessWidget {
  const PersonRow({super.key, required this.person, required this.onTap});

  final PersonRowDto person;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: FlowCard(
      padding: const EdgeInsets.all(Tk.s3),
      onTap: onTap,
      child: Row(
        children: [
          Icon(LucideIcons.user, size: 16, color: Palette.muted),
          const SizedBox(width: Tk.s3),
          Expanded(child: Text(person.name, style: flowText(Tk.tSm))),
        ],
      ),
    ),
  );
}

/// The sheet's icon, title and search box.
class PersonPickerHead extends StatelessWidget {
  const PersonPickerHead({
    super.key,
    required this.title,
    required this.query,
    required this.strings,
    required this.onQueryChanged,
  });

  final String title;
  final TextEditingController query;
  final Strings strings;
  final ValueChanged<String> onQueryChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Row(
        children: [
          const Icon(LucideIcons.users, size: 18),
          const SizedBox(width: Tk.s2),
          Expanded(
            child: Text(title, style: flowText(Tk.tLg, w: FontWeight.w600)),
          ),
        ],
      ),
      const SizedBox(height: Tk.s3),
      FlowField(
        label: strings('search'),
        controller: query,
        rtlAware: true,
        onChanged: onQueryChanged,
      ),
      const SizedBox(height: Tk.s3),
    ],
  );
}
