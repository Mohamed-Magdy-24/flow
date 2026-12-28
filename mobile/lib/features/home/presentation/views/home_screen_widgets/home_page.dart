import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_count_tiles.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_greeting_header.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_hero_card.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_queue_button.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_recent_card.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_site_picker.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_stage_mix_card.dart';
import 'package:material_ui/material_ui.dart';

/// The loaded (or loading) home page, composed from the view DTO.
class HomePage extends StatelessWidget {
  const HomePage({
    super.key,
    required this.dto,
    required this.strings,
    required this.onRefresh,
    required this.onSiteChanged,
    required this.onOpenDoc,
    required this.onGo,
  });

  final HomeViewDto dto;
  final Strings strings;
  final Future<void> Function() onRefresh;
  final void Function(String? siteId) onSiteChanged;
  final void Function(String id) onOpenDoc;
  final void Function(String target) onGo;

  @override
  Widget build(BuildContext context) {
    final dashboard = dto.dashboard;
    return FlowRefreshIndicator(
      onRefresh: onRefresh,
      child: ListView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: EdgeInsets.fromLTRB(
          FlowResponsive.of(context).pagePad,
          Tk.s5,
          FlowResponsive.of(context).pagePad,
          Tk.s8,
        ),
        children: [
          if (dto.showSitePicker) ...[
            HomeSitePicker(
              sites: dto.sites,
              selectedSiteId: dto.selectedSiteId,
              strings: strings,
              onChanged: onSiteChanged,
            ),
            const SizedBox(height: Tk.s3),
          ],
          HomeGreetingHeader(dto: dto),
          const SizedBox(height: Tk.s4),
          if (dto.approver)
            HomeQueueButton(
              count: dto.queueCount,
              strings: strings,
              onTap: () => onGo('approvals'),
            ),
          if (dashboard != null) ...[
            const SizedBox(height: Tk.s4),
            HomeHeroCard(dashboard: dashboard, strings: strings),
            const SizedBox(height: Tk.s4),
            HomeStageMixCard(dashboard: dashboard, strings: strings),
          ],
          const SizedBox(height: Tk.s4),
          HomeCountTiles(dto: dto, strings: strings, onGo: onGo),
          const SizedBox(height: Tk.s4),
          HomeRecentCard(
            dto: dto,
            strings: strings,
            onOpenDoc: onOpenDoc,
            onGo: onGo,
          ),
        ],
      ),
    );
  }
}
