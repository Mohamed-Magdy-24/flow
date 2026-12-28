import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/signature_pad.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_panel_widgets/signature_list.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_panel_widgets/signature_draft_actions.dart';

/// The signatures card: the kept signatures, the pad (or a photo) for a
/// new one, and the save that names and optionally activates it — or
/// replaces the chosen signature's picture in place. The pad epoch, the
/// activate choice, the replace target and the name controller live in
/// [SignatureCubit]; only the platform photo picker stays here.
class SignatureView extends StatelessWidget {
  const SignatureView({super.key});

  Future<void> _uploadPhoto(BuildContext context) async {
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
    await cubit.draftFromPhoto(bytes);
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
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
          SignatureList(strings: strings, onReplace: cubit.startReplacing),
          const SizedBox(height: Tk.s4),
          BlocSelector<SignatureCubit, SignatureState, int>(
            selector: (state) => state.padEpoch,
            builder: (context, padEpoch) => SignaturePad(
              key: ValueKey(padEpoch),
              t: strings,
              onChanged: cubit.draftDrawn,
            ),
          ),
          BlocSelector<
            SignatureCubit,
            SignatureState,
            ({bool activateOnAdd, SignatureItemDto? replacing})
          >(
            selector: (state) => (
              activateOnAdd: state.activateOnAdd,
              replacing: state.replacing,
            ),
            builder: (context, draft) => SignatureDraftActions(
              strings: strings,
              label: cubit.label,
              activateOnAdd: draft.activateOnAdd,
              replacing: draft.replacing,
              onUploadPhoto: () => _uploadPhoto(context),
              onActivateChanged: cubit.setActivateOnAdd,
              onSaved: cubit.draftSaveFinished,
              onCancelReplace: cubit.cancelReplace,
            ),
          ),
        ],
      ),
    );
  }
}
