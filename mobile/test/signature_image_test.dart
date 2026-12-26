import 'dart:io' show ZLibDecoder;
import 'dart:typed_data';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/utils/signature_image.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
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
  group('signatureMimeOf', () {
    test('names PNG and JPEG by their bytes, not a file name', () {
      expect(
        signatureMimeOf(const [
          0x89,
          0x50,
          0x4E,
          0x47,
          0x0D,
          0x0A,
          0x1A,
          0x0A,
          1,
        ]),
        'image/png',
      );
      expect(signatureMimeOf(const [0xFF, 0xD8, 0xFF, 0xE0, 1]), 'image/jpeg');
      expect(signatureMimeOf(const [0x47, 0x49, 0x46, 0x38]), isNull);
      expect(signatureMimeOf(const []), isNull);
    });
  });

  group('extractSignaturePixels', () {
    test('keeps the ink, drops the paper, crops to the ink', () {
      final out = extractSignaturePixels(_photo(), 200, 100)!;
      // The stroke is 80x10 plus the pad; the photo around it is gone.
      expect(out.width, 96);
      expect(out.height, 26);
      // Corners are the paper: fully transparent.
      expect(out.rgba[3], 0);
      // The middle is ink: opaque, and its colour kept.
      final mid = (13 * out.width + 48) * 4;
      expect(out.rgba[mid + 3], 255);
      expect(out.rgba[mid + 2], greaterThan(out.rgba[mid]));
    });

    test('a blank page and a dark frame are not signatures', () {
      expect(
        extractSignaturePixels(_photo(paper: 242, ink: 242), 200, 100),
        isNull,
      );
      expect(
        extractSignaturePixels(_photo(paper: 20, ink: 10), 200, 100),
        isNull,
      );
    });

    test('faint ink on grey paper still separates', () {
      expect(
        extractSignaturePixels(_photo(paper: 190, ink: 110), 200, 100),
        isNotNull,
      );
    });
  });

  group('encodePngRgba', () {
    test('writes a PNG whose IDAT inflates to the rows given', () {
      final pixels = extractSignaturePixels(_photo(), 200, 100)!;
      final png = encodePngRgba(pixels.rgba, pixels.width, pixels.height);
      expect(signatureMimeOf(png), 'image/png');
      final view = ByteData.sublistView(png);
      expect(view.getUint32(16), pixels.width); // IHDR width
      expect(view.getUint32(20), pixels.height); // IHDR height
      // Walk the chunks to the IDAT and inflate it.
      var offset = 8;
      List<int>? idat;
      while (offset < png.length) {
        final length = view.getUint32(offset);
        final type = String.fromCharCodes(png.sublist(offset + 4, offset + 8));
        if (type == 'IDAT') idat = png.sublist(offset + 8, offset + 8 + length);
        offset += 12 + length;
      }
      final raw = ZLibDecoder().convert(idat!);
      expect(raw.length, pixels.height * (1 + pixels.width * 4));
    });
  });

  test(
    'extractSignaturePng stores the signature alone, never the photo',
    () async {
      final photo = encodePngRgba(_photo(), 200, 100);
      final png = (await extractSignaturePng(photo))!;
      expect(signatureMimeOf(png), 'image/png');
      final view = ByteData.sublistView(png);
      expect(view.getUint32(16), lessThan(200));
      expect(view.getUint32(20), lessThan(100));
      expect(await extractSignaturePng(Uint8List.fromList([1, 2, 3])), isNull);
    },
  );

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
  final items = <PayloadDto>[
    PayloadDto({'id': 's1', 'label': 'Formal', 'isActive': true}),
    PayloadDto({'id': 's2', 'label': 'Quick', 'isActive': false}),
  ];
  String? activated, deleted, addedMime, addedLabel, updatedId, updatedLabel;
  bool? addedActivate;

  @override
  Future<List<PayloadDto>> mySignatures() async => items;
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
    for (final item in items) {
      item['isActive'] = item['id'] == id;
    }
  }

  @override
  Future<void> deleteSignature(String? id) async {
    deleted = id;
    items.removeWhere((item) => item['id'] == id);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
