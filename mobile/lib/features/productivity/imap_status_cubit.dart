import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/productivity_tools.dart';

/// Mailbox poller health (#55) for the paper-from-email screen. Null
/// until the server answers — and stays null for anyone who is not an
/// integration administrator (or offline), so the card simply does not
/// appear and no error is shown.
class ImapStatusCubit extends Cubit<ImapStatus?> {
  ImapStatusCubit(this._productivity) : super(null) {
    load();
  }

  final ProductivityRepository _productivity;

  Future<void> load() async {
    try {
      final status = await _productivity.imapStatus();
      if (!isClosed) emit(status);
    } catch (_) {
      // Not an integration administrator (or offline): no card, no error.
    }
  }
}
