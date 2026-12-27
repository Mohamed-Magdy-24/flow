import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

/// A field's border in one colour and weight, at the field radius.
OutlineInputBorder flowFieldBorder(Color color, [double width = 1]) =>
    OutlineInputBorder(
      borderRadius: BorderRadius.circular(Tk.rMd),
      borderSide: BorderSide(color: color, width: width),
    );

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

  /// Whether the show/hide eye is offered: a password field whose labels
  /// were given.
  bool get canReveal => obscure && showLabel != null && hideLabel != null;

  /// The keyboard action, resolved: the caller's, else newline for a
  /// multi-line field, Done for a field that submits, Next otherwise.
  TextInputAction get resolvedTextInputAction =>
      textInputAction ??
      (maxLines != 1
          ? TextInputAction.newline
          : onSubmitted != null
          ? TextInputAction.done
          : TextInputAction.next);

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
          textInputAction: f.resolvedTextInputAction,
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
            suffixIcon: f.canReveal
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
            border: flowFieldBorder(Palette.borderStrong),
            enabledBorder: flowFieldBorder(Palette.borderStrong),
            focusedBorder: flowFieldBorder(Palette.accent, 1.5),
            errorBorder: flowFieldBorder(Palette.danger),
            focusedErrorBorder: flowFieldBorder(Palette.danger, 1.5),
          ),
        ),
      ],
    );
  }
}
