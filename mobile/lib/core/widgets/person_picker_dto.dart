import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/tokens.dart';

/// The sheet's height: 460 on a tall phone; on a short screen or with the
/// keyboard up it shrinks and its list scrolls instead of overflowing.
/// Never taller than the space actually left above the keyboard, even on a
/// short landscape screen.
double personSheetHeight({
  required double screenHeight,
  required double keyboardHeight,
}) {
  final available = screenHeight - keyboardHeight - Tk.s4 * 2;
  return (screenHeight * 0.85 - keyboardHeight)
      .clamp(0.0, 460.0)
      .clamp(0.0, available < 0 ? 0.0 : available);
}

/// Which of the three resource states the directory is showing.
enum PersonPickerPhase { loading, failed, ready }

/// One person in the directory, display-ready.
class PersonRowDto {
  const PersonRowDto({required this.id, required this.name});

  factory PersonRowDto.fromPayload(PayloadDto person) => PersonRowDto(
    id: person.stringOr('id'),
    name: Strings.iso(person.stringOr('fullName')),
  );

  final String id;
  final String name;
}

/// The directory filtered by the search text, display-ready.
class PersonPickerDto {
  const PersonPickerDto({
    required this.phase,
    required this.failureLabel,
    required this.rows,
  });

  factory PersonPickerDto.fromState(
    ResourceState<List<PayloadDto>> state, {
    required String query,
    required Strings strings,
  }) => switch (state) {
    ResourceLoading<List<PayloadDto>>() => const PersonPickerDto(
      phase: PersonPickerPhase.loading,
      failureLabel: null,
      rows: [],
    ),
    ResourceFailed<List<PayloadDto>>(:final failure) => PersonPickerDto(
      phase: PersonPickerPhase.failed,
      failureLabel: failure.sentence(strings),
      rows: const [],
    ),
    ResourceLoaded<List<PayloadDto>>(:final data) => PersonPickerDto(
      phase: PersonPickerPhase.ready,
      failureLabel: null,
      rows: [
        for (final person in data)
          if (query.isEmpty ||
              person.stringOr('fullName').toLowerCase().contains(query))
            PersonRowDto.fromPayload(person),
      ],
    ),
  };

  final PersonPickerPhase phase;
  final String? failureLabel;
  final List<PersonRowDto> rows;
}
