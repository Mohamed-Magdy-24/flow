part of '../capabilities_screen.dart';

class CapabilitiesScreen extends StatelessWidget {
  const CapabilitiesScreen({super.key, required this.user});
  final Map<String, dynamic> user;

  @override
  Widget build(BuildContext context) => _buildImpl(context);
}
