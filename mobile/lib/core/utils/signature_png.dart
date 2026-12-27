import 'dart:io' show ZLibEncoder;
import 'dart:typed_data';
import 'dart:ui' as ui;

import 'package:flow_mobile/core/utils/signature_pixels.dart';

final _crcTable = () {
  final table = List<int>.filled(256, 0);
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) {
      c = c & 1 != 0 ? 0xEDB88320 ^ (c >> 1) : c >> 1;
    }
    table[n] = c;
  }
  return table;
}();

int _crc32(List<int> bytes) {
  var c = 0xFFFFFFFF;
  for (final b in bytes) {
    c = _crcTable[(c ^ b) & 0xFF] ^ (c >> 8);
  }
  return c ^ 0xFFFFFFFF;
}

/// A minimal PNG writer: 8-bit RGBA, one filter byte per row, zlib at its
/// best. A mostly transparent signature compresses to a few kilobytes.
Uint8List encodePngRgba(Uint8List rgba, int width, int height) {
  final raw = Uint8List(height * (1 + width * 4));
  for (var y = 0; y < height; y++) {
    raw.setRange(
      y * (1 + width * 4) + 1,
      (y + 1) * (1 + width * 4),
      rgba,
      y * width * 4,
    );
  }
  final ihdr = ByteData(13)
    ..setUint32(0, width)
    ..setUint32(4, height)
    ..setUint8(8, 8) // bits per channel
    ..setUint8(9, 6); // colour type: RGBA
  final out = BytesBuilder()
    ..add(const [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  void chunk(String type, List<int> data) {
    final head = ByteData(4)..setUint32(0, data.length);
    final body = [...type.codeUnits, ...data];
    final crc = ByteData(4)..setUint32(0, _crc32(body));
    out
      ..add(head.buffer.asUint8List())
      ..add(body)
      ..add(crc.buffer.asUint8List());
  }

  chunk('IHDR', ihdr.buffer.asUint8List());
  chunk('IDAT', ZLibEncoder(level: 9).convert(raw));
  chunk('IEND', const []);
  return out.toBytes();
}

/// A photo in, the signature alone out as a transparent PNG, or null when
/// the picture cannot be read or carries no readable ink. The photo is
/// decoded capped at 1400px wide, so a camera original never sits in
/// memory at full size, and the result is shrunk until the server takes it.
Future<Uint8List?> extractSignaturePng(Uint8List photo) async {
  ui.Codec codec;
  try {
    codec = await ui.instantiateImageCodec(
      photo,
      targetWidth: 1400,
      allowUpscaling: false,
    );
  } catch (_) {
    return null; // Not a picture this device can read.
  }
  try {
    final frame = await codec.getNextFrame();
    final image = frame.image;
    try {
      final data = await image.toByteData(format: ui.ImageByteFormat.rawRgba);
      if (data == null) return null;
      final extracted = extractSignaturePixels(
        data.buffer.asUint8List(),
        image.width,
        image.height,
      );
      if (extracted == null) return null;
      var pixels = extracted;
      var png = encodePngRgba(pixels.rgba, pixels.width, pixels.height);
      while (png.length > signatureMaxBytes && pixels.width > 360) {
        pixels = halveSignaturePixels(pixels);
        png = encodePngRgba(pixels.rgba, pixels.width, pixels.height);
      }
      return png.length > signatureMaxBytes ? null : png;
    } finally {
      image.dispose();
    }
  } catch (_) {
    return null;
  } finally {
    codec.dispose();
  }
}
