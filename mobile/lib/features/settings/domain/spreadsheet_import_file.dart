/// What a picked import file is, before anything is uploaded (#60).
enum SpreadsheetFileKind { csv, xlsx, pdf, unsupported }

/// The extensions the import accepts: CSV text, an Excel workbook, or a
/// text-layer PDF table (a scanned PDF is refused by name on the server).
abstract final class SpreadsheetImportFile {
  static const List<String> allowedExtensions = ['csv', 'xlsx', 'pdf'];

  /// The server's import cap (CSV_IMPORT_MAX_BYTES), checked before upload.
  static const int maxBytes = 1048576;

  static SpreadsheetFileKind classify(String name) {
    final lower = name.toLowerCase();
    if (lower.endsWith('.xlsx')) return SpreadsheetFileKind.xlsx;
    if (lower.endsWith('.pdf')) return SpreadsheetFileKind.pdf;
    if (lower.endsWith('.csv')) return SpreadsheetFileKind.csv;
    return SpreadsheetFileKind.unsupported;
  }
}
