import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_detail.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_notify_intent.dart';

/// The pending Approve/Return intent from a notification button
/// (#36), consumed exactly once when the paper read settles. While
/// the read is still loading the intent stays pending; once settled
/// it is spent either way — dialog or stale report — so a live
/// refresh can never reopen it.
class DocumentNotifyIntentCubit extends Cubit<DocumentNotifyIntent?> {
  DocumentNotifyIntentCubit(super.intent);

  /// Spends the intent against the settled paper read, or returns
  /// null while there is nothing to spend it on yet.
  DocumentNotifyOutcome? consume(ResourceState<DocumentDetail> paper) {
    final intent = state;
    if (intent == null || paper is ResourceLoading<DocumentDetail>) {
      return null;
    }
    emit(null);
    final detail = switch (paper) {
      ResourceLoaded<DocumentDetail>(:final data) => data,
      _ => null,
    };
    return decideDocumentNotifyIntent(
      intent,
      offered: detail?.doc.actions,
      fresh: detail != null && !detail.isStale,
    );
  }
}
