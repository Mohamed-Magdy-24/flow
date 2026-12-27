import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';

/// Cycle version history, publish and rollback, for mobile parity with the
/// web board. The versions load once when the panel opens; publishing and
/// rolling back post and leave the list as it stands, as they always have.
///
/// The publish and rollback labels have no translation keys yet; they print
/// as written until the catalogue carries them.
class CycleVersionsPanel extends StatefulWidget {
  const CycleVersionsPanel({
    super.key,
    required this.api,
    required this.cycleId,
  });

  final ApiClient api;
  final String cycleId;

  @override
  State<CycleVersionsPanel> createState() => _CycleVersionsPanelState();
}

class _CycleVersionsPanelState extends State<CycleVersionsPanel> {
  late Future<PayloadDto> _versions;

  @override
  void initState() {
    super.initState();
    _versions = widget.api.getDto(ApiPaths.adminCycleVersions(widget.cycleId));
  }

  @override
  void didUpdateWidget(CycleVersionsPanel oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.cycleId != widget.cycleId) {
      _versions = widget.api.getDto(
        ApiPaths.adminCycleVersions(widget.cycleId),
      );
    }
  }

  @override
  Widget build(BuildContext context) => FutureBuilder<PayloadDto>(
    future: _versions,
    builder: (context, snapshot) {
      final versions = snapshot.data == null
          ? const <CycleVersionDto>[]
          : CycleVersionDto.listFromPayload(snapshot.data!);
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              FilledButton(
                onPressed: () => widget.api.postDto(
                  ApiPaths.adminCyclePublish(widget.cycleId),
                  const {},
                ),
                child: const Text('Publish draft'),
              ),
            ],
          ),
          for (final version in versions)
            CycleVersionRow(
              version: version,
              onRollback: () => widget.api.postDto(
                ApiPaths.adminCycleRollback(widget.cycleId, version.version),
                const {},
              ),
            ),
        ],
      );
    },
  );
}

/// One saved cycle version, with rollback while it is the published one.
class CycleVersionRow extends StatelessWidget {
  const CycleVersionRow({
    super.key,
    required this.version,
    required this.onRollback,
  });

  final CycleVersionDto version;
  final VoidCallback onRollback;

  @override
  Widget build(BuildContext context) => ListTile(
    title: Text(version.label),
    trailing: version.isPublished
        ? TextButton(onPressed: onRollback, child: const Text('Rollback'))
        : null,
  );
}
