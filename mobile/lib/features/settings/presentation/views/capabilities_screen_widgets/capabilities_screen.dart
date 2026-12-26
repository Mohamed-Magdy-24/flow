part of '../capabilities_screen.dart';

class CapabilitiesScreen extends StatelessWidget {
  const CapabilitiesScreen({super.key, required this.user});
  final PayloadDto user;

  @override
  Widget build(BuildContext context) => _buildImpl(context);
}
