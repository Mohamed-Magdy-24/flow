part of '../cycle_board_screen.dart';

class CycleBoardScreen extends StatefulWidget {
  const CycleBoardScreen({
    super.key,
    required this.typeCode,
    required this.title,
  });
  final String typeCode;
  final String title;

  @override
  State<CycleBoardScreen> createState() => _CycleBoardScreenState();
}
