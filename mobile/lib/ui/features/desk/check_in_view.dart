import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import '../../../data/repositories/gym_repository.dart';
import '../../../domain/models.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';

class CheckInView extends StatefulWidget {
  const CheckInView({super.key, required this.repository});
  final GymRepository repository;

  @override
  State<CheckInView> createState() => _CheckInViewState();
}

class _CheckInViewState extends State<CheckInView> {
  GymSnapshot? _snapshot;
  bool _loading = true;
  bool _scanMode = false;
  bool _busy = false;
  String _query = '';
  String? _outcomeText;
  String? _outcomeStatus;
  String? _outcomeName;
  String? _outcomePhotoUrl;
  String? _outcomeLast4;
  final _tokenCtrl = TextEditingController();
  DateTime _lastScan = DateTime.fromMillisecondsSinceEpoch(0);

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _tokenCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _snapshot = await widget.repository.getGymSnapshot();
    } catch (e) {
      _outcomeStatus = 'ERROR';
      _outcomeText = e.toString();
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _checkIn({String? memberId, String? passToken, String method = 'DESK_SEARCH'}) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      final res = await widget.repository.checkIn(
        memberId: memberId,
        passToken: passToken,
        method: method,
      );
      if(!mounted)return;
      final name = (res['memberName'] ?? '') as String;
      final status = (res['status'] ?? 'ADMITTED') as String;
      final msg = (res['message'] ?? '') as String;
      setState(() {
        _outcomeStatus = status;
        _outcomeName = name.isNotEmpty ? name : null;
        _outcomePhotoUrl = res['photoUrl'] as String?;
        _outcomeLast4 = res['phoneLast4'] as String?;
        _outcomeText = name.isNotEmpty ? '$name — $msg' : msg;
      });
      await _load();
    } catch (e) {
      if(!mounted)return;
      setState(() {
        _outcomeStatus = 'ERROR';
        _outcomeName = null;
        _outcomePhotoUrl = null;
        _outcomeLast4 = null;
        _outcomeText = e.toString();
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final snap = _snapshot;
    final members = (snap?.members ?? const []).where((m) {
      final q = _query.trim().toLowerCase();
      if (q.isEmpty) return true;
      return m.fullName.toLowerCase().contains(q) || m.phone.contains(q) || m.phoneLast4.contains(q);
    }).toList();

    return RefreshIndicator(
      onRefresh: _load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text('Check-in', style: Theme.of(context).textTheme.headlineMedium),
          if (snap != null) ...[
            const SizedBox(height: 4),
            Text(
              '${formatDateShort(snap.today, includeYear: true)} · ${snap.visitsToday} visits · ${snap.grace} in grace',
              style: monoStyle(size: 12),
            ),
          ],
          const SizedBox(height: 16),
          // 1-tap Search | QR scan toggle
          Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: AppColors.raised,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              children: [
                Expanded(
                  child: _ModeTab(
                    label: 'Search',
                    icon: Icons.search,
                    active: !_scanMode,
                    onTap: () => setState(() => _scanMode = false),
                  ),
                ),
                Expanded(
                  child: _ModeTab(
                    label: 'QR scan',
                    icon: Icons.qr_code_scanner,
                    active: _scanMode,
                    onTap: () => setState(() => _scanMode = true),
                  ),
                ),
              ],
            ),
          ),
          if (_outcomeText != null) ...[
            const SizedBox(height: 12),
            if (_outcomePhotoUrl != null && _outcomePhotoUrl!.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        CircleAvatar(
                          radius: 26,
                          backgroundColor: AppColors.raised,
                          backgroundImage: NetworkImage(_outcomePhotoUrl!),
                          onBackgroundImageError: (_, __) {},
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                _outcomeName ?? 'Member',
                                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500),
                              ),
                              if (_outcomeLast4 != null && _outcomeLast4!.isNotEmpty)
                                Text('Mobile ••$_outcomeLast4', style: monoStyle(size: 11)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            FeedbackBanner(
              message: _outcomeText!,
              isError: _outcomeStatus == 'LOCKED' ||
                  _outcomeStatus == 'PAUSED' ||
                  _outcomeStatus == 'ERROR' ||
                  _outcomeStatus == 'NOT_FOUND' ||
                  _outcomeStatus == 'QR_EXPIRED' ||
                  _outcomeStatus == 'QR_INVALID',
              isWarning: _outcomeStatus == 'GRACE_ADMITTED' || _outcomeStatus == 'ALREADY_CHECKED_IN',
            ),
          ],
          const SizedBox(height: 16),
          if (_scanMode) ...[
            Card(
              clipBehavior: Clip.antiAlias,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  SizedBox(
                    height: 300,
                    child: TickerMode.valuesOf(context).enabled
                        ? MobileScanner(
                            onDetect: (capture) {
                              final now = DateTime.now();
                              if (now.difference(_lastScan).inMilliseconds < 2500) return;
                              final code = capture.barcodes.firstOrNull?.rawValue;
                              if (code == null || code.trim().isEmpty) return;
                              _lastScan = now;
                              _checkIn(passToken: code.trim(), method: 'MEMBER_QR');
                            },
                          )
                        : const SizedBox.shrink(),
                  ),
                  Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('Or enter pass token', style: TextStyle(fontSize: 13, color: AppColors.inkSecondary)),
                        const SizedBox(height: 8),
                        Row(
                          children: [
                            Expanded(
                              child: TextField(
                                controller: _tokenCtrl,
                                style: monoStyle(size: 13, color: AppColors.ink),
                                decoration: const InputDecoration(hintText: 'GYM1... or pass_...'),
                              ),
                            ),
                            const SizedBox(width: 8),
                            FilledButton(
                              style: FilledButton.styleFrom(minimumSize: const Size(84, 44)),
                              onPressed: _busy
                                  ? null
                                  : () {
                                      final t = _tokenCtrl.text.trim();
                                      if (t.isEmpty) return;
                                      _tokenCtrl.clear();
                                      _checkIn(passToken: t, method: 'MEMBER_QR');
                                    },
                              child: const Text('Verify'),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ] else ...[
            TextField(
              onChanged: (v) => setState(() => _query = v),
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search, size: 18, color: AppColors.inkMuted),
                hintText: 'Search name or last 4 digits',
              ),
            ),
            const SizedBox(height: 12),
            if (_loading && snap == null)
              const Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: CircularProgressIndicator()),
              )
            else
              Card(
                child: Column(
                  children: [
                    for (var i = 0; i < members.length; i++) ...[
                      if (i > 0) const Divider(height: 1, color: AppColors.border),
                      Padding(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        child: Row(
                          children: [
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Flexible(
                                        child: Text(
                                          members[i].fullName,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      StatusDotLabel(state: members[i].pass.state),
                                    ],
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    '${members[i].phoneLast4}'
                                    '${members[i].visitedToday ? ' · In' : ''}'
                                    '${members[i].duePaise > 0 ? ' · ${formatINR(members[i].duePaise)} due' : ''}',
                                    style: monoStyle(size: 12),
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            SizedBox(
                              height: 38,
                              child: members[i].pass.state == PassState.active
                                  ? FilledButton(
                                      style: FilledButton.styleFrom(
                                        minimumSize: const Size(86, 38),
                                        padding: const EdgeInsets.symmetric(horizontal: 14),
                                      ),
                                      onPressed: _busy ? null : () => _checkIn(memberId: members[i].id),
                                      child: Text(members[i].visitedToday ? 'Verify' : 'Check in'),
                                    )
                                  : OutlinedButton(
                                      style: OutlinedButton.styleFrom(
                                        minimumSize: const Size(86, 38),
                                        padding: const EdgeInsets.symmetric(horizontal: 14),
                                        backgroundColor: members[i].pass.state == PassState.grace
                                            ? AppColors.graceBg
                                            : AppColors.raised,
                                      ),
                                      onPressed: _busy ? null : () => _checkIn(memberId: members[i].id),
                                      child: Text(
                                        members[i].visitedToday ? 'Verify' : 'Check in',
                                        style: TextStyle(
                                          color: members[i].pass.state == PassState.grace
                                              ? AppColors.graceText
                                              : AppColors.inkSecondary,
                                        ),
                                      ),
                                    ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _ModeTab extends StatelessWidget {
  const _ModeTab({required this.label, required this.icon, required this.active, required this.onTap});
  final String label;
  final IconData icon;
  final bool active;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        height: 40,
        decoration: BoxDecoration(
          color: active ? AppColors.surface : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
          boxShadow: active
              ? [const BoxShadow(color: Color(0x0D000000), blurRadius: 2, offset: Offset(0, 1))]
              : null,
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 16, color: active ? AppColors.ink : AppColors.inkSecondary),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 13,
                fontWeight: active ? FontWeight.w500 : FontWeight.w400,
                color: active ? AppColors.ink : AppColors.inkSecondary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
