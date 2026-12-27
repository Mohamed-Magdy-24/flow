import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/capability_dtos.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_option_dtos.dart';

/// Where the overrides apply (everywhere or one factory) and how long a
/// saved override lasts.
class CapabilityScopeCard extends StatelessWidget {
  const CapabilityScopeCard({
    super.key,
    required this.strings,
    required this.scope,
    required this.sites,
    required this.duration,
    required this.onScope,
    required this.onDuration,
  });

  final Strings strings;
  final String scope;
  final List<SettingsSiteDto> sites;
  final CapabilityDuration duration;
  final ValueChanged<String> onScope;
  final ValueChanged<CapabilityDuration> onDuration;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(LucideIcons.factory, size: 16),
            const SizedBox(width: Tk.s2),
            Expanded(
              child: Text(
                strings('capabilities.scope'),
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
            ),
          ],
        ),
        DropdownButton<String>(
          isExpanded: true,
          value: scope,
          items: [
            DropdownMenuItem(
              value: CapabilitiesCubit.global,
              child: Text(strings('allFactories')),
            ),
            for (final site in sites)
              DropdownMenuItem(
                value: site.id,
                child: Text(site.labelFor(strings.isAr)),
              ),
          ],
          onChanged: (value) => onScope(value ?? CapabilitiesCubit.global),
        ),
        const SizedBox(height: Tk.s3),
        Row(
          children: [
            const Icon(LucideIcons.clock, size: 16),
            const SizedBox(width: Tk.s2),
            Expanded(
              child: Text(
                strings('capabilities.expiry'),
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
            ),
          ],
        ),
        const SizedBox(height: Tk.s2),
        Wrap(
          spacing: Tk.s2,
          runSpacing: Tk.s2,
          children: [
            for (final choice in CapabilityDuration.values)
              ChoiceChip(
                label: Text(strings(choice.labelKey)),
                selected: duration == choice,
                onSelected: (_) => onDuration(choice),
              ),
          ],
        ),
      ],
    ),
  );
}
