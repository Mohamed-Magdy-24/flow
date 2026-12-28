import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/documents/data/offline_paper_cache.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_notify_intent_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_notify_intent.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen_widgets/document_view.dart';

/// One document: status, where it is now, custody (tracking
/// accounts only) and the actions the server allows. Where the
/// paper is on its own cycle, drawn as the same strip the list
/// cards carry.
class DocumentScreen extends StatelessWidget {
  const DocumentScreen({super.key, required this.id, this.notifyIntent});

  final String id;

  /// Approve/Return tapped on a notification button (#36), consumed
  /// once on landing; it never decides by itself.
  final DocumentNotifyIntent? notifyIntent;

  @override
  Widget build(BuildContext context) => MultiBlocProvider(
    providers: [
      BlocProvider(
        create: (context) {
          // Offline reading (#57), scoped to this server + active site.
          // Optional providers: a bare test harness without them simply
          // reads online, as before.
          OfflinePaperCache? cache;
          try {
            cache = context.read<OfflinePaperCache>();
          } catch (_) {
            cache = null;
          }
          final documents = context.read<DocumentRepository>();
          return DocumentCubit(
            documents,
            context.read<ProfileRepository>(),
            context.read<NoticeCubit>(),
            id,
            paperCache: cache,
            cacheScope: () => documents.offlineCacheScope,
          );
        },
      ),
      BlocProvider(create: (_) => DocumentNotifyIntentCubit(notifyIntent)),
    ],
    child: DocumentView(notifyIntent: notifyIntent),
  );
}
