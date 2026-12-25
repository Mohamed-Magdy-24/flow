part of '../users_screen.dart';

class UsersScreen extends StatelessWidget {
  const UsersScreen({
    super.key,
    required this.roleCatalog,
    this.roleDetails = const [],
    this.eff = const {},
    this.myId,
  });
  final Map<String, dynamic> eff;
  final String? myId;
  final List<String> roleCatalog;

  /// The catalogue rows behind [roleCatalog] (code + flags) from /me; empty in tests
  /// and offline, where the seeded fallback flags answer instead.
  final List<Map<String, dynamic>> roleDetails;

  @override
  Widget build(BuildContext context) => _buildImpl(context);
}
