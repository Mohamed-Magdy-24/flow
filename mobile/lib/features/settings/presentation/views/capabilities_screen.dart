import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen_widgets/capabilities_body.dart';

/// Per-user allow/deny on top of position roles, global or limited to one factory. Same model as the web dialog: default follows the roles, then the global override.
class CapabilitiesScreen extends StatelessWidget {
  const CapabilitiesScreen({super.key, required this.user});

  final PayloadDto user;

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    final person = SettingsUserDto.fromPayload(user);
    return BlocProvider(
      create: (context) => CapabilitiesCubit(
        context.read<AdminRepository>(),
        context.read<ProfileRepository>(),
        userId: person.id,
        roleCodes: person.roleCodes,
      ),
      child: CapabilitiesBody(strings: strings, user: person),
    );
  }
}
