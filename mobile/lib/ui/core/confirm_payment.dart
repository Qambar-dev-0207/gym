import 'package:flutter/material.dart';
import '../../domain/models.dart';
import 'formatters.dart';

typedef PaymentChoice = ({
  GymPlan? plan,
  int paise,
  int sessions,
  String method,
  String? trainerId,
});

/// Opening a member or a lead never records a receipt. Require an explicit
/// review of the selected plan, amount and method before changing the ledger.
Future<PaymentChoice?> reviewPayment(
  BuildContext context, {
  required String title,
  required String member,
  required bool demo,
  List<GymPlan> plans = const [],
  int? amount,
  bool pt = false,
  List<StaffMember> trainers = const [],
  bool checkout = false,
}) async {
  GymPlan? plan = plans.firstOrNull;
  String method = checkout ? 'DEMO' : 'DIRECT_UPI';
  String? trainerId = trainers.firstOrNull?.id;
  int sessions = 12;
  int paise = amount ?? plan?.pricePaise ?? 0;
  return showDialog<PaymentChoice>(
    context: context,
    builder: (ctx) => StatefulBuilder(
      builder: (ctx, update) => AlertDialog(
        insetPadding: const EdgeInsets.symmetric(horizontal: 18, vertical: 20),
        title: Text(title),
        content: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(member, style: Theme.of(ctx).textTheme.titleMedium),
              const SizedBox(height: 16),
              if (plans.isNotEmpty) ...[
                DropdownButtonFormField<GymPlan>(
                  isExpanded: true,
                  initialValue: plan,
                  decoration: const InputDecoration(labelText: 'Plan'),
                  items: [
                    for (final p in plans)
                      DropdownMenuItem(
                        value: p,
                        child: Text(p.name, overflow: TextOverflow.ellipsis),
                      ),
                  ],
                  onChanged: (p) => update(() {
                    plan = p;
                    paise = p?.pricePaise ?? 0;
                  }),
                ),
                const SizedBox(height: 16),
              ],
              if (pt) ...[
                if (trainers.isNotEmpty)
                  DropdownButtonFormField<String>(
                    isExpanded: true,
                    initialValue: trainerId,
                    decoration: const InputDecoration(labelText: 'Trainer'),
                    items: [
                      for (final t in trainers)
                        DropdownMenuItem(
                          value: t.id,
                          child: Text(t.name, overflow: TextOverflow.ellipsis),
                        ),
                    ],
                    onChanged: (v) => update(() => trainerId = v),
                  ),
                const SizedBox(height: 12),
                TextFormField(
                  initialValue: '12',
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Sessions (1–100)',
                  ),
                  onChanged: (v) =>
                      update(() => sessions = int.tryParse(v) ?? 0),
                ),
                const SizedBox(height: 12),
                TextFormField(
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Total received (₹)',
                    hintText: 'e.g. 6000',
                  ),
                  onChanged: (v) {
                    final cleaned = v.trim();
                    update(
                      () => paise = RegExp(r'^[0-9]{1,6}$').hasMatch(cleaned)
                          ? int.parse(cleaned) * 100
                          : 0,
                    );
                  },
                ),
                const SizedBox(height: 12),
              ],
              if (!checkout)
                DropdownButtonFormField<String>(
                  isExpanded: true,
                  initialValue: method,
                  decoration: const InputDecoration(
                    labelText: 'Payment method',
                  ),
                  items: const [
                    DropdownMenuItem(
                      value: 'DIRECT_UPI',
                      child: Text('Direct UPI'),
                    ),
                    DropdownMenuItem(value: 'CASH', child: Text('Cash')),
                  ],
                  onChanged: (v) => update(() => method = v!),
                ),
              const SizedBox(height: 16),
              Text(
                formatINR(paise),
                style: Theme.of(ctx).textTheme.headlineMedium,
              ),
              const SizedBox(height: 6),
              Text(
                demo
                    ? 'Demo receipt only. No real money will move.'
                    : 'Confirm only after you verify the payment. This creates a receipt.',
                style: Theme.of(ctx).textTheme.bodySmall,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed:
                paise < 1 || paise > 50000000 || sessions < 1 || sessions > 100
                ? null
                : () => Navigator.pop(ctx, (
                    plan: plan,
                    paise: paise,
                    sessions: sessions,
                    method: method,
                    trainerId: trainerId,
                  )),
            child: Text(demo ? 'Confirm demo' : 'Payment received'),
          ),
        ],
      ),
    ),
  );
}
