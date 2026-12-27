part of '../document_screen.dart';

extension _DocumentViewParts5 on _DocumentView {
  Widget _buildImpl(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: _documentViewBuildImplPartSection6(context, t),
      body: BlocSelector<DocumentCubit, ResourceState<DocumentDetail>, ResourceState<DocumentDetail>>(selector: (state) => state, builder: (context, state) {
          if (state is ResourceLoading<DocumentDetail>) {
            return ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: const [FlowCard(child: FlowLoadingView())],
            );
          }
          if (state is ResourceFailed<DocumentDetail>) {
            final failure = state.failure;
            final forbidden =
                failure is RejectedFailure && failure.status == 403;
            return _documentViewBuildImplPartSection2(
              context,
              failure,
              forbidden,
              t,
            );
          }
          final d = (state as ResourceLoaded<DocumentDetail>).data;
          final doc = d.doc;
          final where = PayloadDto.fromDynamic(doc.value('where'));
          final actions = PayloadDto.fromDynamic(doc.value('actions'));
          final status = doc.string('status')!;
          final cards = <Widget>[
            // The number is the paper's identity, not its title: small, mono, accent. The summary is
            // what a person reads, so it carries the size.
            _documentViewBuildImplPartSection4(doc, status, t),
            Padding(
              padding: const EdgeInsets.only(top: Tk.s1),
              child: Text(
                '${doc.value('summary')}',
                style: flowText(
                  Tk.tLg,
                  w: FontWeight.w600,
                  height: 1.3,
                  letter: -0.02,
                ),
              ),
            ),
            if (doc.hasValue('currentStep') &&
                (doc.value('workflowSteps') as List?)?.length != null) ...[
              const SizedBox(height: Tk.s3),
              _HeaderStrip(
                step: (doc.number('currentStep')!).toInt(),
                total: doc.list('workflowSteps').length,
              ),
            ],
            const SizedBox(height: Tk.s4),
            _documentViewBuildImplPartSection3(doc, status, t),
            CycleGraphSection(doc: doc, t: t),
            if (where.isNotEmpty) _Section(t('whereNow'), LucideIcons.mapPin, [
              Text(
                '${t('stageN')} ${where.value('step')}',
                style: flowText(Tk.tMd, w: FontWeight.w600),
              ),
              const SizedBox(height: Tk.s1),
              Text(
                where.list('holders').isEmpty
                    ? t('noHolder')
                    : '${t('heldBy')} ${_holders(where.value('holders') as List, t)}',
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
            ]),
            if (d.paper != null)
              _Section(t('trackingPaperTitle'), LucideIcons.fileText, [
                if (d.canPaper)
                  Align(
                    alignment: AlignmentDirectional.centerEnd,
                    child: TextButton(
                      onPressed: () => _editPaper(context, d.paper!),
                      child: Text(
                        d.paper!['holder'] == null &&
                                d.paper!['location'] == null
                            ? t('paperRecord')
                            : t('trackingPaperEdit'),
                      ),
                    ),
                  ),
                if (d.paper!['holder'] == null && d.paper!['location'] == null)
                  Text(
                    t('trackingPaperNone'),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                if (d.paper!['holder'] != null)
                  Text(
                    '${t('paperHolder')}: ${Strings.iso(d.paper!['holder'] as String)}',
                    style: flowText(Tk.tSm, height: 1.6),
                  ),
                if (d.paper!['location'] != null)
                  Text(
                    '${t('paperLocation')}: ${Strings.iso(d.paper!['location'] as String)}',
                    style: flowText(Tk.tSm, height: 1.6),
                  ),
              ]),
            if (d.eff['documents.forward'] == true ||
                actions.boolean('forward') == true ||
                actions.boolean('reassign') == true ||
                actions.boolean('delete') == true ||
                (d.eff['files.downloadBulk'] == true &&
                    d.eff['files.download'] == true) ||
                (d.eff['tracking.transfer'] == true ||
                    (d.paper != null && d.eff['tracking.reminders'] == true)))
              _documentViewBuildImplPartSection1(actions, context, d, doc, t),
            LinksSection(
              links: d.links ?? const PayloadDto.empty(),
              t: t,
              onOpen: (id) =>
                  Navigator.of(context)
                      .push(flowRoute<Object?>((_) => DocumentScreen(id: id))),
            ),
            FieldsSection(doc: doc, t: t),
            StatusListSection(doc: doc, t: t),
            AttachmentsSection(
              items: d.attachments,
              slots: (doc.value('attachmentSlots') as List?) ?? const [],
              t: t,
              canUpload: d.eff['files.upload'] == true,
              onDownload: (a) => _downloadAttachment(context, a),
              onUpload: (slotKey) =>
                  _uploadAttachment(context, slotKey: slotKey),
            ),
            TimelineSection(
              doc: doc,
              t: t,
              signature: (stepNo, revision) =>
                  _cubit(context).signatureBytes(stepNo, revision),
            ),
            if (d.trail != null)
              _Section(t('trail'), LucideIcons.history, [
                for (final e in d.trail!)
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s1),
                    child: Text(
                      _trailLine(t, PayloadDto.fromDynamic(e)),
                      style: flowText(Tk.tSm, height: 1.5),
                    ),
                  ),
              ]),
            if (actions.boolean('return') == true)
              FlowCard(
                child: Column(
                  children: [
                    ActionTile(
                      icon: LucideIcons.undo2,
                      label: t('actionsReturn'),
                      onTap: () => _return(context, doc),
                    ),
                  ],
                ),
              ),
            if (actions.boolean('approve') == true)
              _documentViewBuildImplPartSection5(context, doc, t),
          ];
          return ListView.builder(
            padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
            itemCount: cards.length,
            itemBuilder: (context, i) => PageIn(child: cards[i]),
          );
        },
      ),
    );
  }
}
