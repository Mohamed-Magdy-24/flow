import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegation_form_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/delegation_form.dart';

/// The new-delegation sheet, with its form cubit.
class DelegationSheet extends StatelessWidget {
  const DelegationSheet({
    super.key,
    required this.contacts,
    required this.myId,
    required this.myName,
  });

  final List<DelegationPersonDto> contacts;
  final String? myId;
  final String myName;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DelegationFormCubit(
      context.read<CollaborationRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: DelegationForm(contacts: contacts, myId: myId, myName: myName),
  );
}
