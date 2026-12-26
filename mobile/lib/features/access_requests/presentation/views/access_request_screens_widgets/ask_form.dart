part of '../access_request_screens.dart';

class _AskForm extends StatefulWidget {
  const _AskForm({required this.opts, required this.me});
  final AccessOptions opts;
  final PayloadDto me;
  @override
  State<_AskForm> createState() => _AskFormState();
}
