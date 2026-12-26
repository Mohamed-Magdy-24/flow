import 'dart:async';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

/// .field: label above, 44px control, 12px radius, strong border.
/// For password fields (obscure), [showLabel] and [hideLabel] enable the show/hide icon at the end of the field.
class FlowField extends StatefulWidget {
  const FlowField({
    super.key,
    required this.label,
    required this.controller,
    this.hint,
    this.obscure = false,
    this.showLabel,
    this.hideLabel,
    this.keyboard,
    this.onSubmitted,
    this.onChanged,
    this.rtlAware = false,
    this.maxLines = 1,
    this.textAlign,
    this.errorText,
    this.textInputAction,
    this.focusNode,
  });

  /// The refusal for this field alone, shown under it in red. An error that
  /// only appears at the bottom of a long form is an error nobody finds.
  final String? errorText;

  /// What the keyboard's action key does. Unset, a single-line field offers
  /// Next (moving to the following field) and a field that submits on Enter
  /// offers Done, so a form can be walked from the keyboard alone.
  final TextInputAction? textInputAction;
  final FocusNode? focusNode;
  final ValueChanged<String>? onChanged;
  final bool rtlAware;

  /// Where the text sits inside the field. A number belongs on the same edge as the web's: the
  /// right in Arabic, the left in English. Left unset, a field follows its own direction, which put
  /// a count on the left edge of a right-to-left form.
  final TextAlign? textAlign;
  final String label;
  final TextEditingController controller;
  final String? hint;
  final bool obscure;
  final String? showLabel;
  final String? hideLabel;
  final TextInputType? keyboard;
  final ValueChanged<String>? onSubmitted;

  /// 1 for a single line, more (or null) for a comment the person writes across lines.
  final int? maxLines;
  @override
  State<FlowField> createState() => _FlowFieldState();
}

class _FlowFieldState extends State<FlowField> {
  bool _visible = false;
  Timer? _visibleTimer;
  FocusNode? _ownNode;
  FocusNode get _node => widget.focusNode ?? (_ownNode ??= FocusNode());

  @override
  void initState() {
    super.initState();
    _node.addListener(_keepVisible);
  }

  @override
  void dispose() {
    _visibleTimer?.cancel();
    _node.removeListener(_keepVisible);
    _ownNode?.dispose();
    super.dispose();
  }

  /// On a small screen the keyboard covers the lower half of the form, and
  /// the field being typed in -- often reached by the keyboard's Next key --
  /// can sit underneath it. Once the keyboard has risen, scroll the focused
  /// field into the space above it.
  void _keepVisible() {
    _visibleTimer?.cancel();
    if (!_node.hasFocus) return;
    _visibleTimer = Timer(const Duration(milliseconds: 320), () {
      if (!mounted || !_node.hasFocus) return;
      if (MediaQuery.viewInsetsOf(context).bottom <= 0) return;
      Scrollable.ensureVisible(
        context,
        alignment: 0.15,
        duration: const Duration(milliseconds: 200),
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    final f = widget;
    final canReveal = f.obscure && f.showLabel != null && f.hideLabel != null;
    OutlineInputBorder b(Color c, [double w = 1]) => OutlineInputBorder(
      borderRadius: BorderRadius.circular(Tk.rMd),
      borderSide: BorderSide(color: c, width: w),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          f.label,
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s2),
        TextField(
          controller: f.controller,
          focusNode: _node,
          textInputAction:
              f.textInputAction ??
              (f.maxLines != 1
                  ? TextInputAction.newline
                  : f.onSubmitted != null
                  ? TextInputAction.done
                  : TextInputAction.next),
          obscureText: f.obscure && !_visible,
          keyboardType: f.keyboard,
          maxLines: f.maxLines,
          onSubmitted: f.onSubmitted,
          onChanged: f.onChanged,
          textDirection: f.rtlAware ? null : TextDirection.ltr,
          textAlign: f.textAlign ?? TextAlign.start,
          style: flowText(Tk.tSm),
          cursorColor: Palette.accent,
          decoration: InputDecoration(
            hintText: f.hint,
            hintStyle: flowText(Tk.tSm, color: Palette.subtle),
            isDense: true,
            filled: true,
            fillColor: Palette.surface,
            constraints: const BoxConstraints(minHeight: Tk.control),
            contentPadding: const EdgeInsets.symmetric(
              horizontal: Tk.s3,
              vertical: 13,
            ),
            suffixIcon: canReveal
                ? IconButton(
                    tooltip: _visible ? f.hideLabel : f.showLabel,
                    icon: Icon(
                      _visible ? Icons.visibility_off : Icons.visibility,
                      size: 18,
                      color: Palette.muted,
                    ),
                    onPressed: () => setState(() => _visible = !_visible),
                  )
                : null,
            errorText: f.errorText,
            errorStyle: flowText(Tk.tXs, color: Palette.danger),
            border: b(Palette.borderStrong),
            enabledBorder: b(Palette.borderStrong),
            focusedBorder: b(Palette.accent, 1.5),
            errorBorder: b(Palette.danger),
            focusedErrorBorder: b(Palette.danger, 1.5),
          ),
        ),
      ],
    );
  }
}

/// A select field like the web `<select>`: tap to pick one option from a sheet.
class FlowPicker extends StatelessWidget {
  const FlowPicker({
    super.key,
    required this.label,
    required this.placeholder,
    required this.value,
    required this.options,
    required this.onChanged,
    this.onBeforeOpen,
  });

  /// Lets the form fetch its options first when the list is still empty.
  final Future<void> Function()? onBeforeOpen;
  final String label;
  final String placeholder;
  final String? value;
  final Map<String, String> Function() options;
  final ValueChanged<String> onChanged;
  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s2),
        InkWell(
          borderRadius: BorderRadius.circular(Tk.rMd),
          onTap: () async {
            if (options().isEmpty) await onBeforeOpen?.call();
            if (!context.mounted) return;
            final picked = await showModalBottomSheet<String>(
              context: context,
              backgroundColor: Palette.surface,
              builder: (ctx) => SafeArea(
                child: ListView(
                  shrinkWrap: true,
                  children: [
                    for (final e in options().entries)
                      ListTile(
                        title: Text(e.value, style: flowText(Tk.tSm)),
                        selected: e.key == value,
                        onTap: () => Navigator.of(ctx).pop(e.key),
                      ),
                  ],
                ),
              ),
            );
            if (picked != null) onChanged(picked);
          },
          child: Container(
            constraints: const BoxConstraints(minHeight: Tk.control),
            padding: const EdgeInsets.symmetric(horizontal: Tk.s3),
            decoration: BoxDecoration(
              color: Palette.surface,
              borderRadius: BorderRadius.circular(Tk.rMd),
              border: Border.all(color: Palette.borderStrong),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    value == null
                        ? placeholder
                        : (options()[value] ?? placeholder),
                    style: flowText(
                      Tk.tSm,
                      color: value == null ? Palette.subtle : Palette.text,
                    ),
                  ),
                ),
                Icon(LucideIcons.chevronDown, size: 16, color: Palette.subtle),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
