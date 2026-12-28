import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/flow_picker.dart';
import 'package:flow_mobile/features/auth/domain/entities/department.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_state.dart';
import 'package:flow_mobile/features/auth/presentation/dtos/login_view_dto.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/thread_cubit.dart';
import 'package:flow_mobile/features/messages/presentation/dtos/messages_view_dto.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/onboarding/presentation/dtos/onboarding_view_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _t = Strings('en');

void main() {
  group('LoginViewDto', () {
    test('registering resolves keys, visibility and picker options', () {
      const state = LoginState(
        registering: true,
        departments: [
          Department(
            id: 'd1',
            siteCode: 'BNF',
            nameEn: 'Finance',
            nameAr: 'المالية',
          ),
        ],
        factory: 'BNF',
      );
      final dto = LoginViewDto.fromState(
        state,
        strings: _t,
        serverIsCompiled: false,
      );
      expect(dto.titleKey, 'regTitle');
      expect(dto.submitKey, 'regSubmit');
      expect(dto.showServer, isTrue);
      expect(dto.showRegisterFields, isTrue);
      expect(dto.showRememberMe, isFalse);
      expect(dto.factoryOptions, [
        const FlowPickerOptionDto(value: 'BNF', label: 'BNF'),
      ]);
      expect(dto.departmentOptions, [
        const FlowPickerOptionDto(value: 'd1', label: 'Finance'),
      ]);
    });

    test('awaiting code hides credentials and server', () {
      final dto = LoginViewDto.fromState(
        const LoginState(challengeToken: 'x'),
        strings: _t,
        serverIsCompiled: false,
      );
      expect(dto.awaitingCode, isTrue);
      expect(dto.showCredentials, isFalse);
      expect(dto.showServer, isFalse);
      expect(dto.titleKey, 'twoFactorTitle');
    });
  });

  group('TourViewDto', () {
    test('step label, dots, chips and arrow resolve per step', () {
      const steps = [
        OnboardingStep('welcome'),
        OnboardingStep('documents'),
        OnboardingStep('guide', target: 'guide'),
      ];
      final dto = TourViewDto.fromSteps(steps, step: 1, strings: _t, rtl: true);
      expect(dto.isLast, isFalse);
      expect(dto.showSkip, isTrue);
      expect(dto.dots, [false, true, false]);
      expect(dto.chips.first, OnboardingChip.approvals);
      expect(dto.current.icon, OnboardingStepKind.documents.icon);
      expect(dto.stepOfLabel, contains('2'));
      final last = TourViewDto.fromSteps(
        steps,
        step: 2,
        strings: _t,
        rtl: false,
      );
      expect(last.nextLabelKey, 'onboarding.finish');
      expect(last.showSkip, isFalse);
    });
  });

  group('messages DTOs', () {
    test('conversation row words unread and empty last message', () {
      final dto = ConversationRowDto.fromConversation(
        const ConversationDto(peerName: 'Mona', unread: 2),
        strings: _t,
      );
      expect(dto.unread, isTrue);
      expect(dto.unreadLabel, contains('2'));
      expect(dto.lastLabel, _t('noMessages'));
    });

    test('thread phases and bubble sides', () {
      const loaded = ThreadState(
        data: ResourceLoaded(
          ThreadData([
            MessageDto(senderId: 'me', body: 'hi'),
            MessageDto(senderId: 'them', body: 'yo'),
          ], 'me'),
        ),
      );
      final dto = ThreadViewDto.fromState(loaded, strings: _t);
      expect(dto.phase, ThreadPhase.ready);
      expect(dto.bubbles.map((b) => b.mine), [true, false]);
      expect(
        ThreadViewDto.fromState(const ThreadState(), strings: _t).phase,
        ThreadPhase.loading,
      );
    });

    test('contact sheet filters by query', () {
      final dto = ContactSheetDto.fromContacts(
        const [
          ContactDto(id: '1', fullName: 'Mona'),
          ContactDto(id: '2', fullName: 'Omar'),
        ],
        query: 'mon',
        strings: _t,
      );
      expect(dto.shown.single.id, '1');
    });
  });
}
