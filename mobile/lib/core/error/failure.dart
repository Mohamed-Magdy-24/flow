import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'dart:async';

import 'package:http/http.dart' as http;

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';

/// A non-2xx answer from the server, kept with its status and decoded body.
class ApiException implements Exception {
  ApiException(this.status, [this.body]);
  final int status;
  final PayloadDto? body;
}

/// Why a request failed, so each cause gets its own sentence. Anything the server did not answer is a network failure.
/// Cubits hold a [Failure] in their state; screens only translate it to text.
sealed class Failure {
  const Failure(
    this.messageKey, {
    this.code,
    this.reasons = const [],
    this.details = const {},
  });

  /// Key of the sentence in the string table.
  final String messageKey;

  /// The server's own error code, when it sent one.
  final String? code;

  /// The reason codes the server named on the refused fields, in the order it sent them.
  final List<String> reasons;

  /// Every fact the refusal sent, so a sentence's `{stage}`, `{rule}` and `{amount}` can be filled in.
  final Map<String, String> details;

  factory Failure.from(Object error) {
    if (error is Failure) return error;
    if (error is! ApiException) return const NetworkFailure();
    final body = error.body;
    final err = PayloadDto.fromDynamic(body?['error']);
    final code = err.value('code')?.toString();
    final fields = err.value('fields');
    final details = <String, String>{
      if (fields is Map)
        for (final entry in fields.entries)
          if (entry.key is String && entry.value is String)
            entry.key as String: entry.value as String,
    };
    final reasons = <String>[
      if (details.value('reason') case final String reason) reason,
      if (fields is Map)
        for (final value in fields.values)
          if (value is String && value.isNotEmpty) value,
    ];
    if (error.status == 429) {
      return RateLimitedFailure(code: code, reasons: reasons, details: details);
    }
    if (error.status == 401) {
      return SessionEndedFailure(
        code: code,
        reasons: reasons,
        details: details,
      );
    }
    if (error.status >= 500) {
      return ServerFailure(code: code, reasons: reasons, details: details);
    }
    return RejectedFailure(
      error.status,
      code: code,
      reasons: reasons,
      details: details,
    );
  }

  /// The sentence a person reads, resolved in the web's own order so a refusal explains itself the
  /// same way on both surfaces: the reason the server named on a field, then the error code, then
  /// this failure's own sentence. A key the catalogue does not have is never printed.
  String sentence(Strings t) {
    for (final reason in reasons) {
      final key = 'errors.detail.$reason';
      final template = t(key);
      if (template != key) {
        return template.replaceAllMapped(RegExp(r'\{(stage|rule|amount)\}'), (
          match,
        ) {
          final field = match[1]!;
          final value = details[field];
          if (value == null) return match[0]!;
          // A figure and a rule code are read left to right, and only Arabic text needs the marks
          // that say so: in English they would be invisible characters inside the sentence.
          if (!t.isAr) {
            return field == 'amount' ? formatMoney(value, '') : value;
          }
          return field == 'amount'
              ? Strings.ltr(formatMoney(value, ''))
              : Strings.iso(value);
        });
      }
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
  const NetworkFailure({super.code, super.reasons, super.details})
    : super('network');
}

class RateLimitedFailure extends Failure {
  const RateLimitedFailure({super.code, super.reasons, super.details})
    : super('rateLimited');
}

class SessionEndedFailure extends Failure {
  const SessionEndedFailure({super.code, super.reasons, super.details})
    : super('sessionEnded');
}

class ServerFailure extends Failure {
  const ServerFailure({super.code, super.reasons, super.details})
    : super('serverProblem');
}

class RejectedFailure extends Failure {
  const RejectedFailure(this.status, {super.code, super.reasons, super.details})
    : super('failed');
  final int status;
}

/// True when the transport itself failed (no route, timeout), the only case worth retrying silently.
bool isTransportError(Object error) =>
    error is http.ClientException || error is TimeoutException;
