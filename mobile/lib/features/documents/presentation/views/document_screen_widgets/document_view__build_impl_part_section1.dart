part of '../document_screen.dart';

extension _DocumentViewParts5Section1 on _DocumentView {
  Widget _documentViewBuildImplPartSection1(
    dynamic actions,
    BuildContext context,
    DocumentDetail d,
    PayloadDto doc,
    Strings t,
  ) {
    return FlowCard(
      child: Column(
        children: [
          if (actions.boolean('forward') == true)
            ActionTile(
              icon: LucideIcons.share2,
              label: t('g.forward'),
              onTap: () => _forward(context),
            ),
          if (actions.boolean('reassign') == true)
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
                  downloadZip(context, _cubit(context).id, '${doc.value('number')}'),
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
              '${doc.value('number') ?? doc.value('id')}',
            ),
          ),
          ActionTile(
            icon: LucideIcons.printer,
            label: t('pdfFormPrintInputs'),
            onTap: () => _downloadPdfForm(
              context,
              'inputs',
              '${doc.value('number') ?? doc.value('id')}',
            ),
          ),
          if (actions.boolean('delete') == true)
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
