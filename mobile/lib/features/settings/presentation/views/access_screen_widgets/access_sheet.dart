part of '../access_screen.dart';

class _AccessSheet extends StatefulWidget {
  const _AccessSheet({
    required this.user,
    required this.options,
    required this.cubit,
  });
  final Map<String, dynamic> user;
  final Map<String, dynamic> options;
  final AccessCubit cubit;
  @override
  State<_AccessSheet> createState() => _AccessSheetState();
}
