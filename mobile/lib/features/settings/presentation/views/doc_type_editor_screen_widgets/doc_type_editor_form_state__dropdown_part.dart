part of '../doc_type_editor_screen.dart';

extension _DocTypeEditorFormStateParts4 on _DocTypeEditorFormState {
  Widget _dropdown(
    String label,
    String value,
    List<(String, String)> options,
    void Function(String) onPick,
  ) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
      DropdownButton<String>(
        isExpanded: true,
        value: value,
        items: [
          for (final o in options)
            DropdownMenuItem(
              value: o.$1,
              child: Text(o.$2, style: flowText(Tk.tSm)),
            ),
        ],
        onChanged: (v) => onPick(v!),
      ),
    ],
  );
}
