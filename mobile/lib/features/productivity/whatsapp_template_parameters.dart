/// Template body variables for the automatic WhatsApp send (#63),
/// typed one per line in template order. Blank lines carry no value
/// and are dropped; whitespace inside a value is collapsed the way
/// the server (and Meta) require. Over the caps the list is returned
/// whole so the screen can refuse before sending; the server refuses
/// again and never truncates a value into a wrong message.
const int whatsAppParameterMax = 10;
const int whatsAppParameterTextMax = 500;

List<String> whatsAppParameters(String text) => text
    .split('\n')
    .map((line) => line.replaceAll(RegExp(r'\s+'), ' ').trim())
    .where((line) => line.isNotEmpty)
    .toList();

bool whatsAppParametersValid(List<String> parameters) =>
    parameters.length <= whatsAppParameterMax &&
    parameters.every((value) => value.length <= whatsAppParameterTextMax);
