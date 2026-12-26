import 'dart:convert';
import 'dart:ui' as ui;

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// A signature drawn with a finger or a mouse, the phone's side of the web signature pad.
///
/// The strokes are kept as points and rendered to a PNG at the pad's own size, so what the
/// approver drew is exactly what the server stores and what the timeline shows later.
/// [onChanged] receives the PNG as base64 (no `data:` prefix) after every stroke, and null
/// once the pad is cleared, so a caller can refuse to send an empty signature.
class SignaturePad extends StatefulWidget {
  const SignaturePad({
    super.key,
    required this.t,
    required this.onChanged,
    this.height = 176,
  });
  final Strings t;
  final ValueChanged<String?> onChanged;
  final double height;

  @override
  State<SignaturePad> createState() => _SignaturePadState();
}

class _SignaturePadState extends State<SignaturePad> {
  final _strokes = <List<Offset>>[];
  List<Offset>? _current;
  Size _size = Size.zero;

  Future<void> _emit() async {
    if (_strokes.isEmpty || _size.isEmpty) {
      widget.onChanged(null);
      return;
    }
    final recorder = ui.PictureRecorder();
    final canvas = Canvas(recorder);
    canvas.drawRect(
      Offset.zero & _size,
      Paint()..color = const Color(0xFFFFFFFF),
    );
    _paint(canvas);
    final image = await recorder.endRecording().toImage(
      _size.width.round(),
      _size.height.round(),
    );
    final data = await image.toByteData(format: ui.ImageByteFormat.png);
    if (data == null) {
      widget.onChanged(null);
      return;
    }
    widget.onChanged(base64Encode(data.buffer.asUint8List()));
  }

  void _paint(Canvas canvas) {
    final paint = Paint()
      ..color = const Color(0xFF111111)
      ..strokeWidth = 2.6
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;
    for (final stroke in _strokes) {
      if (stroke.length == 1) {
        canvas.drawCircle(
          stroke.first,
          1.6,
          Paint()..color = const Color(0xFF111111),
        );
        continue;
      }
      final path = Path()..moveTo(stroke.first.dx, stroke.first.dy);
      for (final point in stroke.skip(1)) {
        path.lineTo(point.dx, point.dy);
      }
      canvas.drawPath(path, paint);
    }
  }

  void _clear() {
    setState(() {
      _strokes.clear();
      _current = null;
    });
    widget.onChanged(null);
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.t;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('actionsSignatureHint'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s2),
        LayoutBuilder(
          builder: (context, constraints) {
            _size = Size(constraints.maxWidth, widget.height);
            return DecoratedBox(
              decoration: BoxDecoration(
                color: const Color(0xFFFFFFFF),
                border: Border.all(color: Palette.borderStrong),
                borderRadius: BorderRadius.circular(Tk.rMd),
              ),
              child: GestureDetector(
                behavior: HitTestBehavior.opaque,
                onPanDown: (d) => setState(() {
                  _current = [d.localPosition];
                  _strokes.add(_current!);
                }),
                onPanUpdate: (d) =>
                    setState(() => _current?.add(d.localPosition)),
                onPanEnd: (_) {
                  _current = null;
                  _emit();
                },
                child: CustomPaint(size: _size, painter: _PadPainter(_strokes)),
              ),
            );
          },
        ),
        const SizedBox(height: Tk.s2),
        Align(
          alignment: AlignmentDirectional.centerEnd,
          child: TextButton.icon(
            onPressed: _strokes.isEmpty ? null : _clear,
            icon: const Icon(Icons.refresh, size: 16),
            label: Text(t('actionsSignatureClear')),
          ),
        ),
      ],
    );
  }
}

class _PadPainter extends CustomPainter {
  const _PadPainter(this.strokes);
  final List<List<Offset>> strokes;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFF111111)
      ..strokeWidth = 2.6
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;
    for (final stroke in strokes) {
      if (stroke.length == 1) {
        canvas.drawCircle(
          stroke.first,
          1.6,
          Paint()..color = const Color(0xFF111111),
        );
        continue;
      }
      final path = Path()..moveTo(stroke.first.dx, stroke.first.dy);
      for (final point in stroke.skip(1)) {
        path.lineTo(point.dx, point.dy);
      }
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(_PadPainter old) => true;
}
