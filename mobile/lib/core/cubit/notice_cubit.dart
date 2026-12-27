import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// A short message for the person: a key of the string table. [serial] makes two equal messages in a row distinct events.
class Notice {
  const Notice(
    this.messageKey,
    this.serial, [
    this.args = const {},
    this.failure,
  ]);

  /// When the notice came from a refused request, the failure carries the reason the server named.
  final Failure? failure;
  final String messageKey;
  final int serial;

  /// Values for {placeholders} in the sentence, such as the number of people reached.
  final Map<String, String> args;

  /// The sentence the snack bar prints: the failure's own, or the message
  /// with its placeholders filled in.
  String sentence(Strings strings) =>
      failure?.sentence(strings) ??
      args.entries.fold(
        strings(messageKey),
        (text, e) => text.replaceAll('{${e.key}}', e.value),
      );
}

/// The one place errors and confirmations leave the cubits. The app shell listens and shows each as a snack bar.
class NoticeCubit extends Cubit<Notice?> {
  NoticeCubit() : super(null);
  int _serial = 0;

  void show(String messageKey, {Map<String, String> args = const {}}) =>
      emit(Notice(messageKey, ++_serial, args));

  /// Turns any error into its own sentence: network, rate limit, server problem or refusal.
  void fail(Object error) => emit(
    Notice(
      Failure.from(error).messageKey,
      ++_serial,
      const {},
      Failure.from(error),
    ),
  );
}
