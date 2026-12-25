part of '../messages_screens.dart';

class _ContactSheet extends StatefulWidget {
  const _ContactSheet({required this.contacts, required this.t});
  final List<Map<String, dynamic>> contacts;
  final Strings t;
  @override
  State<_ContactSheet> createState() => _ContactSheetState();
}
