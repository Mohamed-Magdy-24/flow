import 'package:flutter_bloc/flutter_bloc.dart';

/// Step state for the onboarding tour; the screen itself is stateless.
final class OnboardingTourCubit extends Cubit<int> {
  OnboardingTourCubit() : super(0);

  void next() => emit(state + 1);
  void back() => emit(state > 0 ? state - 1 : 0);
}
