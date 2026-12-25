part of '../users_screen.dart';

class _RolesSheet extends StatefulWidget {
  const _RolesSheet({
    required this.user,
    required this.roles,
    required this.cubit,
  });
  final Map<String, dynamic> user;
  final List<String> roles;
  final UsersCubit cubit;
  @override
  State<_RolesSheet> createState() => _RolesSheetState();
}
