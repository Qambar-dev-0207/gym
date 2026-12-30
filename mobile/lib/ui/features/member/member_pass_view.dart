import 'dart:async';
import 'package:flutter/material.dart';
import 'package:qr_flutter/qr_flutter.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../data/repositories/gym_repository.dart';
import '../../../domain/models.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/confirm_payment.dart';
import '../../../data/repositories/demo_repository.dart';
import '../../core/widgets.dart';

class MemberPassView extends StatefulWidget {
  const MemberPassView({super.key, required this.repository});
  final GymRepository repository;

  @override
  State<MemberPassView> createState() => _MemberPassViewState();
}

class _MemberPassViewState extends State<MemberPassView> with WidgetsBindingObserver {
  final _scroll = ScrollController();
  Timer? _qrTimer;
  String? _liveQrPayload;
  int? _qrExpiresAtMs;
  int _qrWindowSeconds = 60;
  int _secondsLeft = 0;
  bool _refreshingQr = false;
  bool _qrRefreshFailed = false;

  MemberPassData? _data;
  bool _loading = true;
  String? _error;
  bool _savingPref = false;
  String? _toast;
  bool _toastError = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _qrTimer?.cancel();
    _scroll.dispose();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && widget.repository is! DemoRepository) {
      _refreshRotatingQr();
    }
  }

  void _startQrCountdown(int? expiresAtMs, int windowSeconds) {
    _qrTimer?.cancel();
    _qrExpiresAtMs = expiresAtMs;
    _qrWindowSeconds = windowSeconds <= 0 ? 60 : windowSeconds;
    if (expiresAtMs == null || widget.repository is DemoRepository) {
      _secondsLeft = 0;
      return;
    }
    _tickCountdown();
    _qrTimer = Timer.periodic(const Duration(seconds: 1), (_) => _tickCountdown());
  }

  void _tickCountdown() {
    final exp = _qrExpiresAtMs;
    if (exp == null || !mounted) return;
    final left = ((exp - DateTime.now().millisecondsSinceEpoch) / 1000).ceil();
    if (left <= 0) {
      _qrTimer?.cancel();
      setState(() => _secondsLeft = 0);
      _refreshRotatingQr();
    } else if (left != _secondsLeft) {
      setState(() => _secondsLeft = left);
    }
  }

  Future<void> _refreshRotatingQr() async {
    if (_refreshingQr || widget.repository is DemoRepository) return;
    if (_data?.pass.canEnter != true) return;
    _refreshingQr = true;
    try {
      final qr = await widget.repository.getRotatingQr();
      if (!mounted) return;
      if (qr.canEnter && qr.payload != null) {
        setState(() {
          _liveQrPayload = qr.payload;
          _qrRefreshFailed = false;
        });
        _startQrCountdown(qr.expiresAtMs, qr.windowSeconds);
      } else {
        await _load();
      }
    } catch (_) {
      if (mounted) {
        setState(() => _qrRefreshFailed = true);
      }
    } finally {
      _refreshingQr = false;
    }
  }

  Future<void> _load() async {
    setState(() {
      _loading = _data == null;
      _error = null;
    });
    try {
      final data = await widget.repository.getMemberPass();
      if (!mounted) return;
      setState(() {
        _data = data;
        _liveQrPayload = data.passToken;
        _qrRefreshFailed = false;
        _loading = false;
      });
      _startQrCountdown(data.qrExpiresAtMs, data.qrWindowSeconds);
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  void _showToast(String message, {bool isError = false}) {
    setState(() {
      _toast = message;
      _toastError = isError;
    });
  }

  Future<void> _openUpi(String? rawUrl) async {
    if (rawUrl == null || rawUrl.isEmpty) {
      _showToast('UPI link is not configured for this gym yet.', isError: true);
      return;
    }
    final uri = Uri.tryParse(rawUrl);
    if (uri == null) {
      _showToast('Invalid UPI link.', isError: true);
      return;
    }
    try {
      final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
      if (!launched && mounted) {
        _showToast('No UPI app found on this device. Pay at reception using ${_data?.upiId ?? "UPI"}.', isError: true);
      }
    } catch (_) {
      if (mounted) {
        _showToast('Could not open UPI app. Pay at reception using ${_data?.upiId ?? "UPI"}.', isError: true);
      }
    }
  }

  Future<void> _updatePref(Map<String, dynamic> patch) async {
    if (_savingPref) return;
    setState(() => _savingPref = true);
    try {
      await widget.repository.updateMemberPreferences(patch);
      final refreshed = await widget.repository.getMemberPass();
      if (!mounted) return;
      setState(() {
        _data = refreshed;
        _savingPref = false;
      });
      _showToast('Preferences saved.');
    } catch (e) {
      if (!mounted) return;
      setState(() => _savingPref = false);
      _showToast(e.toString(), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Center(child: CircularProgressIndicator(strokeWidth: 2));
    }

    if (_error != null && _data == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              FeedbackBanner(message: _error!, isError: true),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: _load,
                child: const Text('Retry'),
              ),
            ],
          ),
        ),
      );
    }

    final data = _data!;
    final repo=widget.repository;
    final demo=repo is DemoRepository;
    final pass = data.pass;
    final isPaused = pass.state == PassState.paused;
    final isGrace = pass.state == PassState.grace;
    final activeQr = _liveQrPayload ?? data.passToken;
    final canShowQr = pass.canEnter && activeQr != null && activeQr.isNotEmpty;
    final hasDues = data.duePaise > 0;
    final actionAmountPaise = hasDues ? data.duePaise : data.renewAmountPaise;

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        controller:_scroll,
        padding: EdgeInsets.fromLTRB(16, 16, 16, MediaQuery.paddingOf(context).bottom + 32),
        children: [
          if (_toast != null) ...[
            FeedbackBanner(message: _toast!, isError: _toastError),
            const SizedBox(height: 12),
          ],
          _PassCard(
            data: data,
            qrPayload: activeQr,
            secondsLeft: demo ? null : _secondsLeft,
            windowSeconds: _qrWindowSeconds,
            qrRefreshFailed: _qrRefreshFailed,
            isPaused: isPaused,
            canShowQr: canShowQr,
            onRefreshQr: demo ? null : _refreshRotatingQr,
          ),
          const SizedBox(height: 12),
          if (isGrace) ...[
            FeedbackBanner(
              message:
                  'Grace day ${pass.graceDay ?? 1} of ${pass.totalGraceDays}. Renew by ${formatDateShort(pass.graceDeadline, includeYear: true)} to keep your QR active.',
              isWarning: true,
            ),
            const SizedBox(height: 12),
          ],
          if (hasDues || (!isPaused && (demo||!pass.canEnter||isGrace||pass.isExpiringSoon))) ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(child:Text(
                          hasDues ? 'Pending dues' : 'Renew membership',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500),
                        )),
                        Text(
                          formatINR(actionAmountPaise),
                          style: monoStyle(size: 16, color: AppColors.ink, weight: FontWeight.w600),
                        ),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text(
                      demo ? 'This demo saves a receipt on this device. No money will move.' : hasDues
                          ? 'Pay directly to ${data.gymName} via UPI, then confirm at reception.'
                          : 'Direct UPI goes straight to ${data.upiId.isNotEmpty ? data.upiId : data.gymName} with zero gateway fee.',
                      style: const TextStyle(fontSize: 13, color: AppColors.inkSecondary),
                    ),
                    const SizedBox(height: 14),
                    FilledButton.icon(
                      onPressed: !demo ? ()=> _openUpi(data.upiRenewLink) : ()async{
                        final choice=await reviewPayment(context,title:hasDues?'Pay balance':'Renew membership',member:data.fullName,demo:true,amount:actionAmountPaise,checkout:true);
                        if(choice==null||!mounted)return;
                        try{
                          final result=await repo.checkout(choice.paise);
                          if(!mounted)return;
                          await _load();
                          if(_scroll.hasClients)_scroll.jumpTo(0);
                          if(mounted)_showToast('${hasDues?"Dues cleared":"Membership renewed"} • Receipt #${result['receiptNumber']}');
                        }catch(e){if(mounted)_showToast(e.toString(),isError:true);}
                      },
                      icon: const Icon(Icons.account_balance_wallet_outlined, size: 18),
                      label: Text(
                        demo ? (hasDues?'Pay balance • Demo':'Renew pass • Demo') : hasDues
                            ? 'Pay ${formatINR(data.duePaise)} via UPI'
                            : 'Renew ${formatINR(data.renewAmountPaise)} via UPI',
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
          ],
          if(demo&&repo.inbox.isNotEmpty)...[
            Card(child:ExpansionTile(leading:const Icon(Icons.mark_chat_unread_outlined),title:Text('Demo inbox (${repo.inbox.length})'),children:[for(final body in repo.inbox)ListTile(title:Text(body,style:const TextStyle(fontSize:14)))])),
            const SizedBox(height:12)
          ],
          _AttendanceCard(data: data),
          if (data.ptPackage != null) ...[
            const SizedBox(height: 12),
            _PtCard(pt: data.ptPackage!),
          ],
          if (data.dietPlans.isNotEmpty) ...[
            const SizedBox(height: 12),
            _DietPlansCard(plans: data.dietPlans),
          ],
          const SizedBox(height: 12),
          _PreferencesCard(
            data: data,
            busy: _savingPref,
            onUpdate: _updatePref,
          ),
          const SizedBox(height: 12),
          _ReceiptsCard(receipts: data.receipts),
        ],
      ),
    );
  }
}

class _PassCard extends StatelessWidget {
  const _PassCard({
    required this.data,
    required this.qrPayload,
    required this.secondsLeft,
    required this.windowSeconds,
    required this.qrRefreshFailed,
    required this.isPaused,
    required this.canShowQr,
    this.onRefreshQr,
  });

  final MemberPassData data;
  final String? qrPayload;
  final int? secondsLeft;
  final int windowSeconds;
  final bool qrRefreshFailed;
  final bool isPaused;
  final bool canShowQr;
  final VoidCallback? onRefreshQr;

  @override
  Widget build(BuildContext context) {
    final bg = isPaused ? AppColors.raised : AppColors.passCardDark;
    final fg = isPaused ? AppColors.ink : Colors.white;
    final muted = isPaused ? AppColors.inkMuted : const Color(0xFFA3A3A3);
    final edgeColor = AppColors.forStateDot(data.pass.state);
    final borderColor = isPaused ? AppColors.borderStrong : AppColors.passCardBorder;

    String lockTitle;
    String lockSubtitle;
    if (data.pass.state == PassState.paused) {
      lockTitle = 'Pass paused';
      lockSubtitle = 'Your membership is on hold. Ask reception to resume.';
    } else if (data.pass.state == PassState.noTerm) {
      lockTitle = 'No active plan';
      lockSubtitle = 'Speak to reception to activate your membership pass.';
    } else {
      lockTitle = 'QR pass locked';
      lockSubtitle = 'Membership expired. Renew to unlock entry.';
    }

    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: borderColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(height: 4, color: edgeColor),
          Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(child:Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        BrandMark(dark: !isPaused),
                        const SizedBox(width: 8),
                        Flexible(
                          child: Text(
                            data.gymName,
                            style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: muted),
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    )),
                    StatusDotLabel(
                      state: data.pass.state,
                      label: data.pass.label,
                      onDark: !isPaused,
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                Row(
                  children: [
                    if (data.photoUrl != null && data.photoUrl!.isNotEmpty) ...[
                      CircleAvatar(
                        radius: 22,
                        backgroundColor: isPaused ? AppColors.surface : AppColors.passCardInner,
                        backgroundImage: NetworkImage(data.photoUrl!),
                        onBackgroundImageError: (_, __) {},
                      ),
                      const SizedBox(width: 12),
                    ],
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            data.fullName,
                            style: TextStyle(fontSize: 22, fontWeight: FontWeight.w500, color: fg, letterSpacing: -0.3),
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 4),
                          Text(
                            data.endDate != null
                                ? 'Valid until ${formatDateShort(data.endDate, includeYear: true)}'
                                : 'No active term',
                            style: monoStyle(size: 12, color: muted),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 22),
                Center(
                  child: canShowQr
                      ? Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(14),
                              decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: QrImageView(
                                data: qrPayload!,
                                version: QrVersions.auto,
                                size: 196,
                                backgroundColor: Colors.white,
                                eyeStyle: const QrEyeStyle(
                                  eyeShape: QrEyeShape.square,
                                  color: AppColors.ink,
                                ),
                                dataModuleStyle: const QrDataModuleStyle(
                                  dataModuleShape: QrDataModuleShape.square,
                                  color: AppColors.ink,
                                ),
                              ),
                            ),
                            if (secondsLeft != null) ...[
                              const SizedBox(height: 12),
                              SizedBox(
                                width: 224,
                                child: ClipRRect(
                                  borderRadius: BorderRadius.circular(99),
                                  child: LinearProgressIndicator(
                                    value: (secondsLeft! / windowSeconds).clamp(0.0, 1.0),
                                    minHeight: 3,
                                    backgroundColor: const Color(0xFF2B2B2E),
                                    valueColor: AlwaysStoppedAnimation<Color>(edgeColor),
                                  ),
                                ),
                              ),
                              const SizedBox(height: 6),
                              InkWell(
                                onTap: onRefreshQr,
                                borderRadius: BorderRadius.circular(6),
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  child: Text(
                                    qrRefreshFailed
                                        ? 'Offline · tap to refresh pass'
                                        : secondsLeft! > 0
                                            ? 'Live pass · refreshes in ${secondsLeft}s'
                                            : 'Refreshing pass…',
                                    style: monoStyle(
                                      size: 11,
                                      color: qrRefreshFailed ? AppColors.grace : muted,
                                    ),
                                  ),
                                ),
                              ),
                            ],
                          ],
                        )
                      : Container(
                          width: double.infinity,
                          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 30),
                          decoration: BoxDecoration(
                            color: isPaused ? AppColors.surface : AppColors.passCardInner,
                            borderRadius: BorderRadius.circular(12),
                            border: Border.all(color: borderColor),
                          ),
                          child: Column(
                            children: [
                              Icon(Icons.lock_outline, size: 28, color: edgeColor),
                              const SizedBox(height: 10),
                              Text(
                                lockTitle,
                                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500, color: fg),
                              ),
                              const SizedBox(height: 6),
                              Text(
                                lockSubtitle,
                                textAlign: TextAlign.center,
                                style: TextStyle(fontSize: 13, color: muted),
                              ),
                            ],
                          ),
                        ),
                ),
                const SizedBox(height: 16),
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Expanded(child:Text(
                      data.visitedToday ? 'Checked in today' : 'Not checked in today',
                      style: TextStyle(
                        fontSize: 12,
                        color: data.visitedToday ? AppColors.active : muted,
                        fontWeight: data.visitedToday ? FontWeight.w500 : FontWeight.w400,
                      ),
                    )),
                    Text(
                      data.lastVisitDate != null ? 'Last ${formatDateShort(data.lastVisitDate)}' : 'No visits yet',
                      style: monoStyle(size: 11, color: muted),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _AttendanceCard extends StatelessWidget {
  const _AttendanceCard({required this.data});
  final MemberPassData data;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Expanded(child:Text('Attendance this month', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500))),
                Text(
                  '${data.visitsThisMonth} days',
                  style: monoStyle(size: 12, color: AppColors.accent, weight: FontWeight.w600),
                ),
              ],
            ),
            const SizedBox(height: 14),
            if (data.calendar.isEmpty)
              const Text('No attendance recorded this month.', style: TextStyle(fontSize: 13, color: AppColors.inkMuted))
            else
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                  crossAxisCount: 7,
                  mainAxisSpacing: 6,
                  crossAxisSpacing: 6,
                  childAspectRatio: 1,
                ),
                itemCount: data.calendar.length,
                itemBuilder: (context, index) {
                  final item = data.calendar[index];
                  return Container(
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: item.visited ? AppColors.accent : AppColors.raised,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      '${item.day}',
                      style: monoStyle(
                        size: 12,
                        color: item.visited ? Colors.white : AppColors.inkMuted,
                        weight: item.visited ? FontWeight.w600 : FontWeight.w400,
                      ),
                    ),
                  );
                },
              ),
          ],
        ),
      ),
    );
  }
}

class _PtCard extends StatelessWidget {
  const _PtCard({required this.pt});
  final PtSummary pt;

  @override
  Widget build(BuildContext context) {
    final total = pt.totalSessions <= 0 ? 1 : pt.totalSessions;
    final used = (pt.totalSessions - pt.remainingSessions).clamp(0, total);
    final progress = used / total;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(pt.packName, style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                Text(
                  '${pt.remainingSessions}/${pt.totalSessions} left',
                  style: monoStyle(
                    size: 12,
                    color: pt.remainingSessions == 0 ? AppColors.expiredText : AppColors.accent,
                    weight: FontWeight.w600,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            ClipRRect(
              borderRadius: BorderRadius.circular(99),
              child: LinearProgressIndicator(
                value: progress,
                minHeight: 6,
                backgroundColor: AppColors.raised,
                valueColor: AlwaysStoppedAnimation<Color>(
                  pt.remainingSessions == 0 ? AppColors.expired : AppColors.accent,
                ),
              ),
            ),
            const SizedBox(height: 8),
            Text(
              pt.remainingSessions == 0
                  ? 'All sessions completed. Renew PT pack at reception.'
                  : '$used of ${pt.totalSessions} sessions completed.',
              style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
            ),
          ],
        ),
      ),
    );
  }
}

class _DietPlansCard extends StatelessWidget {
  const _DietPlansCard({required this.plans});
  final List<DietPlanItem> plans;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Diet plans', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
            const SizedBox(height: 10),
            for (var i = 0; i < plans.length; i++) ...[
              if (i > 0) const Divider(height: 20, color: AppColors.border),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Text(
                      plans[i].title,
                      style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
                    ),
                  ),
                  Text(formatDateShort(plans[i].publishedDate), style: monoStyle(size: 11)),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                plans[i].content,
                style: const TextStyle(fontSize: 13, color: AppColors.inkSecondary, height: 1.45),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _PreferencesCard extends StatelessWidget {
  const _PreferencesCard({
    required this.data,
    required this.busy,
    required this.onUpdate,
  });

  final MemberPassData data;
  final bool busy;
  final Future<void> Function(Map<String, dynamic>) onUpdate;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Message preferences', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
            const SizedBox(height: 12),
            const Text('WhatsApp language', style: TextStyle(fontSize: 13, color: AppColors.inkSecondary)),
            const SizedBox(height: 8),
            SizedBox(
              width: double.infinity,
              child: SegmentedButton<String>(
                showSelectedIcon: false,
                style: const ButtonStyle(visualDensity: VisualDensity.compact),
                segments: const [
                  ButtonSegment(value: 'en', label: Text('English', maxLines: 1, overflow: TextOverflow.ellipsis)),
                  ButtonSegment(value: 'hi', label: Text('Hinglish', maxLines: 1, overflow: TextOverflow.ellipsis)),
                ],
                selected: {data.preferredLang == 'hi' ? 'hi' : 'en'},
                onSelectionChanged: busy
                    ? null
                    : (sel) => onUpdate({'preferredLang': sel.first}),
              ),
            ),
            const Divider(height: 20, color: AppColors.border),
            SwitchListTile.adaptive(
              contentPadding: EdgeInsets.zero,
              title: const Text('Renewal & receipt alerts', style: TextStyle(fontSize: 13)),
              value: data.consentService,
              onChanged: busy ? null : (v) => onUpdate({'consentService': v}),
            ),
            SwitchListTile.adaptive(
              contentPadding: EdgeInsets.zero,
              title: const Text('Gym offers & updates', style: TextStyle(fontSize: 13)),
              value: data.consentOffers,
              onChanged: busy ? null : (v) => onUpdate({'consentOffers': v}),
            ),
            SwitchListTile.adaptive(
              contentPadding: EdgeInsets.zero,
              title: const Text('Trainer reminders', style: TextStyle(fontSize: 13)),
              value: data.consentTrainer,
              onChanged: busy ? null : (v) => onUpdate({'consentTrainer': v}),
            ),
          ],
        ),
      ),
    );
  }
}

class _ReceiptsCard extends StatelessWidget {
  const _ReceiptsCard({required this.receipts});
  final List<ReceiptSummary> receipts;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Receipts', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
            const SizedBox(height: 10),
            if (receipts.isEmpty)
              const Text('No receipts recorded yet.', style: TextStyle(fontSize: 13, color: AppColors.inkMuted))
            else
              for (var i = 0; i < receipts.length; i++) ...[
                if (i > 0) const Divider(height: 16, color: AppColors.border),
                Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '#${receipts[i].receiptNumber} · ${methodLabel(receipts[i].method)}',
                            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            formatDateShort(receipts[i].localDate, includeYear: true),
                            style: monoStyle(size: 11),
                          ),
                        ],
                      ),
                    ),
                    Text(
                      formatINR(receipts[i].amountPaise),
                      style: monoStyle(size: 14, color: AppColors.ink, weight: FontWeight.w500),
                    ),
                  ],
                ),
              ],
          ],
        ),
      ),
    );
  }
}
