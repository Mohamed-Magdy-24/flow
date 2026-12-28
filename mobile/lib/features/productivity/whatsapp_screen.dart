import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens_widgets/insight_top_bar.dart';
import 'package:flow_mobile/features/productivity/productivity_actions.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries_card.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries_cubit.dart';
import 'package:flow_mobile/features/productivity/whatsapp_template_parameters.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// WhatsApp from the phone (#63): automatic sending through the company's
/// number when the operator configured it (announcement senders only,
/// audited on the server), otherwise the manual wa.me link opens WhatsApp
/// with the message ready to send from the person's own account.
class WhatsAppScreen extends StatelessWidget {
  const WhatsAppScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) =>
          WhatsAppDeliveriesCubit(context.read<ProductivityRepository>()),
      child: const WhatsAppScreenBody(),
    );
  }
}

/// The send form and, for announcement senders, the recent deliveries
/// under it.
class WhatsAppScreenBody extends StatefulWidget {
  const WhatsAppScreenBody({super.key});

  @override
  State<WhatsAppScreenBody> createState() => _WhatsAppScreenBodyState();
}

class _WhatsAppScreenBodyState extends State<WhatsAppScreenBody> {
  final _phone = TextEditingController();
  final _message = TextEditingController();
  final _templateParameters = TextEditingController();
  bool? _configured;
  bool _sending = false;
  String? _note;

  static const _links = MethodChannel('com.flow.flow_mobile/links');

  @override
  void initState() {
    super.initState();
    _loadStatus();
  }

  @override
  void dispose() {
    _phone.dispose();
    _message.dispose();
    _templateParameters.dispose();
    super.dispose();
  }

  Future<void> _loadStatus() async {
    try {
      final configured = await context
          .read<ProductivityRepository>()
          .whatsAppConfigured();
      if (mounted) {
        setState(() => _configured = configured);
      }
    } catch (_) {
      // No answer is not "not configured": hide the status line and
      // say the read failed instead of inventing a configuration.
      if (mounted) {
        setState(() {
          _configured = null;
          _note = context.read<LocaleCubit>().state('failed');
        });
      }
    }
  }

  Future<void> _send() async {
    final t = context.read<LocaleCubit>().state;
    final link = whatsAppLink(_phone.text, _message.text);
    if (link == null) {
      setState(() => _note = t('whatsappInvalidPhone'));
      return;
    }
    final parameters = whatsAppParameters(_templateParameters.text);
    if (!whatsAppParametersValid(parameters)) {
      setState(() => _note = t('whatsappTemplateParametersTooMany'));
      return;
    }
    setState(() {
      _sending = true;
      _note = null;
    });
    try {
      final sent = await context.read<ProductivityRepository>().sendWhatsApp(
        phone: _phone.text.trim(),
        message: _message.text.trim(),
        parameters: parameters,
      );
      if (sent) {
        if (mounted) {
          setState(() => _note = t('whatsappReady'));
          // The new send joins the deliveries list as `sent`.
          await context.read<WhatsAppDeliveriesCubit>().load();
        }
        return;
      }
      final opened = await _links.invokeMethod<bool>('openUrl', {
        'url': link.toString(),
      });
      if (mounted) {
        setState(
          () => _note = opened == true
              ? t('whatsappOpened')
              : t('whatsappMissing'),
        );
      }
    } catch (_) {
      if (mounted) setState(() => _note = t('whatsappMissing'));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: const InsightTopBar(),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
        children: [
          Text(t('whatsappTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s2),
          Text(
            t('whatsappHint'),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
          if (_configured != null) ...[
            const SizedBox(height: Tk.s2),
            Text(
              _configured! ? t('whatsappReady') : t('whatsappMissing'),
              style: flowText(Tk.tXs, color: Palette.muted),
            ),
          ],
          const SizedBox(height: Tk.s4),
          FlowCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                FlowField(
                  label: t('whatsappPhone'),
                  controller: _phone,
                  keyboard: TextInputType.phone,
                ),
                const SizedBox(height: Tk.s3),
                FlowField(
                  label: t('whatsappMessage'),
                  controller: _message,
                  maxLines: 4,
                ),
                const SizedBox(height: Tk.s3),
                FlowField(
                  label: t('whatsappTemplateParameters'),
                  controller: _templateParameters,
                  maxLines: 3,
                ),
                const SizedBox(height: Tk.s2),
                Text(
                  t('whatsappTemplateParametersHint'),
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
                const SizedBox(height: Tk.s4),
                FilledButton(
                  onPressed: _sending ? null : _send,
                  child: Text(t('whatsappSend')),
                ),
                if (_note != null) ...[
                  const SizedBox(height: Tk.s3),
                  Text(_note!, style: flowText(Tk.tSm, color: Palette.muted)),
                ],
              ],
            ),
          ),
          const WhatsAppDeliveriesCard(),
        ],
      ),
    );
  }
}
