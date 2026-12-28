import 'dart:typed_data';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/utils/signature_image.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';
import 'package:flutter_test/flutter_test.dart';

/// A photo of ink on paper: bright paper, one dark stroke in the middle.
Uint8List _photo({
  int width = 200,
  int height = 100,
  int paper = 242,
  int ink = 30,
}) {
  final rgba = Uint8List(width * height * 4);
  for (var i = 0; i < width * height; i++) {
    rgba.setRange(i * 4, i * 4 + 4, [paper, paper, paper, 255]);
  }
  for (var y = 45; y < 55; y++) {
    for (var x = 60; x < 140; x++) {
      rgba.setRange((y * width + x) * 4, (y * width + x) * 4 + 4, [
        ink,
        ink,
        ink + 40,
        255,
      ]);
    }
  }
  return rgba;
}

void main() {
  group('SignatureCubit', () {
    test('lists, activates, deletes and adds', () async {
      final repo = _Profile();
      final cubit = SignatureCubit(repo, NoticeCubit());
      await Future<void>.delayed(Duration.zero);
      expect(cubit.state.items.length, 2);
      expect(SignatureCubit.isActive(cubit.state.items.first), isTrue);
      expect(cubit.state.images.keys, containsAll(['s1', 's2']));

      await cubit.activate(cubit.state.items[1]);
      expect(repo.activated, 's2');
      expect(SignatureCubit.isActive(cubit.state.items[1]), isTrue);

      await cubit.remove(cubit.state.items.first);
      expect(repo.deleted, 's1');
      expect(cubit.state.items.length, 1);

      cubit.draftDrawn(null);
      expect(cubit.state.draft, isNull);
      final photo = encodePngRgba(_photo(), 200, 100);
      expect(await cubit.draftFromPhoto(photo), isTrue);
      expect(cubit.state.draft, isNotNull);
      expect(cubit.state.draft, isNot(photo));
      await cubit.saveDraft(label: 'Formal', activate: true);
      expect(repo.addedMime, 'image/png');
      expect(repo.addedLabel, 'Formal');
      expect(repo.addedActivate, isTrue);

      // s1 was removed above; the signature left on the account is s2.
      await cubit.rename(cubit.state.items.first, 'Board');
      expect(repo.updatedId, 's2');
      expect(repo.updatedLabel, 'Board');
      expect(cubit.state.draft, isNull);
      await cubit.close();
    });
  });
}

/// Two signatures on the account; the first starts active.
class _Profile implements ProfileRepository {
  final items = <SignatureItemDto>[
    SignatureItemDto.fromPayload(
      const SettingsPayload(
        PayloadDto({'id': 's1', 'label': 'Formal', 'isActive': true}),
      ),
    ),
    SignatureItemDto.fromPayload(
      const SettingsPayload(
        PayloadDto({'id': 's2', 'label': 'Quick', 'isActive': false}),
      ),
    ),
  ];
  String? activated, deleted, addedMime, addedLabel, updatedId, updatedLabel;
  bool? addedActivate;

  @override
  Future<List<SignatureItemDto>> mySignatures() async => items;
  @override
  Future<List<int>?> signatureImage(String? id) async => [0x89, 0x50];
  @override
  Future<void> addSignature(
    String mime,
    String data, {
    String? label,
    bool activate = false,
  }) async {
    addedMime = mime;
    addedLabel = label;
    addedActivate = activate;
  }

  @override
  Future<void> updateSignature(String id, {String? label, String? data}) async {
    updatedId = id;
    updatedLabel = label;
  }

  @override
  Future<void> activateSignature(String id) async {
    activated = id;
    for (var i = 0; i < items.length; i++) {
      final item = items[i];
      items[i] = SignatureItemDto(
        id: item.id,
        hasId: item.hasId,
        labelText: item.labelText,
        active: item.id == id,
      );
    }
  }

  @override
  Future<void> deleteSignature(String? id) async {
    deleted = id;
    items.removeWhere((item) => item.id == id);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
