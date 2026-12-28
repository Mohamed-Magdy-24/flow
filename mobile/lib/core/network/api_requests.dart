import 'dart:convert';

import 'package:http/http.dart' as http;

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_transport.dart';

/// The verbs a repository calls: reads, writes, uploads and downloads,
/// each with the session refresh and retry the transport owns.
class ApiRequests {
  ApiRequests(this._transport);

  final ApiTransport _transport;

  Future<PayloadDto> uploadDto(
    String path,
    String filename,
    List<int> bytes, {
    Map<String, String> fields = const {},
    bool retried = false,
  }) async {
    final request = http.MultipartRequest('POST', _transport.uri(path));
    if (_transport.accessToken != null) {
      request.headers[AppConfig.authorizationHeader] =
          'Bearer $_transport.accessToken';
    }
    fields.forEach((key, value) => request.fields[key] = value);
    request.files.add(
      http.MultipartFile.fromBytes('file', bytes, filename: filename),
    );
    final response = await _transport.exchange(
      request,
      _transport.transferTimeout,
    );
    if (response.statusCode == 401 && !retried && await _transport.refresh()) {
      return uploadDto(path, filename, bytes, fields: fields, retried: true);
    }
    if (response.statusCode >= 400) {
      throw ApiException(response.statusCode, _transport.decode(response));
    }
    return response.bodyBytes.isEmpty
        ? const PayloadDto.empty()
        : PayloadDto.fromDynamic(jsonDecode(utf8.decode(response.bodyBytes)));
  }

  Future<List<int>> download(
    String path, {
    bool retried = false,
    int attempt = 1,
  }) async {
    final request = http.Request('GET', _transport.uri(path));
    if (_transport.accessToken != null) {
      request.headers[AppConfig.authorizationHeader] =
          'Bearer $_transport.accessToken';
    }
    late http.Response response;
    try {
      response = await _transport.exchange(request, _transport.transferTimeout);
    } catch (error) {
      if (_transport.isTransport(error) && attempt < _transport.maxAttempts) {
        await _transport.backoff(attempt);
        return download(path, retried: retried, attempt: attempt + 1);
      }
      rethrow;
    }
    if (response.statusCode == 401 && !retried && await _transport.refresh()) {
      return download(path, retried: true);
    }
    if (response.statusCode >= 400) {
      throw ApiException(response.statusCode, _transport.decode(response));
    }
    return response.bodyBytes;
  }

  Future<void> patch(String path, Object body) =>
      _transport.send('PATCH', path, body: body);

  Future<void> delete(String path, {Object? body}) =>
      _transport.send('DELETE', path, body: body);

  /// A patch whose answer matters: a privilege write held for a checker
  /// answers 202 with the pending outcome, an applied one 204 empty.
  Future<PayloadDto> patchDto(String path, Object body) async =>
      PayloadDto.fromDynamic(await _transport.send('PATCH', path, body: body));

  /// A delete whose answer matters, for the same 202 outcome.
  Future<PayloadDto> deleteDto(String path) async =>
      PayloadDto.fromDynamic(await _transport.send('DELETE', path));

  Future<PayloadDto> getDto(String path) async =>
      PayloadDto.fromDynamic(await _transport.send('GET', path));

  /// A read whose answer is a bare list (tax codes, ETA attempts): each
  /// row crosses as its own DTO, parsed by the caller's data layer.
  Future<List<PayloadDto>> getListDto(String path) async =>
      PayloadDto.listFromDynamic(await _transport.send('GET', path));

  Future<void> post(String path, Object body, {String? idempotencyKey}) =>
      _transport.send('POST', path, body: body, idempotencyKey: idempotencyKey);

  Future<void> put(String path, Object body) =>
      _transport.send('PUT', path, body: body);

  /// A write whose answer matters: a privilege write held for a checker
  /// answers 202 with the pending outcome in the body.
  Future<PayloadDto> putDto(String path, Object body) async =>
      PayloadDto.fromDynamic(await _transport.send('PUT', path, body: body));

  Future<PayloadDto> postDto(
    String path,
    Object body, {
    String? idempotencyKey,
  }) async => PayloadDto.fromDynamic(
    await _transport.send(
      'POST',
      path,
      body: body,
      idempotencyKey: idempotencyKey,
    ),
  );
}
