import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'package:flow_mobile/features/settings/domain/guide_progress.dart';

/// Where [GuideProgress] lives. An interface so cubits test against a fake
/// and the storage choice stays in one place.
abstract interface class GuideProgressStore {
  Future<GuideProgress> read();
  Future<void> write(GuideProgress progress);
}

/// The platform keystore, same as the session tokens. A read that fails or
/// holds something unreadable answers an empty progress: the Guide then
/// records a fresh baseline rather than blocking on local state.
class SecureGuideProgressStore implements GuideProgressStore {
  const SecureGuideProgressStore();
  static const _storage = FlutterSecureStorage();
  static const _key = 'guide_progress';

  @override
  Future<GuideProgress> read() async {
    try {
      final raw = await _storage.read(key: _key);
      if (raw == null) return const GuideProgress();
      final decoded = PayloadDto.fromDynamic(jsonDecode(raw));
      Set<String>? strings(String key) =>
          (decoded[key] as List<dynamic>?)?.map((e) => '$e').toSet();
      return GuideProgress(
        seenGrants: strings('seenGrants'),
        doneSteps: strings('doneSteps') ?? const <String>{},
      );
    } catch (_) {
      return const GuideProgress();
    }
  }

  @override
  Future<void> write(GuideProgress progress) => _storage.write(
    key: _key,
    value: jsonEncode({
      'seenGrants': progress.seenGrants?.toList(),
      'doneSteps': progress.doneSteps.toList(),
    }),
  );
}
