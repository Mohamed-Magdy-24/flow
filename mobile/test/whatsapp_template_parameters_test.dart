import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/features/productivity/whatsapp_template_parameters.dart';

void main() {
  test('template values read one per line, in order, blanks dropped', () {
    expect(whatsAppParameters(' CDV-1 \n\nMagdy  Aly \n'), [
      'CDV-1',
      'Magdy Aly',
    ]);
    expect(whatsAppParameters(''), isEmpty);
  });

  test('caps mirror the server refusal', () {
    expect(whatsAppParametersValid(['CDV-1']), isTrue);
    expect(whatsAppParametersValid(List.filled(11, 'x')), isFalse);
    expect(whatsAppParametersValid(['x' * 501]), isFalse);
  });
}
