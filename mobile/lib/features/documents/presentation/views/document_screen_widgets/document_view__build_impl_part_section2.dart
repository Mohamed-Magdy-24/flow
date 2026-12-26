part of '../document_screen.dart';

extension _DocumentViewParts5Section2 on _DocumentView {
  Widget _documentViewBuildImplPartSection2(
    BuildContext context,
    dynamic failure,
    dynamic forbidden,
    Strings t,
  ) {
    return ListView(
      padding: const EdgeInsets.all(Tk.s4),
      children: [
        FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                Failure.from((failure as Object)).sentence(t),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
              // Emergency access: shown only with security.breakGlass; the reason is required and logged.
              if ((forbidden as bool) &&
                  _cubit(context).capabilities['security.breakGlass'] ==
                      true) ...[
                const SizedBox(height: Tk.s3),
                ActionTile(
                  icon: LucideIcons.triangleAlert,
                  label: t('g.glassOpen'),
                  danger: true,
                  onTap: () => _breakGlass(context),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }
}
