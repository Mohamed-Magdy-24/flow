part of '../access_request_screens.dart';

/// Edit-and-approve: the full final grant, prefilled with the current access plus what was asked.
class _EditGrantSheet extends StatefulWidget {
  const _EditGrantSheet({
    required this.request,
    required this.opts,
    required this.canRoles,
  });
  final Map<String, dynamic> request;
  final AccessOptions opts;
  final bool canRoles;
  @override
  State<_EditGrantSheet> createState() => _EditGrantSheetState();
}
