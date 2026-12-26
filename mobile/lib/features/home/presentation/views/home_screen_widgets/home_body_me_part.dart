part of '../home_screen.dart';

extension _HomeBodyParts1 on _HomeBody {
  PayloadDto? get me => screen.me;
  bool get approver => screen.approver;
  List<PayloadDto> get sites => screen.sites;
  void Function(String) get onOpenDoc => screen.onOpenDoc;
  void Function(String) get onGo => screen.onGo;
}
