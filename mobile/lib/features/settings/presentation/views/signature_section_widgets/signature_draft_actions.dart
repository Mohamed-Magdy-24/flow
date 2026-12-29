import 'dart:typed_data';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_section_widgets/signature_picture.dart';

/// The draft's preview, its name/activate choices (or the replace
/// heading), and the save row.
class SignatureDraftActions extends StatelessWidget {
  const SignatureDraftActions({
    super.key,
    required this.strings,
    required this.label,
    required this.activateOnAdd,
    required this.replacing,
    required this.onUploadPhoto,
    required this.onActivateChanged,
    required this.onSaved,
    required this.onCancelReplace,
  });

  final Strings strings;
  final TextEditingController label;
  final bool activateOnAdd;
  final SignatureItemDto? replacing;
  final VoidCallback onUploadPhoto;
  final ValueChanged<bool> onActivateChanged;
  final VoidCallback onSaved;
  final VoidCallback onCancelReplace;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<SignatureCubit>();
    return BlocSelector<SignatureCubit, SignatureState, (Uint8List?, bool)>(
      selector: (state) => (state.draft, state.busy),
      builder: (context, draftState) {
        final (draft, busy) = draftState;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: TextButton.icon(
                onPressed: busy ? null : onUploadPhoto,
                icon: const Icon(LucideIcons.upload, size: 16),
                label: Text(strings('actionsSignatureUpload')),
              ),
            ),
            if (draft != null) ...[
              const SizedBox(height: Tk.s2),
              // The extracted signature alone, exactly as it will be stored.
              SignaturePicture(bytes: draft, height: 88),
            ],
            if (replacing == null) ...[
              const SizedBox(height: Tk.s3),
              SignatureDraftFields(
                strings: strings,
                label: label,
                activateOnAdd: activateOnAdd,
                onActivateChanged: onActivateChanged,
              ),
            ] else
              Padding(
                padding: const EdgeInsets.only(top: Tk.s3),
                child: Text(
                  replacing!.replaceTitle(strings),
                  style: flowText(Tk.tSm, color: Palette.muted),
                ),
              ),
            const SizedBox(height: Tk.s3),
            _SignatureSaveRow(
              strings: strings,
              canSave: draft != null && !busy,
              busy: busy,
              replacing: replacing,
              onSave: () async {
                await cubit.saveDraft(
                  label: label.text,
                  activate: activateOnAdd,
                  replacingId: replacing?.id,
                );
                if (context.mounted) onSaved();
              },
              onCancelReplace: () {
                cubit.clearDraft();
                onCancelReplace();
              },
            ),
          ],
        );
      },
    );
  }
}

/// The save button (add or replace) and cancelling a replace.
class _SignatureSaveRow extends StatelessWidget {
  const _SignatureSaveRow({
    required this.strings,
    required this.canSave,
    required this.busy,
    required this.replacing,
    required this.onSave,
    required this.onCancelReplace,
  });

  final Strings strings;
  final bool canSave;
  final bool busy;
  final SignatureItemDto? replacing;
  final VoidCallback onSave;
  final VoidCallback onCancelReplace;

  @override
  Widget build(BuildContext context) {
    return Wrap(
      spacing: Tk.s2,
      runSpacing: Tk.s2,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: [
        FilledButton(
          onPressed: canSave ? onSave : null,
          child: Text(
            replacing == null
                ? strings('account.signatureSave')
                : strings('account.signatureReplace'),
          ),
        ),
        if (replacing != null)
          TextButton(
            onPressed: busy ? null : onCancelReplace,
            child: Text(strings('cancel')),
          ),
      ],
    );
  }
}

/// The name the signature is saved under, and whether it activates as soon as
/// it is added.
class SignatureDraftFields extends StatelessWidget {
  const SignatureDraftFields({
    super.key,
    required this.strings,
    required this.label,
    required this.activateOnAdd,
    required this.onActivateChanged,
  });

  final Strings strings;
  final TextEditingController label;
  final bool activateOnAdd;
  final ValueChanged<bool> onActivateChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      FlowField(
        label: strings('account.signatureLabel'),
        hint: strings('account.signatureLabelPlaceholder'),
        controller: label,
        rtlAware: true,
      ),
      Material(
        type: MaterialType.transparency,
        child: CheckboxListTile(
          contentPadding: EdgeInsets.zero,
          controlAffinity: ListTileControlAffinity.leading,
          title: Text(
            strings('account.signatureActivateOnAdd'),
            style: flowText(Tk.tSm),
          ),
          value: activateOnAdd,
          onChanged: (value) => onActivateChanged(value ?? false),
        ),
      ),
    ],
  );
}
