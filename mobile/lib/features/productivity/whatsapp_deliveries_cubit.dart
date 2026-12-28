import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries.dart';

/// Recent WhatsApp deliveries (#63) for the WhatsApp screen. Null until
/// the server answers — and stays null for anyone who is not an
/// announcement sender (or offline), so the card simply does not appear
/// and no error is shown, exactly as on the web tools page.
class WhatsAppDeliveriesCubit extends Cubit<List<WhatsAppDelivery>?> {
  WhatsAppDeliveriesCubit(this._productivity) : super(null) {
    load();
  }

  final ProductivityRepository _productivity;

  Future<void> load() async {
    try {
      final deliveries = await _productivity.whatsAppDeliveries();
      if (!isClosed) emit(deliveries);
    } catch (_) {
      // Not an announcement sender (or offline): no card, no error. A
      // list already on screen stays as it was.
    }
  }
}
