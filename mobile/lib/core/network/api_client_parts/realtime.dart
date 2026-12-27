part of '../api_client.dart';

extension ApiClientRealtime on ApiClient {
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
          if (baseUrl.isEmpty || _access == null) {
            throw StateError('not signed in');
          }
          final ticket =
              (await postDto('/realtime/ticket', const {}))['ticket'] as String;
          final wsBase = baseUrl
              .replaceAll(RegExp(r'/+$'), '')
              .replaceFirst(RegExp(r'^http'), 'ws');
          socket = await WebSocket.connect(
            '$wsBase${AppConfig.apiPrefix}/ws'
            '?ticket=${Uri.encodeQueryComponent(ticket)}',
          ).timeout(requestTimeout);
          activeSocket = socket;
          if (stopped) return;
          attempts = 0;
          if (openedBefore) controller.add(null);
          openedBefore = true;
          await for (final message in socket) {
            if (stopped) return;
            try {
              if (message is String &&
                  (jsonDecode(message) as Map)['type'] == 'ping') {
                controller.add(null);
              }
            } catch (e) { debugPrint('best-effort failed: '); }
          }
        } catch (_) {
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
