part of '../document_screen.dart';

extension _DocumentViewParts5Section4 on _DocumentView {
  Widget _documentViewBuildImplPartSection4(
    dynamic doc,
    dynamic status,
    String Function(String) t,
  ) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Text(
            doc['number'] as String,
            style: flowText(
              Tk.t2xs,
              w: FontWeight.w700,
              color: Palette.accent,
              letter: -0.01,
            ),
            textDirection: TextDirection.ltr,
            textAlign: t.isAr ? TextAlign.right : TextAlign.left,
          ),
        ),
        FlowBadge(t(status), tone: statusTone(status)),
      ],
    );
  }
}
