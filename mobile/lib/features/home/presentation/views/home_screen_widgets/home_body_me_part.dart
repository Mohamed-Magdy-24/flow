part of '../home_screen.dart';

extension _HomeBodyParts1 on _HomeBody {
  Map<String, dynamic>? get me => screen.me;
  bool get approver => screen.approver;
  List<Map<String, dynamic>> get sites => screen.sites;
  void Function(String) get onOpenDoc => screen.onOpenDoc;
  void Function(String) get onGo => screen.onGo;
}
