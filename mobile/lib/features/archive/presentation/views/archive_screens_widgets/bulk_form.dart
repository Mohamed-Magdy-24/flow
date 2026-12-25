part of '../archive_screens.dart';

class _BulkForm extends StatefulWidget {
  const _BulkForm({required this.sites});
  final List<Map<String, dynamic>> sites;
  @override
  State<_BulkForm> createState() => _BulkFormState();
}
