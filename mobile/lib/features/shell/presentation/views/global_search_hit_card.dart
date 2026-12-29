import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/global_search_hit_dto.dart';

/// One paper the search found; tapping opens it on its document route.
class GlobalSearchHitCard extends StatelessWidget {
  const GlobalSearchHitCard({super.key, required this.hit});

  final GlobalSearchHitDto hit;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s3),
      child: FlowCard(
        child: Semantics(
          button: true,
          child: InkWell(
            onTap: () => context.pushNamed(
              FlowRoute.document.name,
              pathParameters: {FlowRoute.idParameter: hit.id},
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(hit.summary, style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s1),
                Text(
                  hit.metaLine,
                  style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
