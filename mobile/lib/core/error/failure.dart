import 'package:http/http.dart' as http;

/// A non-2xx answer from the server, kept with its status and decoded body.
class ApiException implements Exception {
  ApiException(this.status, [this.body]);
  final int status;
  final Map<String, dynamic>? body;
}

/// Why a request failed, so each cause gets its own sentence. Anything the server did not answer is a network failure.
/// Cubits hold a [Failure] in their state; screens only translate it to text.
sealed class Failure {
  const Failure(this.messageKey);

  /// Key of the sentence in the string table.
  final String messageKey;

  factory Failure.from(Object error) {
    if (error is Failure) return error;
    if (error is! ApiException) return const NetworkFailure();
    if (error.status == 429) return const RateLimitedFailure();
    if (error.status == 401) return const SessionEndedFailure();
    if (error.status >= 500) return const ServerFailure();
    return RejectedFailure(error.status);
  }

  /// A refused request (wrong password, locked account, validation) as opposed to one that never got an answer.
  bool get isRefusal => this is SessionEndedFailure || this is RejectedFailure;
}

class NetworkFailure extends Failure {
  const NetworkFailure() : super('network');
}

class RateLimitedFailure extends Failure {
  const RateLimitedFailure() : super('rateLimited');
}

class SessionEndedFailure extends Failure {
  const SessionEndedFailure() : super('sessionEnded');
}

class ServerFailure extends Failure {
  const ServerFailure() : super('serverProblem');
}

class RejectedFailure extends Failure {
  const RejectedFailure(this.status) : super('failed');
  final int status;
}

/// True when the transport itself failed (no route, timeout), the only case worth retrying silently.
bool isTransportError(Object error) => error is http.ClientException;
