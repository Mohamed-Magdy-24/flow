import 'package:material_ui/material_ui.dart';
import '../../../../core/domain/payload_dto.dart';
import '../../../../core/network/api_client.dart';
import '../../../../core/network/api_paths.dart';
class CycleVersionsPanel extends StatelessWidget {
  const CycleVersionsPanel({super.key, required this.api, required this.cycleId});
  final ApiClient api; final String cycleId;
  @override Widget build(BuildContext context) {
    return FutureBuilder<PayloadDto>(
      future: api.getDto(ApiPaths.adminCycleVersions(cycleId)),
      builder: (context, snap) {
        final items = snap.data?.list('items') ?? const <PayloadDto>[];
        return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [FilledButton(onPressed: () => api.postDto(ApiPaths.adminCyclePublish(cycleId), const {}), child: const Text('Publish draft'))]),
          for (final i in items) ListTile(
            title: Text('v${i.integer('version')} ${i.string('state')}'),
            trailing: i.string('state') == 'published' ? TextButton(onPressed: () => api.postDto(ApiPaths.adminCycleRollback(cycleId, i.integer('version') ?? 0), const {}), child: const Text('Rollback')) : null,
          ),
        ]);
      },
    );
  }
}
