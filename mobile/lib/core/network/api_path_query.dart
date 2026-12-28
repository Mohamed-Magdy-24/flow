/// Query-string building shared by the grouped route tables.
library;

/// `base?page=1&...` with the set params only, in the order given.
const _firstPage = 'page=1';

String pagedPath(String base, List<String?> params) =>
    '$base?${[_firstPage, ...params.nonNulls].join('&')}';

/// One query param, or null when unset/empty. Dates and sort keys go raw,
/// exactly as the routes have always received them.
String? queryParam(String key, String? value, {bool encode = true}) =>
    value == null || value.isEmpty
    ? null
    : '$key=${encode ? Uri.encodeQueryComponent(value) : value}';
