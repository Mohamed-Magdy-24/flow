import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/portal/presentation/dtos/portal_view_dto.dart';

/// Which connection's papers are shown, and the search over them: text,
/// type, and the date range, with disconnect beside them.
class PortalConnectionPicker extends StatelessWidget {
  const PortalConnectionPicker({
    super.key,
    required this.connections,
    required this.connectionId,
    required this.query,
    required this.type,
    required this.from,
    required this.to,
    required this.onConnectionChanged,
    required this.onSearch,
    required this.onPickFrom,
    required this.onPickTo,
    required this.onDisconnect,
  });

  final List<PortalConnectionDto> connections;
  final String? connectionId;
  final TextEditingController query;
  final TextEditingController type;
  final String? from;
  final String? to;
  final ValueChanged<String?> onConnectionChanged;
  final VoidCallback onSearch;
  final VoidCallback onPickFrom;
  final VoidCallback onPickTo;
  final VoidCallback onDisconnect;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        DropdownButton<String>(
          isExpanded: true,
          value: connectionId,
          hint: Text(t('portal.selectConnection')),
          items: [
            for (final connection in connections)
              DropdownMenuItem(
                value: connection.id,
                child: Text(connection.label),
              ),
          ],
          onChanged: onConnectionChanged,
        ),
        FlowField(
          label: t('portal.search'),
          controller: query,
          rtlAware: true,
          onSubmitted: (_) => onSearch(),
        ),
        FlowField(
          label: t('portal.type'),
          controller: type,
          rtlAware: true,
          onSubmitted: (_) => onSearch(),
        ),
        Wrap(
          spacing: Tk.s2,
          children: [
            OutlinedButton(
              onPressed: onPickFrom,
              child: Text('${t('portal.from')}${from == null ? '' : ' $from'}'),
            ),
            OutlinedButton(
              onPressed: onPickTo,
              child: Text('${t('portal.to')}${to == null ? '' : ' $to'}'),
            ),
            OutlinedButton(
              onPressed: onDisconnect,
              child: Text(t('portal.disconnect')),
            ),
          ],
        ),
      ],
    );
  }
}
