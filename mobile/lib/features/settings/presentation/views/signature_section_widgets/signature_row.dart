import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_section_widgets/signature_picture.dart';

/// One kept signature: picture and words share the first line, the
/// actions wrap under them, so a narrow phone or large text never
/// squeezes either.
class SignatureRow extends StatelessWidget {
  const SignatureRow({
    super.key,
    required this.strings,
    required this.item,
    required this.busy,
    required this.onReplace,
  });

  final Strings strings;
  final SignatureItemDto item;
  final bool busy;
  final VoidCallback onReplace;

  Future<void> _rename(BuildContext context) async {
    final cubit = context.read<SignatureCubit>();
    final controller = TextEditingController(text: item.renameText);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(strings('account.signatureRename')),
        content: SingleChildScrollView(
          child: FlowField(
            label: strings('account.signatureLabel'),
      optional: true,
            controller: controller,
            rtlAware: true,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: Text(strings('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: Text(strings('save')),
          ),
        ],
      ),
    );
    if (ok == true) await cubit.rename(item, controller.text);
    controller.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<SignatureCubit>();
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SignatureRowHeader(strings: strings, item: item),
          Wrap(
            spacing: Tk.s1,
            runSpacing: Tk.s1,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              if (item.hasId) ...[
                RoundIconButton(
                  icon: LucideIcons.pencil,
                  tooltip: strings('account.signatureRename'),
                  onPressed: () {
                    if (!busy) _rename(context);
                  },
                ),
                RoundIconButton(
                  icon: LucideIcons.upload,
                  tooltip: strings('account.signatureReplace'),
                  onPressed: () {
                    if (!busy) onReplace();
                  },
                ),
              ],
              if (!item.active && item.hasId)
                TextButton(
                  onPressed: busy ? null : () => cubit.activate(item),
                  child: Text(strings('account.signatureActivate')),
                ),
              RoundIconButton(
                icon: LucideIcons.trash2,
                tooltip: strings('account.signatureRemove'),
                onPressed: () {
                  if (!busy) cubit.remove(item);
                },
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// The signature image beside its name, its active badge and its status.
class SignatureRowHeader extends StatelessWidget {
  const SignatureRowHeader({super.key, required this.strings, required this.item});

  final Strings strings;
  final SignatureItemDto item;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Flexible(child: SignaturePicture(bytes: item.image)),
      const SizedBox(width: Tk.s3),
      Expanded(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (item.active) FlowBadge(strings('active'), tone: Tone.success),
            Text(
              item.labelFor(strings),
              style: flowText(Tk.tSm, w: FontWeight.w600),
            ),
            Text(
              item.statusLabel(strings),
              style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
            ),
          ],
        ),
      ),
    ],
  );
}
