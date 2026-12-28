export 'config_transfer_screen.dart';
export 'eta_settings_screen.dart';
export 'paper_permissions_screen.dart';
export 'roles_admin_screen.dart';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/account_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/audit_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/notification_prefs_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/account_view.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/audit_view.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/delegations_view.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/notification_prefs_view.dart';

/// Account settings, same sections as the web page: profile, what you can do, password and signed-in devices.
class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AccountCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const AccountView(),
  );
}

/// Which events land in the notifications list. Every event the system can emit, same list as the web page, saved one tap at a time.
class NotificationPrefsScreen extends StatelessWidget {
  const NotificationPrefsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => NotificationPrefsCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const NotificationPrefsView(),
  );
}

/// Read-only audit log, for accounts that hold the audit capability. The server enforces it and scopes rows to visible factories.
class AuditScreen extends StatelessWidget {
  const AuditScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AuditCubit(context.read<CollaborationRepository>()),
    child: const AuditView(),
  );
}

/// Delegations: who approves for whom, and when. Gated on admin.delegations; the delegate list is the same contact list the inbox uses.
class DelegationsScreen extends StatelessWidget {
  const DelegationsScreen({
    super.key,
    required this.myId,
    this.myName = '',
    this.canManage = true,
  });

  final bool canManage;
  final String? myId;
  final String myName;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DelegationsCubit(
      context.read<CollaborationRepository>(),
      context.read<NoticeCubit>(),
      canManage: canManage,
    ),
    child: DelegationsView(myId: myId, myName: myName, canManage: canManage),
  );
}
