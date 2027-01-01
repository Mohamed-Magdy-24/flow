/// The sentence a refusal under one field uses, chosen by the reason the server named.
///
/// The server sends a reason code, never a sentence, and the phone prints the sentence for it. A
/// reason this table does not know falls back to "this value is not valid" on the right field, so a
/// person still learns where the problem is; every reason the server can name is listed here, and
/// the web keeps the same table so a refusal reads the same on both surfaces.
const Map<String, String> fieldReasonKeys = {
  'required': 'errors.field.required',
  'invalid_type': 'errors.field.required',
  'length': 'errors.field.length',
  'too_small': 'errors.field.length',
  'too_big': 'errors.field.length',
  'name_empty': 'errors.field.required',
  'name_digits': 'errors.field.noDigits',
  'name_too_long': 'errors.field.length',
  'name_control': 'errors.field.noControl',
  'email_shape': 'errors.field.emailShape',
  'email_domain': 'errors.field.emailDomain',
  'number_empty': 'errors.field.required',
  'number_letters': 'errors.field.noLetters',
  'number_format': 'errors.field.numberFormat',
  'invalid_string': 'errors.field.invalid',
  'invalid_format': 'errors.field.invalid',
  'invalid_value': 'errors.field.invalidChoice',
  'invalid_union': 'errors.field.invalidChoice',
  'unrecognized_key': 'errors.field.unknownField',
  'unrecognized_keys': 'errors.field.unknownField',
  // An outbound address our own rule refused: each cause says what to change about the address.
  'outbound_not_url': 'errors.field.addressShape',
  'outbound_scheme': 'errors.field.addressScheme',
  'outbound_credentials': 'errors.field.addressCredentials',
  'outbound_metadata': 'errors.field.addressMetadata',
  'duplicate': 'errors.field.duplicate',
  'unknown_reference': 'errors.field.unknownReference',
};

/// The key of the sentence for one reason, or the general one when the reason is unknown.
String fieldReasonSentence(String reason) =>
    fieldReasonKeys[reason] ?? 'errors.field.invalid';
