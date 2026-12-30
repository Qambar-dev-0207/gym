import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../data/repositories/gym_repository.dart';
import '../../../domain/models.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/confirm_payment.dart';
import '../../../data/repositories/demo_repository.dart';
import '../../core/widgets.dart';

class OwnerDeskView extends StatefulWidget {
  const OwnerDeskView({super.key, required this.repository});
  final GymRepository repository;

  @override
  State<OwnerDeskView> createState() => _OwnerDeskViewState();
}

class _OwnerDeskViewState extends State<OwnerDeskView> {
  GymSnapshot? _snapshot;
  bool _loading = true;
  String _filter = 'ALL';
  String _query = '';
  String? _toast;
  bool _toastErr = false;
  bool _toastWarn = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _snapshot = await widget.repository.getGymSnapshot();
    } catch (e) {
      _toast = e.toString();
      _toastErr = true;
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showToast(String msg, {bool err = false, bool warn = false}) {
    if(!mounted)return;
    setState(() {
      _toast = msg;
      _toastErr = err;
      _toastWarn = warn;
    });
  }

  List<MemberRecord> _filteredMembers(GymSnapshot snap) {
    final q = _query.trim().toLowerCase();
    return snap.members.where((m) {
      final matches = switch (_filter) {
        'ACTIVE' => m.pass.state == PassState.active,
        'EXPIRING' => m.pass.isExpiringSoon,
        'GRACE' => m.pass.state == PassState.grace,
        'DUES' => m.duePaise > 0,
        'VISITS' => m.visitedToday,
        'PAUSED' => m.pass.state==PassState.paused,
        'EXPIRED' => m.pass.state == PassState.expired || m.pass.state == PassState.noTerm,
        _ => true,
      };
      if (!matches) return false;
      if (q.isEmpty) return true;
      return m.fullName.toLowerCase().contains(q) || m.phone.contains(q) || m.phoneLast4.contains(q);
    }).toList();
  }

  void _openMemberSheet(MemberRecord m, GymSnapshot snap) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
      builder: (ctx) => _OwnerMemberSheet(
        member: m,
        plans: snap.plans,
        staff: snap.staff,
        repository: widget.repository,
        onDone: (msg, {bool err = false, bool warn = false}) async {
          if(ctx.mounted) Navigator.pop(ctx);
          if(!mounted)return;
          _showToast(msg, err: err, warn: warn);
          await _load();
        },
      ),
    );
  }

  void _openAddMember(GymSnapshot snap) {
    final nameCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    String? planId = snap.plans.isNotEmpty ? snap.plans.first.id : null;
    final paidCtrl = TextEditingController(
      text: snap.plans.isNotEmpty ? '${(snap.plans.first.pricePaise / 100).round()}' : '1500',
    );
    String method = 'DIRECT_UPI';
    bool saving=false;
    String? formError;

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
                Text('Add member', style: Theme.of(ctx).textTheme.titleLarge),
                const SizedBox(height: 16),
                TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Full name')),
                const SizedBox(height: 12),
                TextField(
                  controller: phoneCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: '10-digit mobile'),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: planId, isExpanded:true,
                  decoration: const InputDecoration(labelText: 'Plan'),
                  items: snap.plans
                      .map((p) => DropdownMenuItem(value: p.id, child: Text('${p.name} — ${formatINR(p.pricePaise)}')))
                      .toList(),
                  onChanged: (v) {
                    setSheet(() {
                      planId = v;
                      final p = snap.plans.where((x) => x.id == v).firstOrNull;
                      if (p != null) paidCtrl.text = '${(p.pricePaise / 100).round()}';
                    });
                  },
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: paidCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(labelText: 'Paid now (₹)'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: DropdownButtonFormField<String>(
                        initialValue: method, isExpanded:true,
                        decoration: const InputDecoration(labelText: 'Method'),
                        items: const [
                          DropdownMenuItem(value: 'DIRECT_UPI', child: Text('Direct UPI')),
                          DropdownMenuItem(value: 'CASH', child: Text('Cash')),
                        ],
                        onChanged: (v) => setSheet(() => method = v ?? 'DIRECT_UPI'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                if (formError != null) ...[
                  FeedbackBanner(message: formError!, isError: true),
                  const SizedBox(height: 12),
                ],
                FilledButton(
                  onPressed: saving?null:() async {
                    final paid=double.tryParse(paidCtrl.text);
                    final price=snap.plans.where((p)=>p.id==planId).firstOrNull?.pricePaise??150000;
                    if(paid==null||!paid.isFinite||paid<0||paid*100>price||!RegExp(r'^[0-9]+(\.[0-9]{1,2})?$').hasMatch(paidCtrl.text)){
                      setSheet(()=>formError='Enter a payment from ₹0 to ${formatINR(price)}.');
                      return;
                    }
                    setSheet(()=>saving=true);
                    try {
                      await widget.repository.addMember(
                        fullName: nameCtrl.text.trim(),
                        phone: phoneCtrl.text.trim(),
                        planId: planId,
                        paidNowRupees: paid,
                        method: method,
                      );
                      if (ctx.mounted) Navigator.pop(ctx);
                      if(!mounted)return;
                      setState((){_filter='ALL';_query='';});
                      _showToast('Added ${nameCtrl.text.trim()}${widget.repository is DemoRepository ? ' • Switch to Member to open this pass.' : ''}');
                      await _load();
                    } catch (e) {
                      if(ctx.mounted)setSheet((){saving=false;formError=e.toString();});
                    }
                  },
                  child: Text(saving?'Saving…':'Save member & receipt'),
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
    final snap = _snapshot;
    if (_loading && snap == null) {
      return const Center(child: CircularProgressIndicator());
    }
    if (snap == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              FeedbackBanner(message: _toast ?? 'Unable to load desk', isError: true),
              const SizedBox(height: 12),
              OutlinedButton(onPressed: _load, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    final rows = _filteredMembers(snap);
    final filterTabs = [
      ('ALL', 'All', snap.total),
      ('ACTIVE', 'Active', snap.active),
      ('EXPIRING', 'Expiring', snap.expiringSoon),
      ('GRACE', 'Grace', snap.grace),
      ('DUES', 'Dues', snap.duesCount),
      ('EXPIRED', 'Expired', snap.expired),
      ('PAUSED','Paused',snap.members.where((m)=>m.pass.state==PassState.paused).length),
      ('VISITS','Visits',snap.visitsToday),
    ];

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Desk', style: Theme.of(context).textTheme.headlineMedium),
                    const SizedBox(height: 2),
                    Text('${snap.locality}, ${formatDateShort(snap.today, includeYear: true)}', style: monoStyle(size: 12)),
                  ],
                ),
              ),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  minimumSize: const Size(92, 40),
                  padding: const EdgeInsets.symmetric(horizontal: 14),
                ),
                onPressed: () => _openAddMember(snap),
                icon: const Icon(Icons.person_add_alt_1, size: 16),
                label: const Text('Add'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Column(
            children: [
              IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: StatTile(
                        label: 'Active',
                        value: '${snap.active}',
                        meta: 'of ${snap.total} total',
                        selected: _filter == 'ACTIVE',
                        onTap: () => setState(() => _filter = _filter == 'ACTIVE' ? 'ALL' : 'ACTIVE'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: StatTile(
                        label: 'Expiring 7d',
                        value: '${snap.expiringSoon}',
                        meta: '${snap.grace} in grace',
                        selected: _filter == 'EXPIRING',
                        onTap: () => setState(() => _filter = _filter == 'EXPIRING' ? 'ALL' : 'EXPIRING'),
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
                        label: 'Pending dues',
                        value: formatINR(snap.duesTotalPaise),
                        meta: '${snap.duesCount} members',
                        selected: _filter == 'DUES',
                        onTap: () => setState(() => _filter = _filter == 'DUES' ? 'ALL' : 'DUES'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: StatTile(
                        label: 'Visits today',
                        value: '${snap.visitsToday}',
                        meta: '${snap.expired} expired',
                        selected: _filter=='VISITS',
                        onTap: ()=>setState(()=>_filter=_filter=='VISITS'?'ALL':'VISITS'),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          if (_toast != null) ...[
            const SizedBox(height: 12),
            FeedbackBanner(message: _toast!, isError: _toastErr, isWarning: _toastWarn),
          ],
          const SizedBox(height: 16),
          Card(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      SingleChildScrollView(
                        scrollDirection: Axis.horizontal,
                        child: Row(
                          children: [
                            for (var i = 0; i < filterTabs.length; i++) ...[
                              if (i > 0) const SizedBox(width: 6),
                              Builder(
                                builder: (_) {
                                  final t = filterTabs[i];
                                  final active = _filter == t.$1;
                                  return InkWell(
                                    onTap: () => setState(() => _filter = t.$1),
                                    borderRadius: BorderRadius.circular(6),
                                    child: Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                      decoration: BoxDecoration(
                                        color: active ? AppColors.ink : AppColors.raised,
                                        borderRadius: BorderRadius.circular(6),
                                      ),
                                      child: Text(
                                        '${t.$2} ${t.$3}',
                                        style: TextStyle(
                                          fontSize: 12,
                                          fontWeight: active ? FontWeight.w500 : FontWeight.w400,
                                          color: active ? Colors.white : AppColors.inkSecondary,
                                        ),
                                      ),
                                    ),
                                  );
                                },
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      TextField(
                        onChanged: (v) => setState(() => _query = v),
                        style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w400),
                        decoration: const InputDecoration(
                          prefixIcon: Icon(Icons.search, size: 18, color: AppColors.inkMuted),
                          hintText: 'Search name or phone',
                          hintStyle: TextStyle(fontSize: 14, fontWeight: FontWeight.w400, color: AppColors.inkMuted),
                        ),
                      ),
                    ],
                  ),
                ),
                const Divider(height: 1, color: AppColors.border),
                if (rows.isEmpty)
                  const Padding(
                    padding: EdgeInsets.all(24),
                    child: Center(child: Text('No matching members', style: TextStyle(color: AppColors.inkMuted))),
                  ),
                for (var i = 0; i < rows.length; i++) ...[
                  if (i > 0) const Divider(height: 1, color: AppColors.border),
                  InkWell(
                    onTap: () => _openMemberSheet(rows[i], snap),
                    child: Padding(
                      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                      child: Row(
                        children: [
                          Container(
                            width: 3,
                            height: 36,
                            margin: const EdgeInsets.only(right: 12),
                            decoration: BoxDecoration(
                              color: AppColors.forStateDot(rows[i].pass.state),
                              borderRadius: BorderRadius.circular(2),
                            ),
                          ),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  rows[i].fullName,
                                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
                                ),
                                const SizedBox(height: 2),
                                Text(
                                  '${rows[i].phoneLast4}'
                                  '${rows[i].visitedToday ? ' · In' : ''}'
                                  '${rows[i].activePt != null ? ' · PT ${rows[i].activePt!.remainingSessions}/${rows[i].activePt!.totalSessions}' : ''}'
                                  '${rows[i].duePaise > 0 ? ' · ${formatINR(rows[i].duePaise)} due' : ''}',
                                  style: monoStyle(
                                    size: 12,
                                    color: rows[i].duePaise > 0 ? AppColors.graceText : AppColors.inkMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              StatusDotLabel(state: rows[i].pass.state, label: rows[i].pass.label),
                              const SizedBox(height: 2),
                              Text(formatDateShort(rows[i].endDate), style: monoStyle(size: 11)),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(child:Text('Collected today', style: TextStyle(fontSize: 14, color: AppColors.inkSecondary))),
                      Text(
                        formatINR(snap.collectedTodayPaise),
                        style: monoStyle(size: 20, color: AppColors.ink, weight: FontWeight.w500),
                      ),
                    ],
                  ),
                  if (snap.todayReceipts.isEmpty) ...[
                    const SizedBox(height: 8),
                    const Text('No receipts recorded today', style: TextStyle(fontSize: 13, color: AppColors.inkMuted)),
                  ] else
                    for (final r in snap.todayReceipts) ...[
                      const Divider(height: 16, color: AppColors.border),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Expanded(child:Text('#${r.receiptNumber} · ${r.memberName} • ${methodLabel(r.method)}', style: const TextStyle(fontSize: 13))),
                          Text(formatINR(r.amountPaise), style: monoStyle(size: 13, color: AppColors.ink)),
                        ],
                      ),
                    ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _OwnerMemberSheet extends StatelessWidget {
  const _OwnerMemberSheet({
    required this.member,
    required this.plans,
    required this.staff,
    required this.repository,
    required this.onDone,
  });

  final MemberRecord member;
  final List<GymPlan> plans;
  final List<StaffMember> staff;
  final GymRepository repository;
  final Future<void> Function(String msg, {bool err, bool warn}) onDone;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SheetHandle(),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(child: Text(member.fullName, style: Theme.of(context).textTheme.titleLarge)),
                StatusDotLabel(state: member.pass.state, label: member.pass.label),
              ],
            ),
            const SizedBox(height: 4),
            Text('+91 ${member.phone} · ${member.planName ?? 'No plan'}', style: monoStyle(size: 12)),
            const SizedBox(height: 16),
            const Divider(height: 1, color: AppColors.border),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Valid through', style: TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                      Text(formatDateShort(member.endDate, includeYear: true),
                          style: monoStyle(size: 14, color: AppColors.ink, weight: FontWeight.w500)),
                    ],
                  ),
                ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text('Pending dues', style: TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                      Text(
                        formatINR(member.duePaise),
                        style: monoStyle(
                          size: 14,
                          color: member.duePaise > 0 ? AppColors.graceText : AppColors.ink,
                          weight: FontWeight.w500,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: () async {
                try {
                  final res = await repository.checkIn(memberId: member.id);
                  final status = res['status'] as String?;
                  await onDone(
                    '${member.fullName}: ${res['message']}',
                    err: status == 'LOCKED' || status == 'PAUSED',
                    warn: status == 'GRACE_ADMITTED' || status == 'ALREADY_CHECKED_IN',
                  );
                } catch (e) {
                  await onDone(e.toString(), err: true);
                }
              },
              icon: const Icon(Icons.check, size: 18),
              label: Text(member.visitedToday ? 'Verify check-in' : 'Check in'),
            ),
            if (member.pass.state != PassState.paused && plans.isNotEmpty) ...[
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: () async {
                  final choice=await reviewPayment(context,title:'Renew membership',member:member.fullName,demo:repository is DemoRepository,plans:plans);
                  if(choice==null||!context.mounted)return;
                  final p=choice.plan!;
                  try {
                    final res = await repository.renewMember(
                      memberId: member.id,
                      planId: p.id,
                      paidNowRupees: p.pricePaise / 100,
                      method: choice.method,
                    );
                    await onDone('Renewed (#${res['receiptNumber']}), ends ${formatDateShort(res['endDate'] as String?)}');
                  } catch (e) {
                    await onDone(e.toString(), err: true);
                  }
                },
                icon: const Icon(Icons.credit_card, size: 16),
                label: const Text('Renew membership'),
              ),
            ],
            for(final b in member.openBills.where((b)=>b.remainingPaise>0)) ...[
              const SizedBox(height: 8),
              OutlinedButton(
                style: OutlinedButton.styleFrom(
                  backgroundColor: AppColors.graceBg,
                  side: const BorderSide(color: AppColors.graceBorder),
                  foregroundColor: AppColors.graceText,
                ),
                onPressed: () async {
                  final choice=await reviewPayment(context,title:'Settle bill',member:'${member.fullName} • ${b.description}',demo:repository is DemoRepository,amount:b.remainingPaise);
                  if(choice==null||!context.mounted)return;
                  try {
                    final res = await repository.settleDue(
                      memberId: member.id,
                      billId: b.id,
                      amountRupees: b.remainingPaise / 100,
                      method: choice.method,
                    );
                    await onDone('Dues settled (#${res['receiptNumber']}), plan dates unchanged');
                  } catch (e) {
                    await onDone(e.toString(), err: true);
                  }
                },
                child: Text('Settle ${formatINR(b.remainingPaise)} • ${b.description}'),
              ),
            ],
            if (member.pass.state == PassState.expired || member.pass.state == PassState.grace) ...[
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: () async {
                  try {
                    final res = await repository.grantGraceOverride(
                      memberId: member.id,
                      days: 3,
                      reason: 'Owner approved a three-day extension',
                    );
                    await onDone('Grace extended through ${formatDateShort(res['newDeadline'] as String?)}', warn: true);
                  } catch (e) {
                    await onDone(e.toString(), err: true);
                  }
                },
                icon: const Icon(Icons.shield_outlined, size: 16, color: AppColors.graceText),
                label: const Text('Grant 3-day grace'),
              ),
            ],
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () async {
                      final choice=await reviewPayment(context,title:'Assign PT pack',member:member.fullName,demo:repository is DemoRepository,pt:true,trainers:staff.where((s)=>s.role=='TRAINER'&&s.isActive).toList());
                      if(choice==null||!context.mounted)return;
                      try {
                        await repository.assignPtPack(
                          memberId: member.id,
                          packName: 'PT • ${choice.sessions} sessions',
                          totalSessions: choice.sessions,
                          priceRupees: choice.paise/100,
                          trainerId:choice.trainerId,
                          method:choice.method,
                        );
                        await onDone('Assigned ${choice.sessions}-session PT pack to ${member.fullName}');
                      } catch (e) {
                        await onDone(e.toString(), err: true);
                      }
                    },
                    child: const Text('Assign PT'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton(
                    onPressed: () async {
                      try {
                        await repository.togglePause(
                          memberId: member.id,
                          currentlyPaused: member.pass.state == PassState.paused,
                        );
                        await onDone(
                          member.pass.state == PassState.paused
                              ? '${member.fullName} resumed'
                              : '${member.fullName} paused',
                          warn: true,
                        );
                      } catch (e) {
                        await onDone(e.toString(), err: true);
                      }
                    },
                    child: Text(member.pass.state == PassState.paused ? 'Resume' : 'Pause'),
                  ),
                ),
              ],
            ),
            if (repository is! DemoRepository) ...[
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () async {
                        try {
                          final res = await repository.sendMemberInvite(member.id);
                          final waUrl = res['waUrl'] as String?;
                          final inviteUrl = res['inviteUrl'] as String?;
                          bool launched = false;
                          if (waUrl != null && waUrl.isNotEmpty) {
                            launched = await launchUrl(Uri.parse(waUrl), mode: LaunchMode.externalApplication);
                          }
                          if (!launched && inviteUrl != null) {
                            await Clipboard.setData(ClipboardData(text: inviteUrl));
                            await onDone('WhatsApp unavailable — invite link copied to clipboard.', warn: true);
                          } else {
                            await onDone('App setup invite opened for ${member.fullName}');
                          }
                        } catch (e) {
                          await onDone(e.toString(), err: true);
                        }
                      },
                      icon: const Icon(Icons.send_to_mobile_outlined, size: 16),
                      label: const Text('App invite'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: OutlinedButton.icon(
                      onPressed: () async {
                        try {
                          final res = await repository.sendMemberResetLink(member.id);
                          final waUrl = res['waUrl'] as String?;
                          final resetUrl = res['resetUrl'] as String?;
                          bool launched = false;
                          if (waUrl != null && waUrl.isNotEmpty) {
                            launched = await launchUrl(Uri.parse(waUrl), mode: LaunchMode.externalApplication);
                          }
                          if (!launched && resetUrl != null) {
                            await Clipboard.setData(ClipboardData(text: resetUrl));
                            await onDone('WhatsApp unavailable — reset link copied to clipboard.', warn: true);
                          } else {
                            await onDone('Reset link opened for ${member.fullName}');
                          }
                        } catch (e) {
                          await onDone(e.toString(), err: true);
                        }
                      },
                      icon: const Icon(Icons.lock_reset, size: 16),
                      label: const Text('Reset link'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              OutlinedButton.icon(
                onPressed: () async {
                  final source = await showModalBottomSheet<ImageSource>(
                    context: context,
                    backgroundColor: AppColors.surface,
                    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
                    builder: (srcCtx) => SafeArea(
                      top: false,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          ListTile(
                            leading: const Icon(Icons.photo_camera_outlined),
                            title: const Text('Take photo'),
                            onTap: () => Navigator.pop(srcCtx, ImageSource.camera),
                          ),
                          ListTile(
                            leading: const Icon(Icons.photo_library_outlined),
                            title: const Text('Choose from gallery'),
                            onTap: () => Navigator.pop(srcCtx, ImageSource.gallery),
                          ),
                        ],
                      ),
                    ),
                  );
                  if (source == null) return;
                  try {
                    final picker = ImagePicker();
                    final picked = await picker.pickImage(
                      source: source,
                      maxWidth: 512,
                      maxHeight: 512,
                      imageQuality: 80,
                    );
                    if (picked == null) return;
                    final bytes = await picked.readAsBytes();
                    final ext = picked.name.toLowerCase().endsWith('.png')
                        ? 'png'
                        : picked.name.toLowerCase().endsWith('.webp')
                            ? 'webp'
                            : 'jpg';
                    final mime = ext == 'png'
                        ? 'image/png'
                        : ext == 'webp'
                            ? 'image/webp'
                            : 'image/jpeg';
                    await repository.uploadMemberPhoto(
                      memberId: member.id,
                      bytes: bytes,
                      filename: 'photo.$ext',
                      contentType: mime,
                    );
                    await onDone('Profile photo updated for ${member.fullName}');
                  } catch (e) {
                    await onDone(e.toString(), err: true);
                  }
                },
                icon: const Icon(Icons.photo_camera_outlined, size: 16),
                label: const Text('Upload member photo'),
              ),
            ],
          ],
        ),
      ),
      ),
    );
  }
}
