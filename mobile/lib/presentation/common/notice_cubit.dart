import 'package:flutter_bloc/flutter_bloc.dart';

import '../../core/failure.dart';

/// A short message for the person: a key of the string table. [serial] makes two equal messages in a row distinct events.
class Notice {
  const Notice(this.messageKey, this.serial);
  final String messageKey;
  final int serial;
}

/// The one place errors and confirmations leave the cubits. The app shell listens and shows each as a snack bar.
class NoticeCubit extends Cubit<Notice?> {
  NoticeCubit() : super(null);
  int _serial = 0;

  void show(String messageKey) => emit(Notice(messageKey, ++_serial));

  /// Turns any error into its own sentence: network, rate limit, server problem or refusal.
  void fail(Object error) => show(Failure.from(error).messageKey);
}
