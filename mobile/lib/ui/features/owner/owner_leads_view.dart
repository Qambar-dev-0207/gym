import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../data/repositories/gym_repository.dart';
import '../../../domain/models.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/confirm_payment.dart';
import '../../../data/repositories/demo_repository.dart';
import '../../core/widgets.dart';

class OwnerLeadsView extends StatefulWidget {
  const OwnerLeadsView({super.key, required this.repository, required this.gymName});
  final GymRepository repository;
  final String gymName;

  @override
  State<OwnerLeadsView> createState() => _OwnerLeadsViewState();
}

class _OwnerLeadsViewState extends State<OwnerLeadsView> {
  List<LeadItem> _leads = const [];
  List<GymPlan> _plans = const [];
  String _today = '';
  String _stage = 'ALL';
  bool _loading = true;
  String? _toast;
  bool _toastErr = false;

  static const _stageLabels = {
    'ALL': 'All',
    'NEW': 'New',
    'TRIAL_BOOKED': 'Trial booked',
    'TRIAL_DONE': 'Trial done',
    'FOLLOW_UP': 'Follow-up',
    'CONVERTED': 'Converted',
    'LOST': 'Lost',
  };

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final res = await widget.repository.getLeads();
      _leads = res.leads;
      _plans = res.plans;
      _today = res.today;
    } catch (e) {
      _toast = e.toString();
      _toastErr = true;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _openLeadSheet(LeadItem lead) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
        child: SingleChildScrollView(child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SheetHandle(),
            Text(lead.fullName, style: Theme.of(ctx).textTheme.titleLarge),
            const SizedBox(height: 2),
            Text('+91 ${lead.phone} · ${lead.source.toLowerCase()} · ${lead.interest}', style: monoStyle(size: 12)),
            if (lead.notes != null && lead.notes!.isNotEmpty) ...[
              const SizedBox(height: 12),
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(color: AppColors.bg, borderRadius: BorderRadius.circular(8)),
                child: Text(lead.notes!, style: const TextStyle(fontSize: 13, color: AppColors.inkSecondary)),
              ),
            ],
            if (lead.status != 'CONVERTED') ...[
              const SizedBox(height: 16),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: ['NEW', 'TRIAL_BOOKED', 'TRIAL_DONE', 'FOLLOW_UP', 'LOST'].map((st) {
                  final active = lead.status == st;
                  return ChoiceChip(
                    label: Text(_stageLabels[st] ?? st),
                    selected: active,
                    onSelected: (_) async {
                      await widget.repository.updateLeadStatus(lead.id, st);
                      if (ctx.mounted) Navigator.pop(ctx);
                      setState(() {
                        _toast = '${lead.fullName} moved to ${_stageLabels[st]}';
                        _toastErr = false;
                      });
                      await _load();
                    },
                  );
                }).toList(),
              ),
              const SizedBox(height: 14),
              OutlinedButton.icon(
                onPressed: () async {
                  final text = 'Hi ${lead.fullName.split(' ').first}, thanks for checking out ${widget.gymName}. Let us know when you want to drop in for a trial.';
                  if(widget.repository is DemoRepository){
                    await showDialog<void>(context:ctx,builder:(c)=>AlertDialog(title:const Text('WhatsApp preview'),content:Text(text),actions:[TextButton(onPressed:()=>Navigator.pop(c),child:const Text('Close'))]));
                    return;
                  }
                  final uri = Uri.parse(buildWaMeUrl(lead.phone, text));
                  await launchUrl(uri, mode: LaunchMode.externalApplication);
                },
                icon: const Icon(Icons.chat_bubble_outline, size: 16),
                label: const Text('Follow up on WhatsApp'),
              ),
              if (_plans.isNotEmpty) ...[
                const SizedBox(height: 8),
                FilledButton(
                  onPressed: () async {
                    final choice=await reviewPayment(ctx,title:'Convert to member',member:lead.fullName,demo:widget.repository is DemoRepository,plans:_plans);
                    if(choice==null||!ctx.mounted)return;
                    final p=choice.plan!;
                    try {
                      await widget.repository.convertLead(
                        leadId: lead.id,
                        planId: p.id,
                        paidNowRupees: p.pricePaise / 100,
                        method: choice.method,
                      );
                      if (ctx.mounted) Navigator.pop(ctx);
                      setState(() {
                        _toast = '${lead.fullName} converted to member';
                        _toastErr = false;
                      });
                      await _load();
                    } catch (e) {
                      if (ctx.mounted) Navigator.pop(ctx);
                      setState(() {
                        _toast = e.toString();
                        _toastErr = true;
                      });
                    }
                  },
                  child: const Text('Convert to member'),
                ),
              ],
            ],
          ],
        )),
      ),
    );
  }

  void _openAddLead() {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final notesCtrl = TextEditingController();
    String source = 'WALK_IN';
    String interest = 'GYM';

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => SafeArea(
          top: false,
          child: Padding(
            padding: EdgeInsets.fromLTRB(20, 12, 20, MediaQuery.of(ctx).viewInsets.bottom + 20),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const SheetHandle(),
                Text('Add lead', style: Theme.of(ctx).textTheme.titleLarge),
                const SizedBox(height: 14),
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full name')),
                const SizedBox(height: 10),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: '10-digit mobile'),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: source, isExpanded:true,
                        decoration: const InputDecoration(labelText: 'Source'),
                        items: const [
                          DropdownMenuItem(value: 'WALK_IN', child: Text('Walk-in')),
                          DropdownMenuItem(value: 'INSTAGRAM', child: Text('Instagram')),
                          DropdownMenuItem(value: 'REFERRAL', child: Text('Referral')),
                          DropdownMenuItem(value: 'GOOGLE', child: Text('Google')),
                          DropdownMenuItem(value: 'WHATSAPP', child: Text('WhatsApp')),
                        ],
                        onChanged: (v) => setSheet(() => source = v ?? 'WALK_IN'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: interest, isExpanded:true,
                        decoration: const InputDecoration(labelText: 'Interest'),
                        items: const [
                          DropdownMenuItem(value: 'GYM', child: Text('Gym')),
                          DropdownMenuItem(value: 'PT', child: Text('PT')),
                          DropdownMenuItem(value: 'COUPLE', child: Text('Couple')),
                        ],
                        onChanged: (v) => setSheet(() => interest = v ?? 'GYM'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(controller: notesCtrl, maxLines: 2, decoration: const InputDecoration(labelText: 'Notes')),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: () async {
                    try {
                      await widget.repository.addLead(
                        fullName: nameCtrl.text.trim(),
                        phone: phoneCtrl.text.trim(),
                        source: source,
                        interest: interest,
                        notes: notesCtrl.text.trim(),
                      );
                      if (ctx.mounted) Navigator.pop(ctx);
                      setState(() {
                        _toast = 'Added ${nameCtrl.text.trim()}';
                        _toastErr = false;
                      });
                      await _load();
                    } catch (e) {
                      if (ctx.mounted) Navigator.pop(ctx);
                      setState(() {
                        _toast = e.toString();
                        _toastErr = true;
                      });
                    }
                  },
                  child: const Text('Save lead'),
                ),
              ],
            ),
          ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final visible = _leads.where((l) => _stage == 'ALL' || l.status == _stage).toList();
    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Leads', style: Theme.of(context).textTheme.headlineMedium),
                    Text('${_leads.length} total', style: monoStyle(size: 12)),
                  ],
                ),
              ),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  minimumSize: const Size(92, 40),
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                ),
                onPressed: _openAddLead,
                icon: const Icon(Icons.add, size: 16),
                label: const Text('Add'),
              ),
            ],
          ),
          if (_toast != null) ...[
            const SizedBox(height: 12),
            FeedbackBanner(message: _toast!, isError: _toastErr),
          ],
          const SizedBox(height: 14),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: _stageLabels.entries.map((e) {
              final cnt = e.key == 'ALL' ? _leads.length : _leads.where((l) => l.status == e.key).length;
              final active = _stage == e.key;
              return InkWell(
                onTap: () => setState(() => _stage = e.key),
                borderRadius: BorderRadius.circular(6),
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: active ? AppColors.ink : AppColors.raised,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    '${e.value} $cnt',
                    style: TextStyle(fontSize: 12, color: active ? Colors.white : AppColors.inkSecondary),
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 14),
          if (_loading && _leads.isEmpty)
            const Padding(padding: EdgeInsets.all(32), child: Center(child: CircularProgressIndicator()))
          else
            Card(
              child: Column(
                children: [
                  for (var i = 0; i < visible.length; i++) ...[
                    if (i > 0) const Divider(height: 1, color: AppColors.border),
                    InkWell(
                      onTap: () => _openLeadSheet(visible[i]),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(visible[i].fullName, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500)),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${visible[i].source.toLowerCase()} · ${visible[i].interest}'
                                    '${visible[i].nextFollowUpDate != null && visible[i].nextFollowUpDate!.compareTo(_today) <= 0 && visible[i].status != 'CONVERTED' && visible[i].status != 'LOST' ? ' · Due' : ''}',
                                    style: monoStyle(size: 12),
                                  ),
                                ],
                              ),
                            ),
                            Text(
                              _stageLabels[visible[i].status] ?? visible[i].status,
                              style: TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w500,
                                color: visible[i].status == 'CONVERTED'
                                    ? AppColors.activeText
                                    : visible[i].status == 'LOST'
                                        ? AppColors.inkMuted
                                        : AppColors.graceText,
                              ),
                            ),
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
