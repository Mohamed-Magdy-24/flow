import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/widgets/signature_pad.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';

/// My signatures, on the account page like the web card: every signature
/// kept on the account, the active one marked, and a new one drawn or
/// taken from a photo. A photo is only ever a way in — what is previewed,
/// saved and shown afterwards is the extracted signature alone.
class SignatureSection extends StatelessWidget {
  const SignatureSection({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => SignatureCubit(context.read<ProfileRepository>(), context.read<NoticeCubit>()),
        child: const _SignatureView(),
      );
}

class _SignatureView extends StatefulWidget {
  const _SignatureView();
  @override
  State<_SignatureView> createState() => _SignatureViewState();
}

class _SignatureViewState extends State<_SignatureView> {
  Strings get t => context.read<LocaleCubit>().state;

  /// Bumped when a photo draft replaces the pad, so the pad starts empty
  /// instead of showing strokes that are no longer the draft.
  int _padEpoch = 0;
  final _label = TextEditingController();
  bool _activateOnAdd = true;
  JsonMap? _replacing;

  @override
  void dispose() {
    _label.dispose();
    super.dispose();
  }

  Future<void> _rename(SignatureCubit cubit, JsonMap item) async {
    final controller = TextEditingController(text: '${item['label'] ?? ''}');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('account.signatureRename')),
        content: SingleChildScrollView(child: FlowField(label: t('account.signatureLabel'), controller: controller, rtlAware: true)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('save'))),
        ],
      ),
    );
    if (ok == true) await cubit.rename(item, controller.text);
    controller.dispose();
  }

  Future<void> _uploadPhoto() async {
    final cubit = context.read<SignatureCubit>();
    final notice = context.read<NoticeCubit>();
    fp.PlatformFile? f;
    try {
      // The image picker is the camera and the gallery, as the platform offers them.
      f = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      notice.show('attachments.pickerUnavailable');
      return;
    }
    if (f == null) return; // Nothing chosen: that is a cancel, not a failure.
    final bytes = await f.readAsBytes();
    if (bytes.length > 20 * 1024 * 1024) {
      notice.show('actionsSignatureTooLarge');
      return;
    }
    if (await cubit.draftFromPhoto(bytes) && mounted) {
      setState(() => _padEpoch++);
    }
  }

  Widget _picture(List<int>? bytes, {double height = 64}) => LayoutBuilder(
        builder: (context, box) => Container(
        height: height,
        width: box.maxWidth.isFinite ? box.maxWidth.clamp(0.0, 200.0) : 140,
        padding: const EdgeInsets.symmetric(horizontal: Tk.s3, vertical: Tk.s2),
        decoration: BoxDecoration(
          // Signatures are ink on paper; they read on white in either theme.
          color: const Color(0xFFFFFFFF),
          border: Border.all(color: Palette.borderStrong),
          borderRadius: BorderRadius.circular(Tk.rMd),
        ),
        child: bytes == null
            ? const Icon(LucideIcons.penLine, size: 20, color: Color(0xFF111111))
            : Image.memory(Uint8List.fromList(bytes), fit: BoxFit.contain, errorBuilder: (_, _, _) => const Icon(LucideIcons.penLine, size: 20, color: Color(0xFF111111))),
        ),
      );

  Widget _row(SignatureCubit cubit, SignatureState state, JsonMap item) {
    final active = SignatureCubit.isActive(item);
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s3),
      // Picture and words share the first line; the actions wrap under
      // them, so a narrow phone or large text never squeezes either.
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Row(children: [
          Flexible(child: _picture(state.images[SignatureCubit.keyOf(item)])),
          const SizedBox(width: Tk.s3),
          Expanded(
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              if (active) FlowBadge(t('active'), tone: Tone.success),
              Text('${item['label'] ?? t('account.signatureTitle')}',
                  style: flowText(Tk.tSm, w: FontWeight.w600)),
              Text(active ? t('account.signatureOnFile') : t('account.signatureNotActive'),
                  style: flowText(Tk.tXs, color: Palette.muted, height: 1.5)),
            ]),
          ),
        ]),
        Wrap(spacing: Tk.s1, runSpacing: Tk.s1, crossAxisAlignment: WrapCrossAlignment.center, children: [
        if (item['id'] != null) ...[
          RoundIconButton(
            icon: LucideIcons.pencil,
            tooltip: t('account.signatureRename'),
            onPressed: () {
              if (!state.busy) _rename(cubit, item);
            },
          ),
          RoundIconButton(
            icon: LucideIcons.upload,
            tooltip: t('account.signatureReplace'),
            onPressed: () {
              if (!state.busy) {
                cubit.clearDraft();
                setState(() {
                  _replacing = item;
                  _padEpoch++;
                });
              }
            },
          ),
        ],
        if (!active && item['id'] != null)
          TextButton(
            onPressed: state.busy ? null : () => cubit.activate(item),
            child: Text(t('account.signatureActivate')),
          ),
          RoundIconButton(
            icon: LucideIcons.trash2,
            tooltip: t('account.signatureRemove'),
            onPressed: () {
              if (!state.busy) cubit.remove(item);
            },
          ),
        ]),
      ]),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<SignatureCubit>();
    return BlocBuilder<SignatureCubit, SignatureState>(
      builder: (context, state) => FlowCard(
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('account.signatureTitle'), style: flowText(Tk.tMd, w: FontWeight.w600)),
          const SizedBox(height: Tk.s1),
          Text(t('account.signatureBody'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
          if (state.loading)
            const Padding(padding: EdgeInsets.only(top: Tk.s3), child: Center(child: FlowLoading(size: 56)))
          else if (state.failure != null)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s3),
              child: FlowFailed(message: state.failure!.sentence(t), onRetry: cubit.load, retryLabel: t('retry')),
            )
          else if (state.items.isEmpty)
            Padding(
              padding: const EdgeInsets.only(top: Tk.s3),
              child: Text(t('account.signatureNone'), style: flowText(Tk.tSm, color: Palette.muted)),
            )
          else
            for (final item in state.items) _row(cubit, state, item),
          const SizedBox(height: Tk.s4),
          SignaturePad(key: ValueKey(_padEpoch), t: t, onChanged: cubit.draftDrawn),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: TextButton.icon(
              onPressed: state.busy ? null : _uploadPhoto,
              icon: const Icon(LucideIcons.upload, size: 16),
              label: Text(t('actionsSignatureUpload')),
            ),
          ),
          if (state.draft != null) ...[
            const SizedBox(height: Tk.s2),
            // The extracted signature alone, exactly as it will be stored.
            _picture(state.draft, height: 88),
          ],
          if (_replacing == null) ...[
            const SizedBox(height: Tk.s3),
            FlowField(label: t('account.signatureLabel'), hint: t('account.signatureLabelPlaceholder'), controller: _label, rtlAware: true),
            Material(
              type: MaterialType.transparency,
              child: CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                controlAffinity: ListTileControlAffinity.leading,
                title: Text(t('account.signatureActivateOnAdd'), style: flowText(Tk.tSm)),
                value: _activateOnAdd,
                onChanged: (v) => setState(() => _activateOnAdd = v ?? false),
              ),
            ),
          ] else
            Padding(
              padding: const EdgeInsets.only(top: Tk.s3),
              child: Text(t('account.signatureReplaceTitle').replaceAll('{label}', '${_replacing!['label'] ?? ''}'),
                  style: flowText(Tk.tSm, color: Palette.muted)),
            ),
          const SizedBox(height: Tk.s3),
          Wrap(spacing: Tk.s2, runSpacing: Tk.s2, crossAxisAlignment: WrapCrossAlignment.center, children: [
            FilledButton(
              onPressed: state.draft == null || state.busy
                  ? null
                  : () async {
                      await cubit.saveDraft(label: _label.text, activate: _activateOnAdd, replacingId: _replacing?['id']?.toString());
                      if (mounted) {
                        setState(() {
                          _replacing = null;
                          _label.clear();
                        });
                      }
                    },
              child: Text(_replacing == null ? t('account.signatureSave') : t('account.signatureReplace')),
            ),
            if (_replacing != null)
              TextButton(
                onPressed: state.busy
                    ? null
                    : () {
                        cubit.clearDraft();
                        setState(() => _replacing = null);
                      },
                child: Text(t('cancel')),
              ),
          ]),
        ]),
      ),
    );
  }
}
