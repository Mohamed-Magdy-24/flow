import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/outbound_destination_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/outbound_destination_queue.dart';
import 'package:flow_mobile/features/settings/presentation/views/outbound_destination_request_form.dart';

/// Addresses Flow may call, on the integrations screen: pick an approved
/// one, ask for a new one (it waits, and nothing is called), and — for an
/// integration administrator — decide the queue. The registry list is an
/// administrator read, so a refused list simply means no queue here; the
/// request form stays open to any signed-in account.
class OutboundDestinationsSection extends StatefulWidget {
  const OutboundDestinationsSection({super.key});

  @override
  State<OutboundDestinationsSection> createState() =>
      _OutboundDestinationsSectionState();
}

class _OutboundDestinationsSectionState
    extends State<OutboundDestinationsSection> {
  final _url = TextEditingController();
  final _note = TextEditingController();
  DestinationPurpose _purpose = DestinationPurpose.manual;
  List<OutboundDestinationDto>? _destinations;
  OutboundDestinationDto? _answer;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _url.dispose();
    _note.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final destinations = await context
          .read<AdminRepository>()
          .outboundDestinations();
      if (mounted) setState(() => _destinations = destinations);
    } catch (_) {
      // Not an integration administrator (or no answer): no queue, no picker.
      if (mounted) setState(() => _destinations = null);
    }
  }

  Future<void> _request() async {
    final repo = context.read<AdminRepository>();
    final notice = context.read<NoticeCubit>();
    setState(() => _busy = true);
    try {
      final answer = await repo.requestOutboundDestination(
        url: _url.text.trim(),
        purpose: _purpose,
        note: _note.text.trim().isEmpty ? null : _note.text.trim(),
      );
      if (mounted) setState(() => _answer = answer);
      notice.show('destinations.requested.${answer.status.wire}');
      await _load();
    } catch (e) {
      notice.fail(e);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final destinations = _destinations;
    final approved = (destinations ?? const <OutboundDestinationDto>[])
        .where((d) => d.status == DestinationStatus.approved)
        .toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('destinations.title'),
          style: flowText(Tk.tLg, w: FontWeight.w600),
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t('destinations.hint'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s3),
        DestinationRequestForm(
          t: t,
          url: _url,
          note: _note,
          purpose: _purpose,
          approved: approved,
          showPicker: destinations != null,
          busy: _busy,
          answer: _answer,
          onPick: (label) => setState(() => _url.text = label),
          onPurpose: (purpose) => setState(() => _purpose = purpose),
          onRequest: _request,
        ),
        if (destinations != null) ...[
          const SizedBox(height: Tk.s5),
          DestinationQueue(t: t, destinations: destinations, onDecided: _load),
        ],
      ],
    );
  }
}
