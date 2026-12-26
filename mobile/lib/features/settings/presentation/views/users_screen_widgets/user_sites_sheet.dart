part of '../users_screen.dart';

class _UserSitesSheet extends StatefulWidget {
  const _UserSitesSheet({
    required this.user,
    required this.sites,
    required this.cubit,
  });
  final PayloadDto user;
  final List<PayloadDto> sites;
  final UsersCubit cubit;
  @override
  State<_UserSitesSheet> createState() => _UserSitesSheetState();
}
