part of '../navision_modules_screen.dart';

extension _NavisionModulesScreenStateParts2 on _NavisionModulesScreenState {
  Future<void> _edit(String key, PayloadDto fields) async {
    final t = context.read<LocaleCubit>().state;
    final controllers = {
      for (final e in fields.entries)
        e.key: TextEditingController(text: '${e.value}'),
    };
    final saved = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(key.isEmpty ? t('archiveAdd') : Strings.ltr(key)),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              for (final e in controllers.entries)
                FlowField(label: e.key, controller: e.value, rtlAware: true),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: Text(t('cancel')),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: Text(t('save')),
          ),
        ],
      ),
    );
    if (saved == true) {
      await _write(
        PayloadDto({
          'action': key.isEmpty ? 'create' : 'update',
          if (key.isNotEmpty) 'key': key,
          'values': {
            for (final e in controllers.entries)
              if (e.value.text.isNotEmpty) e.key: e.value.text,
          },
        }),
      );
    }
    for (final c in controllers.values) {
      c.dispose();
    }
  }
}
