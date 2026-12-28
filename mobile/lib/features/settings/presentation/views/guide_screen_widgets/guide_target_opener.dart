import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';

/// Opens what a Guide topic's target names, landing where the web
/// Guide entry's route lands: a configure screen pushed as itself, a
/// desk list by its addressable route, or the new-paper form with
/// the same types and locations the shell hands it.
void openGuideTarget(BuildContext context, String? target, MeAccount me) {
  switch (target) {
    case 'home':
      context.goNamed(FlowRoute.home.name);
      return;
    case 'archive':
      context.pushNamed(FlowRoute.archive.name);
      return;
    case 'tracking':
      context.pushNamed(FlowRoute.tracking.name);
      return;
    case 'deskMine' ||
        'deskApprovals' ||
        'deskAll' ||
        'deskNotifications' ||
        'deskMessages':
      context.goNamed(
        FlowRoute.desk.name,
        pathParameters: {
          FlowRoute.viewParameter: target!
              .substring('desk'.length)
              .toLowerCase(),
        },
      );
      return;
    case 'newDocument':
      _openNewDocument(context, me);
      return;
  }
  final screen = guideTargetScreen(target, me);
  if (screen != null) {
    context.pushNamed(FlowRoute.guideTarget.name, extra: screen);
  }
}

/// The new-paper form needs the type catalogue the shell loads; read
/// it here so the Guide lands on a working form, never an empty one.
/// A failed read is announced and the Guide stays where it was.
Future<void> _openNewDocument(BuildContext context, MeAccount me) async {
  final shell = context.read<ShellRepository>();
  final notice = context.read<NoticeCubit>();
  try {
    final types = await shell.documentTypes();
    if (!context.mounted) return;
    final account = ShellAccountDto.fromMe(me);
    context.pushNamed(
      FlowRoute.newDocument.name,
      extra: NewDocumentArgs(
        types: [
          for (final type in types)
            DocumentTypeDto.fromCatalog(
              code: type.code,
              nameAr: type.nameAr,
              nameEn: type.nameEn,
              minAttachments: type.minAttachments,
              formSchema: type.formSchema,
            ),
        ],
        sites: [for (final site in me.sites) DocumentSiteDto.fromSite(site)],
        canOnBehalf: account.capabilities.createOnBehalf,
        ownerId: me.id,
      ),
    );
  } catch (error) {
    if (!notice.isClosed) notice.fail(error);
  }
}
