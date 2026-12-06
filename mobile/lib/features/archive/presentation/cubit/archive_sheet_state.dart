
/// Shared by the add and bulk-import sheets: the factory, the day, the busy flag.
class ArchiveSheetState {
  const ArchiveSheetState({this.busy = false});
  final bool busy;
}
