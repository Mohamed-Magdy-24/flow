part of '../home_screen.dart';

extension _HomeBodyParts2Section4 on _HomeBody {
  Widget _homeBodyPagePartSection4(dynamic d, String Function(String) t) {
    return PageIn(
      child: LayoutBuilder(
        builder: (context, box) {
          // Columns follow the available width: one on a foldable,
          // two on a phone, up to four on a tablet.
          final cols = (box.maxWidth / 170).floor().clamp(1, 4);
          final tileWidth = (box.maxWidth - Tk.s3 * (cols - 1)) / cols;
          Widget tile(Widget child) => SizedBox(width: tileWidth, child: child);
          return Wrap(
            spacing: Tk.s3,
            runSpacing: Tk.s3,
            children: [
              if (approver)
                tile(
                  _Tile(
                    label: t('home.awaiting'),
                    value: d?.awaiting,
                    highlight: true,
                    onTap: () => onGo('approvals'),
                  ),
                ),
              tile(
                _Tile(
                  label: t('home.returned'),
                  value: d?.returned,
                  onTap: () => onGo('mine'),
                ),
              ),
              tile(
                _Tile(
                  label: t('home.inReview'),
                  value: d?.review,
                  onTap: () => onGo('mine'),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
