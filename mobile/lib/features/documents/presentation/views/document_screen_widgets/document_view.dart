part of '../document_screen.dart';

class _DocumentView extends StatelessWidget {
  const _DocumentView();

  /// The web's rule for a return or a cancel reason: at least 10 characters, at most 2000.
  static bool _commentOk(String text) {
    final trimmed = text.trim();
    return trimmed.length >= 10 && trimmed.length <= 2000;
  }

  @override
  Widget build(BuildContext context) => _buildImpl(context);
}
