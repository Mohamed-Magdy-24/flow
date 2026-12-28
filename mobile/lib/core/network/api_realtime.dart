import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_requests.dart';
import 'package:flow_mobile/core/network/api_transport.dart';

/// The realtime ping socket, reconnecting with backoff while signed in.
class ApiRealtime {
  ApiRealtime(this._transport, this._requests);

  final ApiTransport _transport;
  final ApiRequests _requests;

  Stream<void> realtimePings() {
    late StreamController<void> controller;
    var stopped = false;
    WebSocket? activeSocket;
    Timer? backoffTimer;
    Completer<void>? backoffDone;

    Future<void> backoff(Duration delay) {
      backoffDone = Completer<void>();
      backoffTimer = Timer(delay, () {
        if (!(backoffDone?.isCompleted ?? true)) {
          backoffDone!.complete();
        }
      });
      return backoffDone!.future;
    }

    Future<void> run() async {
      var attempts = 0;
      var openedBefore = false;
      while (!stopped) {
        WebSocket? socket;
        try {
          if (_transport.baseUrl.isEmpty || _transport.accessToken == null) {
            throw StateError('not signed in');
          }
          final ticket = (await _requests.postDto(
            '/realtime/ticket',
            const {},
          )).string('ticket')!;
          final wsBase = _transport.baseUrl
              .replaceAll(RegExp(r'/+$'), '')
              .replaceFirst(RegExp(r'^http'), 'ws');
          socket = await WebSocket.connect(
            '$wsBase${AppConfig.apiPrefix}/ws'
            '?ticket=${Uri.encodeQueryComponent(ticket)}',
          ).timeout(_transport.requestTimeout);
          activeSocket = socket;
          if (stopped) return;
          attempts = 0;
          if (openedBefore) controller.add(null);
          openedBefore = true;
          await for (final message in socket) {
            if (stopped) return;
            try {
              if (message is String &&
                  PayloadDto.fromDynamic(jsonDecode(message)).string('type') ==
                      'ping') {
                controller.add(null);
              }
            } catch (e, st) {
              FlowErrorLog.swallowed('realtime:ping', e, st);
            }
          }
        } catch (e, st) {
          // The socket failed; the loop below reconnects with backoff, and the reason is kept.
          FlowErrorLog.swallowed('realtime:socket', e, st);
        } finally {
          if (identical(activeSocket, socket)) activeSocket = null;
          await socket?.close();
        }
        if (stopped) return;
        attempts++;
        await backoff(
          Duration(
            milliseconds: attempts >= 5 ? 30000 : 1000 * (1 << attempts),
          ),
        );
      }
    }

    controller = StreamController<void>(
      onListen: () => unawaited(run()),
      onCancel: () {
        stopped = true;
        backoffTimer?.cancel();
        if (!(backoffDone?.isCompleted ?? true)) {
          backoffDone!.complete();
        }
        unawaited(activeSocket?.close() ?? Future<void>.value());
      },
    );
    return controller.stream;
  }
}
