import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_dropdown.dart';

/// Choosing what the paper is and where it is raised.
class NewDocumentTypeSitePickers extends StatelessWidget {
  const NewDocumentTypeSitePickers({
    super.key,
    required this.t,
    required this.types,
    required this.sites,
    required this.type,
    required this.siteId,
    required this.onTypeChanged,
    required this.onSiteChanged,
  });

  final Strings t;
  final List<DocumentTypeDto> types;
  final List<DocumentSiteDto> sites;
  final DocumentTypeDto? type;
  final String? siteId;
  final ValueChanged<String?> onTypeChanged;
  final ValueChanged<String?> onSiteChanged;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      NewDocumentDropdown(
        label: t('chooseType'),
        value: type?.code,
        items: [
          for (final entry in types)
            DropdownMenuItem(value: entry.code!, child: Text(entry.name(t))),
        ],
        onChanged: onTypeChanged,
      ),
      const SizedBox(height: Tk.s4),
      NewDocumentDropdown(
        label: t('chooseFactory'),
        value: siteId,
        items: [
          for (final site in sites)
            DropdownMenuItem(value: site.id!, child: Text(site.name(t))),
        ],
        onChanged: onSiteChanged,
      ),
    ],
  );
}
