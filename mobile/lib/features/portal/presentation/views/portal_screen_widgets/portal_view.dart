import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/portal/domain/entities/portal_rows.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/portal/presentation/cubit/portal_cubit.dart';
import 'package:flow_mobile/features/portal/presentation/dtos/portal_view_dto.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen_widgets/portal_connect_card.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen_widgets/portal_connections_panel.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen_widgets/portal_paper_actions.dart';

/// The portal page. It owns the form controllers and which connection's
/// papers are showing; everything printed comes from the DTOs.
class PortalView extends StatefulWidget {
  const PortalView({super.key});

  @override
  State<PortalView> createState() => _PortalViewState();
}

class _PortalViewState extends State<PortalView> {
  final _username = TextEditingController();
  final _password = TextEditingController();
  final _q = TextEditingController();
  final _type = TextEditingController();
  PortalEnvironment _environment = PortalEnvironment.production;
  String? _connectionId;
  String? _firstConnectionId;
  String? _from;
  String? _to;
  List<PortalPaperDto> _papers = const [];
  bool _papersLoaded = false;

  PortalPaperActions get _actions => PortalPaperActions(
    connectionId: () => _connectionId,
    reload: _loadPapers,
  );

  @override
  void dispose() {
    _username.dispose();
    _password.dispose();
    _q.dispose();
    _type.dispose();
    super.dispose();
  }

  Future<void> _loadPapers() async {
    final id = _connectionId;
    if (id == null) return;
    final result = await context.read<PortalCubit>().papers(
      id,
      query: _q.text.trim().isEmpty ? null : _q.text.trim(),
      type: _type.text.trim().isEmpty ? null : _type.text.trim(),
      from: _from,
      to: _to,
    );
    if (!mounted || result == null) return;
    setState(() {
      _papers = PortalPaperDto.listFrom(
        result,
        strings: context.read<LocaleCubit>().state,
      );
      _papersLoaded = true;
    });
  }

  Future<void> _pickDate(bool isFrom) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked == null || !mounted) return;
    setState(
      () =>
          isFrom ? _from = portalDateIso(picked) : _to = portalDateIso(picked),
    );
    await _loadPapers();
  }

  Future<void> _connect() async {
    final ok = await context.read<PortalCubit>().connect(
      username: _username.text.trim(),
      password: _password.text,
      environment: _environment.value,
    );
    if (!ok || !mounted) return;
    _password.clear();
    if (_connectionId != _firstConnectionId) {
      setState(() {
        _connectionId = _firstConnectionId;
        _papersLoaded = false;
      });
      await _loadPapers();
    }
  }

  Future<void> _disconnect() async {
    final id = _connectionId;
    if (id == null) return;
    await context.read<PortalCubit>().disconnect(id);
    if (!mounted) return;
    setState(() {
      _connectionId = _firstConnectionId;
      _papers = const [];
      _papersLoaded = false;
    });
    if (_connectionId != null) await _loadPapers();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => FlowPop.safePop<Object?>(context),
        ),
      ),
      body: BlocListener<PortalCubit, ResourceState<List<PortalConnectionRow>>>(
        listener: (context, state) {
          final dto = PortalViewDto.fromState(
            state,
            strings: t,
            now: DateTime.now(),
          );
          _firstConnectionId = dto.firstConnectionId;
          if (_connectionId == null && dto.firstConnectionId != null) {
            setState(() => _connectionId = dto.firstConnectionId);
            _loadPapers();
          }
        },
        child:
            BlocSelector<
              PortalCubit,
              ResourceState<List<PortalConnectionRow>>,
              PortalViewDto
            >(
              selector: (state) => PortalViewDto.fromState(
                state,
                strings: t,
                now: DateTime.now(),
              ),
              builder: (context, dto) => ListView(
                padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
                children: [
                  const PortalScreenHead(),
                  PortalConnectCard(
                    username: _username,
                    password: _password,
                    environment: _environment,
                    onEnvironmentChanged: (value) =>
                        setState(() => _environment = value),
                    onConnect: _connect,
                  ),
                  const SizedBox(height: Tk.s4),
                  PortalConnectionsPanel(
                    dto: dto,
                    connectionId: _connectionId,
                    query: _q,
                    type: _type,
                    from: _from,
                    to: _to,
                    papers: _papers,
                    papersLoaded: _papersLoaded,
                    onConnectionChanged: (value) {
                      setState(() => _connectionId = value);
                      _loadPapers();
                    },
                    onSearch: _loadPapers,
                    onPickFrom: () => _pickDate(true),
                    onPickTo: () => _pickDate(false),
                    onDisconnect: _disconnect,
                    onOpenPaper: (paper) => _actions.openPdf(context, paper),
                    onAct: (paper, action) =>
                        _actions.act(context, paper, action),
                  ),
                ],
              ),
            ),
      ),
    );
  }
}
