part of '../settings_screens.dart';

class _DelegationForm extends StatefulWidget {
  const _DelegationForm({
    required this.contacts,
    required this.myId,
    required this.myName,
  });
  final List<Map<String, dynamic>> contacts;
  final String? myId;
  final String myName;
  @override
  State<_DelegationForm> createState() => _DelegationFormState();
}
