part of '../archive_screens.dart';

/// Calendar day picker shared by both sheets.
Future<DateTime?> _pickDay(BuildContext context) => showDatePicker(
  context: context,
  initialDate: DateTime.now(),
  firstDate: DateTime(1900),
  lastDate: DateTime(2100),
);
