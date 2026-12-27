import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_summary_dto.dart';

/// One document type on the list: code and name, enabled badge, and the
/// step, field and in-flight counts under the title.
class DocTypeCard extends StatelessWidget {
  const DocTypeCard({
    super.key,
    required this.strings,
    required this.type,
    required this.onTap,
  });

  final Strings strings;
  final DocTypeSummaryDto type;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s3),
    child: FlowCard(
      onTap: onTap,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  type.titleFor(strings.isAr),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              FlowBadge(
                strings(type.enabledLabelKey),
                tone: type.enabled ? Tone.success : Tone.neutral,
              ),
            ],
          ),
          const SizedBox(height: Tk.s1),
          Text(
            type.metaLabel(strings),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
        ],
      ),
    ),
  );
}
