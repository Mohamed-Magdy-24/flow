import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/domain/role_detail_dto.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/users_screen_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/users_screen_widgets/users_body.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Users: create people, edit their roles and factories. admin.userRoles only.
class UsersScreen extends StatelessWidget {
  const UsersScreen({
    super.key,
    required this.roleCatalog,
    this.roleDetails = const [],
    this.eff = const EffectiveCapabilitiesDto.empty(),
    this.myId,
  });

  final EffectiveCapabilitiesDto eff;
  final String? myId;
  final List<String> roleCatalog;

  /// The catalogue rows behind [roleCatalog] (code + flags) from /me; empty in tests
  /// and offline, where the seeded fallback flags answer instead.
  final List<RoleDetailDto> roleDetails;

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    final permissions = UsersScreenDto.fromAccess(
      effective: eff,
      roleCatalog: roleCatalog,
      roleDetails: roleDetails,
      fallbackRoleDetails: AppConfig.fallbackRoleDetails,
    );
    return BlocProvider(
      create: (context) => UsersCubit(
        context.read<AdminRepository>(),
        includeDisabled: permissions.includeDisabled,
      ),
      child: Scaffold(
        appBar: adminBar(strings, context),
        body: UsersBody(strings: strings, permissions: permissions, myId: myId),
      ),
    );
  }
}
