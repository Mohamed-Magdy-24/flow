import 'dart:io' show ZLibDecoder;
import 'dart:typed_data';

import 'package:flow_mobile/core/utils/signature_image.dart';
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
}
