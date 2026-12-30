import 'package:flutter/material.dart';
import '../../../data/repositories/gym_repository.dart';
import '../../../domain/models.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';

class TrainerView extends StatefulWidget {
  const TrainerView({super.key, required this.repository});
  final GymRepository repository;

  @override
  State<TrainerView> createState() => _TrainerViewState();
}

class _TrainerViewState extends State<TrainerView> {
  TrainerSnapshot? _snapshot;
  bool _loading = true;
  String? _toast;
  bool _toastError = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _snapshot = await widget.repository.getTrainerSnapshot();
    } catch (e) {
      _toast = e.toString();
      _toastError = true;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openMemberSheet(TrainerMember m) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(16)),
      ),
      builder: (ctx) => _TrainerMemberSheet(
        member: m,
        repository: widget.repository,
        onChanged: (msg, isErr) async {
          Navigator.pop(ctx);
          setState(() {
            _toast = msg;
            _toastError = isErr;
          });
          await _load();
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final snap = _snapshot;
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Members and PT', style: Theme.of(context).textTheme.headlineMedium),
          if (snap != null) ...[
            const SizedBox(height: 4),
            Text(
              '${formatDateShort(snap.today, includeYear: true)} · Badges and sessions only',
              style: monoStyle(size: 12),
            ),
          ],
          if (_toast != null) ...[
            const SizedBox(height: 12),
            FeedbackBanner(message: _toast!, isError: _toastError),
          ],
          const SizedBox(height: 16),
          if (_loading && snap == null)
            const Padding(
              padding: EdgeInsets.all(32),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (snap != null)
            Card(
              child: Column(
                children: [
                  for (var i = 0; i < snap.members.length; i++) ...[
                    if (i > 0) const Divider(height: 1, color: AppColors.border),
                    InkWell(
                      onTap: () => _openMemberSheet(snap.members[i]),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    snap.members[i].fullName,
                                    style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    snap.members[i].activePt != null
                                        ? 'PT ${snap.members[i].activePt!.remainingSessions}/${snap.members[i].activePt!.totalSessions}'
                                            '${snap.members[i].visitedToday ? ' · In today' : ''}'
                                        : 'Gym access${snap.members[i].visitedToday ? ' · In today' : ''}',
                                    style: monoStyle(size: 12),
                                  ),
                                ],
                              ),
                            ),
                            StatusDotLabel(state: snap.members[i].passState, label: snap.members[i].passLabel),
                          ],
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _TrainerMemberSheet extends StatefulWidget {
  const _TrainerMemberSheet({
    required this.member,
    required this.repository,
    required this.onChanged,
  });

  final TrainerMember member;
  final GymRepository repository;
  final Future<void> Function(String msg, bool isErr) onChanged;

  @override
  State<_TrainerMemberSheet> createState() => _TrainerMemberSheetState();
}

class _TrainerMemberSheetState extends State<_TrainerMemberSheet> {
  bool _busy = false;
  bool _editingDiet = false;
  late final TextEditingController _titleCtrl;
  late final TextEditingController _contentCtrl;

  @override
  void initState() {
    super.initState();
    _titleCtrl = TextEditingController(text: widget.member.latestDiet?.title ?? 'Week 1 plan');
    _contentCtrl = TextEditingController(text: widget.member.latestDiet?.content ?? '');
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _contentCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final m = widget.member;
    final pt = m.activePt;
    final statusMsg = switch (m.passState) {
      PassState.active => 'Active membership, ready to train',
      PassState.grace => 'In short grace window, reception handles renewal',
      PassState.paused => 'Membership on hold, direct member to reception',
      _ => 'Pass expired past grace, direct member to reception',
    };

    return SafeArea(
      top: false,
      child: Padding(
        padding: EdgeInsets.fromLTRB(20, 12, 20, MediaQuery.of(context).viewInsets.bottom + 20),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SheetHandle(),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(child:Text(m.fullName, style: Theme.of(context).textTheme.titleLarge)),
                StatusDotLabel(state: m.passState, label: m.passLabel),
              ],
            ),
            const SizedBox(height: 12),
            FeedbackBanner(
              message: statusMsg,
              isWarning: m.passState == PassState.grace,
              isError: m.passState == PassState.expired || m.passState == PassState.noTerm,
            ),
            const SizedBox(height: 16),
            if (pt != null) ...[
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(child: Text('Personal training', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500))),
                  Text(
                    '${pt.remainingSessions} / ${pt.totalSessions}',
                    style: monoStyle(
                      size: 12,
                      color: pt.remainingSessions == 0 ? AppColors.expiredText : AppColors.inkSecondary,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              ClipRRect(
                borderRadius: BorderRadius.circular(99),
                child: LinearProgressIndicator(
                  value: pt.totalSessions > 0 ? pt.remainingSessions / pt.totalSessions : 0,
                  minHeight: 6,
                  backgroundColor: AppColors.raised,
                  color: pt.remainingSessions == 0 ? AppColors.expired : AppColors.accent,
                ),
              ),
              const SizedBox(height: 12),
              FilledButton.icon(
                style: pt.remainingSessions == 0
                    ? FilledButton.styleFrom(
                        backgroundColor: AppColors.expiredBg,
                        foregroundColor: AppColors.expiredText,
                      )
                    : null,
                onPressed: _busy || ![PassState.active,PassState.grace].contains(m.passState) || pt.remainingSessions <= 0
                    ? null
                    : () async {
                        setState(() => _busy = true);
                        try {
                          final res = await widget.repository.logPtSession(pt.id);
                          final left = res['remainingSessions'] as int;
                          await widget.onChanged(
                            left == 0
                                ? '${m.fullName}: PT pack ended, refer to reception'
                                : '${m.fullName}: $left PT sessions left',
                            left == 0,
                          );
                        } catch (e) {
                          await widget.onChanged(e.toString(), true);
                        }
                      },
                icon: Icon(pt.remainingSessions == 0 ? Icons.lock_outline : Icons.fitness_center, size: 16),
                label: Text(pt.remainingSessions == 0 ? 'Pack ended' : 'Log 1 session'),
              ),
              const SizedBox(height: 16),
            ],
            const Divider(height: 1, color: AppColors.border),
            const SizedBox(height: 12),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('Diet plan', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500)),
                TextButton(
                  onPressed: () => setState(() => _editingDiet = !_editingDiet),
                  child: Text(_editingDiet ? 'Cancel' : (m.latestDiet != null ? 'New plan' : 'Add plan')),
                ),
              ],
            ),
            if (_editingDiet) ...[
              TextField(controller: _titleCtrl, decoration: const InputDecoration(hintText: 'Plan title')),
              const SizedBox(height: 8),
              TextField(
                controller: _contentCtrl,
                maxLines: 4,
                decoration: const InputDecoration(hintText: 'Meals and notes'),
              ),
              const SizedBox(height: 10),
              FilledButton(
                onPressed: _busy
                    ? null
                    : () async {
                        setState(() => _busy = true);
                        try {
                          await widget.repository.publishDietPlan(
                            memberId: m.id,
                            title: _titleCtrl.text.trim(),
                            content: _contentCtrl.text.trim(),
                          );
                          await widget.onChanged('Diet plan published to ${m.fullName}', false);
                        } catch (e) {
                          await widget.onChanged(e.toString(), true);
                        }
                      },
                child: const Text('Publish plan'),
              ),
            ] else if (m.latestDiet != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.bg,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(color: AppColors.border),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(m.latestDiet!.title, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
                    const SizedBox(height: 6),
                    Text(m.latestDiet!.content, style: const TextStyle(fontSize: 13, color: AppColors.inkSecondary)),
                  ],
                ),
              ),
            ] else ...[
              const Text('No plan published', style: TextStyle(fontSize: 13, color: AppColors.inkMuted)),
            ],
          ],
        ),
      ),
      ),
    );
  }
}
