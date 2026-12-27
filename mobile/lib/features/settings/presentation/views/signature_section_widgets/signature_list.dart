import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_section_widgets/signature_row.dart';

/// The kept signatures, or the loading / failure / none line in their
/// place.
class SignatureList extends StatelessWidget {
  const SignatureList({
    super.key,
    required this.strings,
    required this.onReplace,
  });

  final Strings strings;
  final ValueChanged<SignatureItemDto> onReplace;

  @override
  Widget build(BuildContext context) {
    return BlocSelector<SignatureCubit, SignatureState, SignatureState>(
      selector: (state) => state,
      builder: (context, state) {
        if (state.loading) {
          return const Padding(
            padding: EdgeInsets.only(top: Tk.s3),
            child: FlowLoadingView(size: 56),
          );
        }
        if (state.failure != null) {
          return Padding(
            padding: const EdgeInsets.only(top: Tk.s3),
            child: FlowFailed(
              message: state.failure!.sentence(strings),
              onRetry: context.read<SignatureCubit>().load,
              retryLabel: strings('retry'),
            ),
          );
        }
        if (state.items.isEmpty) {
          return Padding(
            padding: const EdgeInsets.only(top: Tk.s3),
            child: Text(
              strings('account.signatureNone'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          );
        }
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (final item in SignatureItemDto.listFromState(
              state,
              strings: strings,
            ))
              SignatureRow(
                strings: strings,
                item: item,
                busy: state.busy,
                onReplace: () => onReplace(item),
              ),
          ],
        );
      },
    );
  }
}
