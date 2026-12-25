part of '../access_request_screens.dart';

class _AccessRequestsViewState extends State<_AccessRequestsView> {
  bool _canRoles = false;

  @override
  Widget build(BuildContext context) => _buildImpl(context);

  bool get _isMounted => mounted;
}
