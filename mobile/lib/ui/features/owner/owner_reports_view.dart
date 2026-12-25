import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../data/repositories/gym_repository.dart';
import '../../../domain/models.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';

class OwnerReportsView extends StatefulWidget {
  const OwnerReportsView({super.key, required this.repository});
  final GymRepository repository;

  @override
  State<OwnerReportsView> createState() => _OwnerReportsViewState();
}

class _OwnerReportsViewState extends State<OwnerReportsView> {
  ReportData? _report;
  int _range = 30;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load([int? newRange]) async {
    final r = newRange ?? _range;
    setState(() {
      _range = r;
      _loading = true;
      _error = null;
    });
    try {
      _report = await widget.repository.getReport(rangeDays: r);
    } catch (e) {
      _error = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final r = _report;
    return RefreshIndicator(
      onRefresh: () => _load(),
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Reports', style: Theme.of(context).textTheme.headlineMedium),
                    Text('Last $_range days', style: monoStyle(size: 12)),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(color: AppColors.raised, borderRadius: BorderRadius.circular(8)),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [7, 30, 90].map((d) {
                    final active = _range == d;
                    return InkWell(
                      onTap: () => _load(d),
                      borderRadius: BorderRadius.circular(6),
                      child: Container(
                        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                        decoration: BoxDecoration(
                          color: active ? AppColors.surface : Colors.transparent,
                          borderRadius: BorderRadius.circular(6),
                        ),
                        child: Text(
                          '${d}d',
                          style: monoStyle(size: 12, color: active ? AppColors.ink : AppColors.inkMuted, weight: active ? FontWeight.w600 : FontWeight.w400),
                        ),
                      ),
                    );
                  }).toList(),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (_error != null) FeedbackBanner(message: _error!, isError: true),
          if (_loading && r == null)
            const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
          else if (r != null) ...[
            Column(
              children: [
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(
                        child: StatTile(
                          label: 'Renewal rate',
                          value: r.dueCount > 0 ? '${r.renewalRatePct}%' : '—',
                          meta: '${r.renewedCount} of ${r.dueCount} due',
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: StatTile(
                          label: 'Collections',
                          value: formatINR(r.rangeTotalPaise),
                          meta: '${r.receiptCount} receipts',
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
                IntrinsicHeight(
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(
                        child: StatTile(
                          label: 'Silent churn',
                          value: '${r.silentChurnCount}',
                          meta: '7d+ absent',
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: StatTile(
                          label: 'Trial conversion',
                          value: r.leadTotal > 0 ? '${r.leadConversionPct}%' : '—',
                          meta: '${r.leadConverted} of ${r.leadTotal} leads',
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('Weekly collections', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                    const SizedBox(height: 4),
                    Text('Week ending · latest period highlighted', style: monoStyle(size: 11)),
                    const SizedBox(height: 16),
                    SizedBox(
                      height: 160,
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: () {
                          final maxVal = r.weeklySeries.fold<int>(
                            150000,
                            (acc, p) => math.max(acc, p.totalPaise),
                          );
                          return r.weeklySeries.map((pt) {
                            final frac = pt.totalPaise / maxVal;
                            return Expanded(
                              child: Padding(
                                padding: const EdgeInsets.symmetric(horizontal: 4),
                                child: Column(
                                  mainAxisAlignment: MainAxisAlignment.end,
                                  children: [
                                    Expanded(
                                      child: Align(
                                        alignment: Alignment.bottomCenter,
                                        child: FractionallySizedBox(
                                          heightFactor: pt.totalPaise > 0 ? math.max(0.05, frac) : 0,
                                          child: Container(
                                            decoration: BoxDecoration(
                                              color: pt.isCurrent ? AppColors.accent : const Color(0xFFE4E4E7),
                                              borderRadius: const BorderRadius.vertical(top: Radius.circular(4)),
                                            ),
                                          ),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 6),
                                    Text(
                                      pt.label.split(' ').first,
                                      style: monoStyle(
                                        size: 10,
                                        color: pt.isCurrent ? AppColors.ink : AppColors.inkMuted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          }).toList();
                        }(),
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 16),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Text('Monday recovery summary', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                    const SizedBox(height: 4),
                    Text(
                      'Recovered ${formatINR(r.recoveredPaise)} · At risk ${formatINR(r.atRiskPaise)}',
                      style: monoStyle(size: 12),
                    ),
                    const SizedBox(height: 12),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppColors.bg,
                        borderRadius: BorderRadius.circular(8),
                        border: Border.all(color: AppColors.border),
                      ),
                      child: Text(r.mondaySummaryText, style: monoStyle(size: 11, color: AppColors.inkSecondary)),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton.icon(
                            onPressed: () {
                              Clipboard.setData(ClipboardData(text: r.mondaySummaryText));
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(content: Text('Summary copied')),
                              );
                            },
                            icon: const Icon(Icons.copy, size: 16),
                            label: const Text('Copy'),
                          ),
                        ),
                        if (r.ownerPhone.isNotEmpty) ...[
                          const SizedBox(width: 8),
                          Expanded(
                            child: FilledButton.icon(
                              onPressed: () async {
                                final uri = Uri.parse(buildWaMeUrl(r.ownerPhone, r.mondaySummaryText));
                                await launchUrl(uri, mode: LaunchMode.externalApplication);
                              },
                              icon: const Icon(Icons.chat_bubble_outline, size: 16),
                              label: const Text('WhatsApp'),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ],
                ),
              ),
            ),
            if (r.leadSources.isNotEmpty) ...[
              const SizedBox(height: 16),
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Leads by source', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                      const SizedBox(height: 12),
                      for (final s in r.leadSources) ...[
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Expanded(child: Text(s.label, style: const TextStyle(fontSize: 13))),
                            Text('${s.total} · ${s.converted} joined', style: monoStyle(size: 12)),
                          ],
                        ),
                        const SizedBox(height: 6),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(99),
                          child: LinearProgressIndicator(
                            value: s.total / r.leadSources.fold<int>(1, (largest, source) => math.max(largest, source.total)),
                            minHeight: 6,
                            backgroundColor: AppColors.raised,
                            color: AppColors.accent,
                          ),
                        ),
                        const SizedBox(height: 12),
                      ],
                    ],
                  ),
                ),
              ),
            ],
          ],
        ],
      ),
    );
  }
}
