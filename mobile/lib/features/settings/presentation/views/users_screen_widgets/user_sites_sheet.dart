part of '../users_screen.dart';

class _UserSitesSheet extends StatefulWidget {
  const _UserSitesSheet({
    required this.user,
    required this.sites,
    required this.cubit,
  });
  final Map<String, dynamic> user;
  final List<Map<String, dynamic>> sites;
  final UsersCubit cubit;
  @override
  State<_UserSitesSheet> createState() => _UserSitesSheetState();
}
