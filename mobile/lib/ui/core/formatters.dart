import 'package:intl/intl.dart';

final _inrFmt = NumberFormat.decimalPattern('en_IN');

String formatINR(int paise) {
  final rupees = paise.abs() / 100;
  final s = '₹${_inrFmt.format(rupees)}';
  return paise < 0 ? '-$s' : s;
}

const _months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

String formatDateShort(String? isoDate, {bool includeYear = false}) {
  if (isoDate == null || isoDate.length < 10) return '—';
  final parts = isoDate.split('-');
  if (parts.length != 3) return isoDate;
  final y = int.tryParse(parts[0]) ?? 2026;
  final m = (int.tryParse(parts[1]) ?? 1).clamp(1, 12);
  final d = int.tryParse(parts[2]) ?? 1;
  return includeYear ? '$d ${_months[m - 1]} $y' : '$d ${_months[m - 1]}';
}

String methodLabel(String method) => switch (method) {
      'DEMO' => 'Demo checkout',
      'DIRECT_UPI' => 'Direct UPI',
      'CASH' => 'Cash',
      'AUTOPAY_SIM' => 'AutoPay (sim)',
      'REVERSAL' => 'Refund',
      _ => method,
    };

String buildWaMeUrl(String phone, String text) {
  final digits = phone.replaceAll(RegExp(r'\D'), '');
  final full = digits.length == 10 ? '91$digits' : digits;
  return 'https://wa.me/$full?text=${Uri.encodeComponent(text)}';
}
