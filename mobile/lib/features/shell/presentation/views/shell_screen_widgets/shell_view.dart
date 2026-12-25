part of '../shell_screen.dart';

class _ShellView extends StatefulWidget {
  const _ShellView({this.now});

  final DateTime Function()? now;
  @override
  State<_ShellView> createState() => _ShellViewState();
}
