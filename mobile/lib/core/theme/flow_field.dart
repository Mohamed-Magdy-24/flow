import 'dart:async';

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/flow_field_border.dart';
import 'package:flow_mobile/core/theme/flow_field_label.dart';
import 'package:flow_mobile/core/theme/flow_field_reveal_button.dart';
import 'package:flow_mobile/core/theme/text_styles.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

/// .field: label above, 44px control, 12px radius, strong border.
/// Password fields with [showLabel]/[hideLabel] get the show/hide eye.
class FlowField extends StatefulWidget {
  const FlowField({
    super.key,
    required this.label,
    this.controller,
    this.initialValue,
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
    this.maxLength,
    this.required = false,
    this.optional = false,
  });

  /// See FlowFieldLabel: marked required or labelled optional.
  final bool required, optional;

  /// The refusal for this field alone, shown under it in red.
  final String? errorText;

  /// The keyboard action; unset, Next, or Done for a submitting field.
  final TextInputAction? textInputAction;
  final FocusNode? focusNode;

  /// The longest text the field accepts; the counter never shows.
  final int? maxLength;
  final ValueChanged<String>? onChanged;
  final bool rtlAware;

  /// Where the text sits; a number belongs on the web's edge per language.
  final TextAlign? textAlign;
  final String label;

  /// The caller's controller, when it owns the text; otherwise the field
  /// owns one seeded from [initialValue] and reports changes through onChanged.
  final TextEditingController? controller;
  final String? initialValue;
  final String? hint;
  final bool obscure;
  final String? showLabel;
  final String? hideLabel;
  final TextInputType? keyboard;
  final ValueChanged<String>? onSubmitted;

  /// 1 for a single line, more (or null) for a multi-line comment.
  final int? maxLines;

  /// Whether the show/hide eye is offered.
  bool get canReveal => obscure && showLabel != null && hideLabel != null;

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
  TextEditingController? _ownController;
  TextEditingController get _controller =>
      widget.controller ??
      (_ownController ??= TextEditingController(text: widget.initialValue));

  @override
  void didUpdateWidget(FlowField oldWidget) {
    super.didUpdateWidget(oldWidget);
    // A value pushed in from outside replaces what the field shows;
    // the echo of the user's own typing leaves the cursor alone.
    final incoming = widget.initialValue;
    if (widget.controller == null &&
        incoming != null &&
        incoming != oldWidget.initialValue &&
        incoming != _controller.text) {
      _controller.value = TextEditingValue(
        text: incoming,
        selection: TextSelection.collapsed(offset: incoming.length),
      );
    }
  }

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
    _ownController?.dispose();
    super.dispose();
  }

  /// Scroll the focused field clear of the keyboard once it has risen.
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
        FlowFieldLabel(
          label: f.label,
          required: f.required,
          optional: f.optional,
        ),
        const SizedBox(height: Tk.s2),
        TextField(
          controller: _controller,
          focusNode: _node,
          textInputAction: f.resolvedTextInputAction,
          obscureText: f.obscure && !_visible,
          keyboardType: f.keyboard,
          maxLines: f.maxLines,
          maxLength: f.maxLength,
          onSubmitted: f.onSubmitted,
          onChanged: f.onChanged,
          textDirection: f.rtlAware ? null : TextDirection.ltr,
          textAlign: f.textAlign ?? TextAlign.start,
          style: flowText(Tk.tSm),
          cursorColor: Palette.accent,
          decoration: InputDecoration(
            counterText: '',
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
                ? FlowFieldRevealButton(
                    visible: _visible,
                    showLabel: f.showLabel,
                    hideLabel: f.hideLabel,
                    onToggle: () => setState(() => _visible = !_visible),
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
