import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:material_ui/material_ui.dart';

/// One legacy record in the archive list.
class ArchiveRecordCard extends StatelessWidget {
  const ArchiveRecordCard({
    super.key,
    required this.strings,
    required this.record,
    required this.onTap,
  });

  final Strings strings;
  final ArchiveRecordDto record;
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
                  record.title,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              FlowBadge(record.typeCode, tone: Tone.neutral),
            ],
          ),
          const SizedBox(height: Tk.s1),
          Text(
            record.metaLine,
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tXs, color: Palette.subtle),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            record.filesLabel(strings),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
        ],
      ),
    ),
  );
}
