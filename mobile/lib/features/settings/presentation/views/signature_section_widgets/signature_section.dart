part of '../signature_section.dart';

class SignatureSection extends StatelessWidget {
  const SignatureSection({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => SignatureCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const _SignatureView(),
  );
}
