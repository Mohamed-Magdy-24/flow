import 'dart:async';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The approve action, when the server allows it. Tapping it settles a check
/// in place ([InPlaceConfirmation]) so the tap is acknowledged before the
/// signature dialog opens; dismissing the dialog brings the button back.
class DocumentApproveButton extends StatefulWidget {
  const DocumentApproveButton({
    super.key,
    required this.t,
    required this.onApprove,
  });

  final Strings t;
  final VoidCallback onApprove;

  @override
  State<DocumentApproveButton> createState() => _DocumentApproveButtonState();
}

class _DocumentApproveButtonState extends State<DocumentApproveButton> {
  Timer? _settle;
  bool _confirmed = false;

  @override
  void dispose() {
    _settle?.cancel();
    super.dispose();
  }

  void _press() {
    _settle?.cancel();
    setState(() => _confirmed = true);
    widget.onApprove();
    _settle = Timer(const Duration(milliseconds: 900), () {
      if (mounted) setState(() => _confirmed = false);
    });
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s4),
    child: DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Tk.rMd),
        boxShadow: Palette.shadowPill,
      ),
      child: _confirmed
          ? Padding(
              padding: const EdgeInsets.symmetric(vertical: Tk.s3),
              child: Center(
                child: InPlaceConfirmation(label: widget.t('approve')),
              ),
            )
          : FilledButton.icon(
              onPressed: _press,
              icon: const Icon(LucideIcons.check, size: 16),
              label: Text(widget.t('approve')),
            ),
    ),
  );
}
