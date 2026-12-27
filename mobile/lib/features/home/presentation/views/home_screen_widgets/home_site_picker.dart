import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:material_ui/material_ui.dart';

/// Location filter above the greeting, shown with more than one location.
class HomeSitePicker extends StatelessWidget {
  const HomeSitePicker({
    super.key,
    required this.sites,
    required this.selectedSiteId,
    required this.strings,
    required this.onChanged,
  });

  final List<HomeSiteDto> sites;
  final String? selectedSiteId;
  final Strings strings;
  final void Function(String? siteId) onChanged;

  @override
  Widget build(BuildContext context) => DropdownButton<String?>(
    isExpanded: true,
    value: selectedSiteId,
    hint: Text(strings('factory')),
    items: [
      DropdownMenuItem(value: null, child: Text(strings('allFactories'))),
      for (final site in sites)
        DropdownMenuItem(value: site.id, child: Text(site.label)),
    ],
    onChanged: onChanged,
  );
}
