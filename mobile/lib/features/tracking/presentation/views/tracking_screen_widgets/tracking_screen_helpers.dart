part of '../tracking_screen.dart';

String waitedText(Strings t, int hours) {
  if (hours >= 24) {
    final d = hours ~/ 24, h = hours % 24;
    return h == 0
        ? t('tracking.daysOnly').replaceAll('{days}', '$d')
        : t('tracking.daysHours')
              .replaceAll('{days}', '$d')
              .replaceAll('{hours}', '$h');
  }
  return t('tracking.hoursOnly').replaceAll('{hours}', '$hours');
}
