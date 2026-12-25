part of '../archive_screens.dart';

class _AddForm extends StatefulWidget {
  const _AddForm({required this.sites});
  final List<Map<String, dynamic>> sites;
  @override
  State<_AddForm> createState() => _AddFormState();
}
