part of '../document_screen.dart';

class DocumentScreen extends StatelessWidget {
  const DocumentScreen({super.key, required this.id});
  final String id;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => DocumentCubit(
      context.read<DocumentRepository>(),
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
      id,
    ),
    child: const _DocumentView(),
  );
}
