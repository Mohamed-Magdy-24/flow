part of '../document_screen.dart';

extension _DocumentViewParts5Section1 on _DocumentView {
  Widget _documentViewBuildImplPartSection1(
    dynamic actions,
    BuildContext context,
    dynamic d,
    dynamic doc,
    String Function(String) t,
  ) {
    return FlowCard(
      child: Column(
        children: [
          if (actions['forward'] == true)
            ActionTile(
              icon: LucideIcons.share2,
              label: t('g.forward'),
              onTap: () => _forward(context),
            ),
          if (actions['reassign'] == true)
            ActionTile(
              icon: LucideIcons.arrowLeftRight,
              label: t('g.reassign'),
              onTap: () => _reassign(context, doc),
            ),
          if (d.eff['files.downloadBulk'] == true &&
              d.eff['files.download'] == true)
            ActionTile(
              icon: LucideIcons.download,
              label: t('g.downloadAll'),
              onTap: () =>
                  downloadZip(context, _cubit(context).id, '${doc['number']}'),
            ),
          if (d.eff['tracking.transfer'] == true)
            ActionTile(
              icon: LucideIcons.handshake,
              label: t('g.transfer'),
              onTap: () => _transfer(context),
            ),
          if (d.paper != null && d.eff['tracking.reminders'] == true)
            ActionTile(
              icon: LucideIcons.bell,
              label: t('g.remind'),
              onTap: _cubit(context).remind,
            ),
          ActionTile(
            icon: LucideIcons.printer,
            label: t('pdfFormPrintFull'),
            onTap: () => _downloadPdfForm(
              context,
              'full',
              '${doc['number'] ?? doc['id']}',
            ),
          ),
          ActionTile(
            icon: LucideIcons.printer,
            label: t('pdfFormPrintInputs'),
            onTap: () => _downloadPdfForm(
              context,
              'inputs',
              '${doc['number'] ?? doc['id']}',
            ),
          ),
          if (actions['delete'] == true)
            ActionTile(
              icon: LucideIcons.trash2,
              label: t('g.deleteDraft'),
              danger: true,
              onTap: () => _deleteDraft(context, doc),
            ),
        ],
      ),
    );
  }
}
