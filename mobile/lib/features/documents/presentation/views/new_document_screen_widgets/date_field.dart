part of '../new_document_screen.dart';

/// A date-typed field.
///
/// Two values, on purpose. The controller the form submits holds the ISO calendar day the server stores,
/// and the text the person reads is the app's own date shape - ١٤/١٢/٢٠٢٦ in Arabic, 14 Dec 2026 in
/// English, day and month padded. Showing the raw 2026-12-31 here is what the web fixed on its own date
/// fields: a paper then carries one date in the reader's format and another as a machine string, and the
/// reader has to work out whether they are the same kind of thing.
class _DateField extends StatefulWidget {
  const _DateField({required this.label, required this.controller});
  final String label;
  final TextEditingController controller;
  @override
  State<_DateField> createState() => _DateFieldState();
}
