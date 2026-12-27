import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_page_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_page_header.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_page_panels.dart';

/// The loaded paper: number, summary, where it is, its cycle, its
/// fields and files, and the actions the server allows.
class DocumentPage extends StatelessWidget {
  const DocumentPage({super.key, required this.dto, required this.t});

  final DocumentPageDto dto;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final parts = <Widget>[
      DocumentPageHeader(dto: dto, t: t),
      DocumentPagePanels(dto: dto, t: t),
    ];
    return ListView.builder(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      itemCount: parts.length,
      itemBuilder: (context, i) => parts[i],
    );
  }
}
