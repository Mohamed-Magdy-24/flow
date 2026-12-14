import 'package:http/http.dart' as http;

import 'package:flow_mobile/core/l10n/strings.dart';

/// A non-2xx answer from the server, kept with its status and decoded body.
class ApiException implements Exception {
  ApiException(this.status, [this.body]);
  final int status;
  final Map<String, dynamic>? body;
}

/// Why a request failed, so each cause gets its own sentence. Anything the server did not answer is a network failure.
/// Cubits hold a [Failure] in their state; screens only translate it to text.
sealed class Failure {
  const Failure(this.messageKey, {this.code, this.reasons = const []});

  /// Key of the sentence in the string table.
  final String messageKey;

  /// The server's own error code, when it sent one.
  final String? code;

  /// The reason codes the server named on the refused fields, in the order it sent them.
  final List<String> reasons;

  factory Failure.from(Object error) {
    if (error is Failure) return error;
    if (error is! ApiException) return const NetworkFailure();
    final body = error.body;
    final err = body?['error'] as Map<String, dynamic>?;
    final code = err?['code']?.toString();
    final fields = err?['fields'];
    final reasons = <String>[
      if (fields is Map)
        for (final value in fields.values)
          if (value is String && value.isNotEmpty) value,
    ];
    if (error.status == 429) return RateLimitedFailure(code: code, reasons: reasons);
    if (error.status == 401) return SessionEndedFailure(code: code, reasons: reasons);
    if (error.status >= 500) return ServerFailure(code: code, reasons: reasons);
    return RejectedFailure(error.status, code: code, reasons: reasons);
  }

  /// The sentence a person reads, resolved in the web's own order so a refusal explains itself the
  /// same way on both surfaces: the reason the server named on a field, then the error code, then
  /// this failure's own sentence. A key the catalogue does not have is never printed.
  String sentence(Strings t) {
    for (final reason in reasons) {
      final key = 'errors.detail.$reason';
      if (t(key) != key) return t(key);
    }
    final c = code;
    if (c != null && c.isNotEmpty) {
      final key = 'errors.$c';
      if (t(key) != key) return t(key);
    }
    return t(messageKey);
  }

  /// A refused request (wrong password, locked account, validation) as opposed to one that never got an answer.
  bool get isRefusal => this is SessionEndedFailure || this is RejectedFailure;
}

class NetworkFailure extends Failure {
  const NetworkFailure({super.code, super.reasons}) : super('network');
}

class RateLimitedFailure extends Failure {
  const RateLimitedFailure({super.code, super.reasons}) : super('rateLimited');
}

class SessionEndedFailure extends Failure {
  const SessionEndedFailure({super.code, super.reasons}) : super('sessionEnded');
}

class ServerFailure extends Failure {
  const ServerFailure({super.code, super.reasons}) : super('serverProblem');
}

class RejectedFailure extends Failure {
  const RejectedFailure(this.status, {super.code, super.reasons}) : super('failed');
  final int status;
}

/// True when the transport itself failed (no route, timeout), the only case worth retrying silently.
bool isTransportError(Object error) => error is http.ClientException;
