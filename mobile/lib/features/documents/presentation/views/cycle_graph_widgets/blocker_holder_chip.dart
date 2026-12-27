import 'dart:typed_data';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/paper_progress_dto.dart';

/// One blocker: their photo when the server says they have one,
/// initials otherwise — the name always beside it. The photo is
/// fetched once, when the chip appears or the person changes, never
/// in build, so the live refresh does not re-download it.
class BlockerHolderChip extends StatefulWidget {
  const BlockerHolderChip({super.key, required this.holder});

  final PaperBlockerDto holder;

  @override
  State<BlockerHolderChip> createState() => _BlockerHolderChipState();
}

class _BlockerHolderChipState extends State<BlockerHolderChip> {
  Future<List<int>>? _photo;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(BlockerHolderChip oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.holder.id != widget.holder.id ||
        oldWidget.holder.hasAvatar != widget.holder.hasAvatar) {
      _load();
    }
  }

  void _load() {
    final holder = widget.holder;
    _photo = holder.canLoadPhoto ? _fetch(holder.id!) : null;
  }

  Future<List<int>> _fetch(String id) async {
    try {
      return await context.read<ProfileRepository>().avatar(id);
    } catch (_) {
      return const [];
    }
  }

  @override
  Widget build(BuildContext context) {
    final holder = widget.holder;
    final photo = _photo;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (photo == null)
          BlockerHolderAvatar(holder: holder, bytes: null)
        else
          FutureBuilder<List<int>>(
            future: photo,
            builder: (context, snapshot) =>
                BlockerHolderAvatar(holder: holder, bytes: snapshot.data),
          ),
        const SizedBox(width: Tk.s1),
        Text(Strings.iso(holder.name), style: flowText(Tk.tSm)),
      ],
    );
  }
}

/// A blocker's face: the photo when it loaded, initials otherwise.
class BlockerHolderAvatar extends StatelessWidget {
  const BlockerHolderAvatar({
    super.key,
    required this.holder,
    required this.bytes,
  });

  final PaperBlockerDto holder;
  final List<int>? bytes;

  @override
  Widget build(BuildContext context) {
    final photo = bytes;
    final hasPhoto = photo != null && photo.isNotEmpty;
    return CircleAvatar(
      radius: 12,
      backgroundColor: Palette.accentSoft,
      backgroundImage: hasPhoto ? MemoryImage(Uint8List.fromList(photo)) : null,
      child: hasPhoto
          ? null
          : Text(
              holder.initials,
              style: flowText(
                Tk.tXs,
                w: FontWeight.w600,
                color: Palette.accentStrong,
              ),
            ),
    );
  }
}
