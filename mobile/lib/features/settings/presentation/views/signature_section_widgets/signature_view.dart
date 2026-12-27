import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/signature_pad.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_section_widgets/signature_list.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_section_widgets/signature_draft_actions.dart';

/// The signatures card: the kept signatures, the pad (or a photo) for a
/// new one, and the save that names and optionally activates it — or
/// replaces the chosen signature's picture in place.
class SignatureView extends StatefulWidget {
  const SignatureView({super.key});

  @override
  State<SignatureView> createState() => _SignatureViewState();
}

class _SignatureViewState extends State<SignatureView> {
  /// Bumped when a photo draft replaces the pad, so the pad starts empty
  /// instead of showing strokes that are no longer the draft.
  int _padEpoch = 0;
  final _label = TextEditingController();
  bool _activateOnAdd = true;
  SignatureItemDto? _replacing;

  Strings get _strings => context.read<LocaleCubit>().state;

  @override
  void dispose() {
    _label.dispose();
    super.dispose();
  }

  Future<void> _uploadPhoto() async {
    final cubit = context.read<SignatureCubit>();
    final notice = context.read<NoticeCubit>();
    fp.PlatformFile? file;
    try {
      // The image picker is the camera and the gallery, as the platform offers them.
      file = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return;
    }
    if (file == null) {
      return; // Nothing chosen: that is a cancel, not a failure.
    }
    final bytes = await file.readAsBytes();
    if (bytes.length > 20 * 1024 * 1024) {
      notice.show('actionsSignatureTooLarge');
      return;
    }
    if (await cubit.draftFromPhoto(bytes) && mounted) {
      setState(() => _padEpoch++);
    }
  }

  void _startReplacing(SignatureItemDto item) {
    context.read<SignatureCubit>().clearDraft();
    setState(() {
      _replacing = item;
      _padEpoch++;
    });
  }

  @override
  Widget build(BuildContext context) {
    final strings = _strings;
    final cubit = context.read<SignatureCubit>();
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            strings('account.signatureTitle'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            strings('account.signatureBody'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
          SignatureList(strings: strings, onReplace: _startReplacing),
          const SizedBox(height: Tk.s4),
          SignaturePad(
            key: ValueKey(_padEpoch),
            t: strings,
            onChanged: cubit.draftDrawn,
          ),
          SignatureDraftActions(
            strings: strings,
            label: _label,
            activateOnAdd: _activateOnAdd,
            replacing: _replacing,
            onUploadPhoto: _uploadPhoto,
            onActivateChanged: (value) =>
                setState(() => _activateOnAdd = value),
            onSaved: () => setState(() {
              _replacing = null;
              _label.clear();
            }),
            onCancelReplace: () => setState(() => _replacing = null),
          ),
        ],
      ),
    );
  }
}
