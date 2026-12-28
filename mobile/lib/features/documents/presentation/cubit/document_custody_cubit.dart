import 'package:flutter_bloc/flutter_bloc.dart';

/// Who holds the paper original and where it is, as typed in the
/// custody dialog before it resolves.
class DocumentCustodyState {
  const DocumentCustodyState({this.holder = '', this.location = ''});

  final String holder;
  final String location;
}

/// The custody dialog's entry, seeded from what is recorded now.
class DocumentCustodyCubit extends Cubit<DocumentCustodyState> {
  DocumentCustodyCubit({String? holder, String? location})
    : super(
        DocumentCustodyState(holder: holder ?? '', location: location ?? ''),
      );

  void holderChanged(String value) {
    if (!isClosed) {
      emit(DocumentCustodyState(holder: value, location: state.location));
    }
  }

  void locationChanged(String value) {
    if (!isClosed) {
      emit(DocumentCustodyState(holder: state.holder, location: value));
    }
  }
}
