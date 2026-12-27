import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_section_widgets/signature_view.dart';

/// My signatures, on the account page like the web card: every signature
/// kept on the account, the active one marked, and a new one drawn or
/// taken from a photo. A photo is only ever a way in — what is previewed,
/// saved and shown afterwards is the extracted signature alone.
class SignatureSection extends StatelessWidget {
  const SignatureSection({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => SignatureCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const SignatureView(),
  );
}
