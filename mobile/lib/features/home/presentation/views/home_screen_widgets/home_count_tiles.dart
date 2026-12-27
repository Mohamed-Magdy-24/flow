import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_count_tile.dart';
import 'package:material_ui/material_ui.dart';

/// Awaiting / returned / in-review count tiles. A count that has not
/// loaded yet shows the tile without a number, never a zero.
class HomeCountTiles extends StatelessWidget {
  const HomeCountTiles({
    super.key,
    required this.dto,
    required this.strings,
    required this.onGo,
  });

  final HomeViewDto dto;
  final Strings strings;
  final void Function(String target) onGo;

  @override
  Widget build(BuildContext context) => PageIn(
    child: LayoutBuilder(
      builder: (context, box) {
        // Columns follow the available width: one on a foldable,
        // two on a phone, up to four on a tablet.
        final cols = (box.maxWidth / 170).floor().clamp(1, 4);
        final tileWidth = (box.maxWidth - Tk.s3 * (cols - 1)) / cols;
        return Wrap(
          spacing: Tk.s3,
          runSpacing: Tk.s3,
          children: [
            if (dto.approver)
              HomeCountTileSlot(
                width: tileWidth,
                child: HomeCountTile(
                  label: strings('home.awaiting'),
                  value: dto.awaiting,
                  highlight: true,
                  onTap: () => onGo('approvals'),
                ),
              ),
            HomeCountTileSlot(
              width: tileWidth,
              child: HomeCountTile(
                label: strings('home.returned'),
                value: dto.returned,
                onTap: () => onGo('mine'),
              ),
            ),
            HomeCountTileSlot(
              width: tileWidth,
              child: HomeCountTile(
                label: strings('home.inReview'),
                value: dto.review,
                onTap: () => onGo('mine'),
              ),
            ),
          ],
        );
      },
    ),
  );
}

/// One tile's share of the row: the width the layout worked out, so
/// every tile in a row is the same size.
class HomeCountTileSlot extends StatelessWidget {
  const HomeCountTileSlot({
    super.key,
    required this.width,
    required this.child,
  });

  final double width;
  final Widget child;

  @override
  Widget build(BuildContext context) => SizedBox(width: width, child: child);
}
