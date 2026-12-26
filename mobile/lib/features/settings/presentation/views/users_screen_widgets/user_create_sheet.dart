part of '../users_screen.dart';

class _UserCreateSheet extends StatefulWidget {
  const _UserCreateSheet({
    required this.roles,
    required this.sites,
    required this.depts,
    required this.cubit,
  });
  final List<String> roles;
  final List<PayloadDto> sites;
  final List<PayloadDto> depts;
  final UsersCubit cubit;
  @override
  State<_UserCreateSheet> createState() => _UserCreateSheetState();
}
