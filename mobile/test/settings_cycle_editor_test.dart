import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_board_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/cycle_branch_dto.dart';

import 'settings_cycle_editor_fakes.dart';

import 'package:flutter_test/flutter_test.dart';

PayloadDto savedNode(CycleBoardDto board, String id) =>
    PayloadDto.fromDynamic(board.saveDto.toJson())
        .list('nodes')
        .firstWhere((node) => node.stringOr('id') == id);

void main() {
  group('cycle editor save payload', () {
    test('every card and untouched config rides through the save', () {
      final board = CycleBoardDto.fromCanvas(canvas());
      final trigger = savedNode(board, 't1');
      expect(trigger.stringOr('kind'), 'trigger');
      expect(trigger.dto('config').stringOr('futureKey'), 'kept');
      final stage = savedNode(board, 'n1');
      // Absent quorum/action stay absent: the running stage keeps its
      // own values instead of an editor default overwriting them.
      expect(stage.dto('config').hasValue('approvalQuorum'), isFalse);
      expect(stage.dto('config').hasValue('actionKind'), isFalse);
      expect(
        stage.dto('config').list('comments').single.stringOr('body'),
        'Bank letter',
      );
      // Empty spawn rows drop; the matrix and legacy operator survive.
      expect(stage.dto('config').list('spawns'), hasLength(1));
      expect(
        stage.dto('config').dto('stagePermissions').strings('viewRoleCodes'),
        ['auditor'],
      );
      expect(stage.dto('condition').stringOr('op'), 'gt');
      // A subflow is held by nobody, whatever the stored card says.
      final subflow = savedNode(board, 's1');
      expect(subflow.stringOr('ownerKind'), 'none');
      expect(subflow.string('ownerRole'), isNull);
    });

    test('owner, quorum, spawn and matrix edits overlay the config', () {
      final board = CycleBoardDto.fromCanvas(canvas());
      final node = board.nodeById('n1')!;
      node.setOwnerRole('factory_manager');
      node.approvalQuorum = 3;
      node.touch('approvalQuorum');
      node.spawns.add(CycleSpawnDto(typeCode: 'PO', required: false));
      node.touch('spawns');
      node.stagePermissions.editUserIds.add('u3');
      node.touch('stagePermissions');
      final stage = savedNode(board, 'n1');
      expect(stage.stringOr('ownerRole'), 'factory_manager');
      expect(
        stage.dto('config').stringOr('resolver'),
        'creator_factory_manager',
      );
      expect(stage.dto('config').hasValue('roleCode'), isFalse);
      expect(stage.dto('config').integer('approvalQuorum'), 3);
      expect(stage.dto('config').list('spawns'), hasLength(2));
      expect(
        stage.dto('config').dto('stagePermissions').strings('editUserIds'),
        ['u3'],
      );
      // A named person is one seat: the quorum resets with the owner.
      node.setOwnerPerson('u9', 'Nadia');
      final personStage = savedNode(board, 'n1');
      expect(personStage.stringOr('ownerUserId'), 'u9');
      expect(personStage.dto('config').integer('approvalQuorum'), 1);
    });

    test('validation mirrors the server refusals', () {
      final board = CycleBoardDto.fromCanvas(canvas());
      expect(board.saveDto.issues, isEmpty);
      board.nodeById('n1')!.setOwnerRole(null);
      board.nodeById('s1')!.subflowTypeCode = '';
      final keys = board.saveDto.issues.map((issue) => issue.messageKey);
      expect(keys, contains('canvas.validation.noHolder'));
      expect(keys, contains('canvas.subflowNeedsType'));
    });
  });

  group('CycleBoardCubit', () {
    test('edit, branch, add, delete and save through the endpoint', () async {
      final admin = FakeCycleAdmin();
      final cubit = CycleBoardCubit(
        admin,
        FakeCycleProfile(),
        FakeCycleCollaboration(),
        NoticeCubit(),
        typeCode: 'CDV',
      );
      await cubit.stream.firstWhere(
        (state) => state is ResourceLoaded<CycleBoardData>,
      );
      final data = (cubit.state as ResourceLoaded<CycleBoardData>).data;
      expect(data.options.roles, contains('cfo'));
      expect(data.options.people.single.fullName, 'Nadia');
      expect(data.dirty, isFalse);

      cubit.editNode('n1', (node) {
        node.approvalQuorum = 2;
        node.touch('approvalQuorum');
      });
      cubit.setBranchTarget('n1', CycleBranchSide.notTaken, 's1');
      final added = cubit.addNode('approval');
      expect(added, isNotNull);
      // The new stage has no holder yet, so saving is refused first.
      expect(await cubit.save(), isFalse);
      expect(admin.savedId, isNull);
      cubit.editNode(added!, (node) => node.setOwnerRole('cfo'));
      cubit.deleteNode(added);
      expect(await cubit.save(), isTrue);
      expect(admin.savedId, 'cycle-1');
      final after = (cubit.state as ResourceLoaded<CycleBoardData>).data;
      expect(after.dirty, isFalse);
      expect(after.board!.id, 'cycle-2');
      final sent = PayloadDto.fromDynamic(admin.saved!.toJson());
      final edges = sent.list('edges');
      // The false side moved to the subflow; no duplicate wire remains.
      expect(
        edges.where(
          (edge) =>
              edge.stringOr('from') == 'n1' && edge.stringOr('to') == 's1',
        ),
        hasLength(1),
      );
      await cubit.close();
    });
  });
}
