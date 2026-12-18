import 'dart:io' show ZLibEncoder;
import 'dart:typed_data';
import 'dart:ui' as ui;

/// Turning a photo of a signature on paper into the signature alone.
///
/// The photo itself is never stored or shown: it is decoded on the device,
/// the paper background is thresholded away, the ink is cropped to its
/// bounding box and only that transparent PNG leaves this file. There is no
/// image package in the app, so decoding is `dart:ui`'s codec and the PNG
/// is written by the small encoder below.

/// The server refuses a signature over 512 KiB; stay under it with room.
const int signatureMaxBytes = 500 * 1024;

/// The type the bytes actually are, from their magic numbers, or null when
/// they are neither PNG nor JPEG. The server checks the declared type
/// against the bytes, so a JPEG declared as PNG is refused — callers must
/// send what this returns, never a guessed type or a file extension.
String? signatureMimeOf(List<int> bytes) {
  const png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
  if (bytes.length >= png.length) {
    var match = true;
    for (var i = 0; i < png.length; i++) {
      if (bytes[i] != png[i]) match = false;
    }
    if (match) return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF) {
    return 'image/jpeg';
  }
  return null;
}

/// Raw RGBA pixels, four bytes per pixel, row by row.
class SignaturePixels {
  const SignaturePixels(this.rgba, this.width, this.height);
  final Uint8List rgba;
  final int width;
  final int height;
}

/// The ink alone: paper made transparent, cropped to the ink's bounding box.
///
/// The split between paper and ink is Otsu's threshold on luminance, so a
/// grey photo under office light works as well as a white scan. Alpha ramps
/// with darkness instead of cutting hard, which keeps pen edges smooth.
/// Returns null when there is no readable ink — a blank page, a photo with
/// no contrast, or a frame the ink fills (not paper) — so the caller can
/// refuse rather than store the whole photo.
SignaturePixels? extractSignaturePixels(Uint8List rgba, int width, int height) {
  if (width <= 0 || height <= 0 || rgba.length < width * height * 4) return null;
  final count = width * height;
  final lum = Uint8List(count);
  final hist = List<int>.filled(256, 0);
  for (var i = 0; i < count; i++) {
    final o = i * 4;
    // A transparent pixel is paper, whatever colour it claims.
    final l = rgba[o + 3] < 128
        ? 255
        : (rgba[o] * 299 + rgba[o + 1] * 587 + rgba[o + 2] * 114) ~/ 1000;
    lum[i] = l;
    hist[l]++;
  }

  // Otsu: the threshold that separates the two luminance classes best.
  var sum = 0;
  for (var i = 0; i < 256; i++) {
    sum += i * hist[i];
  }
  var sumB = 0, weightB = 0, best = -1.0, threshold = 0;
  for (var i = 0; i < 256; i++) {
    weightB += hist[i];
    if (weightB == 0) continue;
    final weightF = count - weightB;
    if (weightF == 0) break;
    sumB += i * hist[i];
    final meanB = sumB / weightB;
    final meanF = (sum - sumB) / weightF;
    final between = weightB * weightF * (meanB - meanF) * (meanB - meanF);
    if (between > best) {
      best = between;
      threshold = i;
    }
  }

  var ink = 0, inkSum = 0;
  for (var i = 0; i < count; i++) {
    if (lum[i] <= threshold) {
      ink++;
      inkSum += lum[i];
    }
  }
  // No ink, or ink everywhere (a dark frame, not paper), is not a signature.
  if (ink < 40 || ink > count ~/ 2) return null;
  final inkMean = inkSum / ink;

  // The paper's own brightness, near the bright end but past glare specks.
  var seen = 0, paper = 255;
  for (var i = 0; i < 256; i++) {
    seen += hist[i];
    if (seen >= count * 9 ~/ 10) {
      paper = i;
      break;
    }
  }
  // Faint pencil on grey paper still separates; a blank page does not.
  if (paper - inkMean < 40) return null;

  final alpha = Uint8List(count);
  var minX = width, minY = height, maxX = -1, maxY = -1;
  final span = paper - inkMean;
  for (var y = 0; y < height; y++) {
    for (var x = 0; x < width; x++) {
      final i = y * width + x;
      var a = ((paper - lum[i]) * 255 / span).round();
      if (a < 16) a = 0;
      if (a > 255) a = 255;
      alpha[i] = a;
      if (a > 32) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;

  const pad = 8;
  minX = minX - pad < 0 ? 0 : minX - pad;
  minY = minY - pad < 0 ? 0 : minY - pad;
  maxX = maxX + pad >= width ? width - 1 : maxX + pad;
  maxY = maxY + pad >= height ? height - 1 : maxY + pad;
  final w = maxX - minX + 1;
  final h = maxY - minY + 1;
  final out = Uint8List(w * h * 4);
  for (var y = 0; y < h; y++) {
    for (var x = 0; x < w; x++) {
      final from = (minY + y) * width + (minX + x);
      final to = (y * w + x) * 4;
      out[to] = rgba[from * 4];
      out[to + 1] = rgba[from * 4 + 1];
      out[to + 2] = rgba[from * 4 + 2];
      out[to + 3] = alpha[from];
    }
  }
  return SignaturePixels(out, w, h);
}

/// Half the size, averaging each 2x2 block. Used only to bring an extracted
/// PNG under the server's size limit without decoding the photo again.
SignaturePixels halveSignaturePixels(SignaturePixels src) {
  final w = (src.width + 1) ~/ 2;
  final h = (src.height + 1) ~/ 2;
  final out = Uint8List(w * h * 4);
  for (var y = 0; y < h; y++) {
    for (var x = 0; x < w; x++) {
      var n = 0;
      final sums = [0, 0, 0, 0];
      for (var dy = 0; dy < 2; dy++) {
        for (var dx = 0; dx < 2; dx++) {
          final sx = x * 2 + dx, sy = y * 2 + dy;
          if (sx >= src.width || sy >= src.height) continue;
          final o = (sy * src.width + sx) * 4;
          for (var c = 0; c < 4; c++) {
            sums[c] += src.rgba[o + c];
          }
          n++;
        }
      }
      final to = (y * w + x) * 4;
      for (var c = 0; c < 4; c++) {
        out[to + c] = sums[c] ~/ n;
      }
    }
  }
  return SignaturePixels(out, w, h);
}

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
    raw.setRange(y * (1 + width * 4) + 1, (y + 1) * (1 + width * 4),
        rgba, y * width * 4);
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
    codec = await ui.instantiateImageCodec(photo, targetWidth: 1400, allowUpscaling: false);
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
          data.buffer.asUint8List(), image.width, image.height);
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
