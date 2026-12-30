import 'package:flutter/material.dart';
import '../../../data/repositories/gym_repository.dart';
import '../../core/formatters.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import 'auth_view_model.dart';

class AccountSecurityView extends StatefulWidget {
  const AccountSecurityView({
    super.key,
    required this.auth,
    required this.repository,
  });

  final AuthViewModel auth;
  final GymRepository repository;

  @override
  State<AccountSecurityView> createState() => _AccountSecurityViewState();
}

class _AccountSecurityViewState extends State<AccountSecurityView> {
  final _currentCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _confirmCtrl = TextEditingController();

  bool _hidePasswords = true;
  bool _changing = false;
  bool _loadingSessions = true;
  bool _revokingAll = false;
  String? _pwToast;
  bool _pwErr = false;
  String? _sessionErr;
  List<({String id, String createdAt, String expiresAt, bool isCurrent})> _sessions = const [];

  @override
  void initState() {
    super.initState();
    _loadSessions();
  }

  @override
  void dispose() {
    _currentCtrl.dispose();
    _newCtrl.dispose();
    _confirmCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadSessions() async {
    setState(() {
      _loadingSessions = true;
      _sessionErr = null;
    });
    try {
      final list = await widget.repository.getActiveSessions();
      if (!mounted) return;
      setState(() => _sessions = list);
    } catch (e) {
      if (!mounted) return;
      setState(() => _sessionErr = e.toString());
    } finally {
      if (mounted) setState(() => _loadingSessions = false);
    }
  }

  Future<void> _submitPassword() async {
    final cur = _currentCtrl.text;
    final next = _newCtrl.text;
    final conf = _confirmCtrl.text;
    if (cur.isEmpty) {
      setState(() {
        _pwToast = 'Enter your current password.';
        _pwErr = true;
      });
      return;
    }
    if (next.length < 8) {
      setState(() {
        _pwToast = 'New password must be at least 8 characters.';
        _pwErr = true;
      });
      return;
    }
    if (next != conf) {
      setState(() {
        _pwToast = 'New passwords do not match.';
        _pwErr = true;
      });
      return;
    }

    setState(() {
      _changing = true;
      _pwToast = null;
    });
    try {
      final revoked = await widget.repository.changePassword(
        currentPassword: cur,
        newPassword: next,
      );
      if (!mounted) return;
      _currentCtrl.clear();
      _newCtrl.clear();
      _confirmCtrl.clear();
      setState(() {
        _pwToast = revoked > 0
            ? 'Password updated. Signed out $revoked other device(s).'
            : 'Password updated.';
        _pwErr = false;
      });
      await _loadSessions();
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _pwToast = e.toString();
        _pwErr = true;
      });
    } finally {
      if (mounted) setState(() => _changing = false);
    }
  }

  Future<void> _revokeAllOthers() async {
    final others = _sessions.where((s) => !s.isCurrent).toList();
    if (others.isEmpty) return;
    setState(() => _revokingAll = true);
    try {
      for (final s in others) {
        await widget.repository.revokeSession(s.id);
      }
      await _loadSessions();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _revokingAll = false);
    }
  }

  String _formatTimestampIst(String iso) {
    final parsed = DateTime.tryParse(iso);
    if (parsed == null) return iso;
    final ist = parsed.toUtc().add(const Duration(hours: 5, minutes: 30));
    final date =
        '${ist.year.toString().padLeft(4, '0')}-${ist.month.toString().padLeft(2, '0')}-${ist.day.toString().padLeft(2, '0')}';
    final hh = ist.hour.toString().padLeft(2, '0');
    final mm = ist.minute.toString().padLeft(2, '0');
    return '${formatDateShort(date, includeYear: true)} · $hh:$mm IST';
  }

  @override
  Widget build(BuildContext context) {
    final user = widget.auth.user;
    final otherCount = _sessions.where((s) => !s.isCurrent).length;

    return RefreshIndicator(
      onRefresh: _loadSessions,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(user?.name ?? 'Account', style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w500)),
                  const SizedBox(height: 2),
                  Text(
                    '${user?.role.label ?? ''} · ${user?.email ?? user?.phone ?? ''}',
                    style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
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
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(
                        child: Text('Change password', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                      ),
                      IconButton(
                        tooltip: _hidePasswords ? 'Show passwords' : 'Hide passwords',
                        visualDensity: VisualDensity.compact,
                        onPressed: () => setState(() => _hidePasswords = !_hidePasswords),
                        icon: Icon(
                          _hidePasswords ? Icons.visibility_outlined : Icons.visibility_off_outlined,
                          size: 18,
                          color: AppColors.inkMuted,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 2),
                  const Text(
                    'Updating your password signs out all other devices automatically.',
                    style: TextStyle(fontSize: 12, color: AppColors.inkMuted),
                  ),
                  const SizedBox(height: 12),
                  TextField(
                    controller: _currentCtrl,
                    obscureText: _hidePasswords,
                    decoration: const InputDecoration(labelText: 'Current password'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _newCtrl,
                    obscureText: _hidePasswords,
                    decoration: const InputDecoration(labelText: 'New password (min 8 chars)'),
                  ),
                  const SizedBox(height: 10),
                  TextField(
                    controller: _confirmCtrl,
                    obscureText: _hidePasswords,
                    decoration: const InputDecoration(labelText: 'Confirm new password'),
                  ),
                  if (_pwToast != null) ...[
                    const SizedBox(height: 12),
                    FeedbackBanner(message: _pwToast!, isError: _pwErr),
                  ],
                  const SizedBox(height: 14),
                  FilledButton(
                    onPressed: _changing ? null : _submitPassword,
                    child: Text(_changing ? 'Updating...' : 'Update password'),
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
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Expanded(
                        child: Text('Active devices', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                      ),
                      if (otherCount > 0)
                        TextButton(
                          style: TextButton.styleFrom(visualDensity: VisualDensity.compact),
                          onPressed: _revokingAll ? null : _revokeAllOthers,
                          child: Text(
                            _revokingAll ? 'Signing out...' : 'Sign out others ($otherCount)',
                            style: const TextStyle(fontSize: 12, color: AppColors.expiredText),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  if (_loadingSessions)
                    const Padding(
                      padding: EdgeInsets.all(12),
                      child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                    )
                  else if (_sessionErr != null)
                    FeedbackBanner(message: _sessionErr!, isError: true)
                  else if (_sessions.isEmpty)
                    const Text('No active sessions.', style: TextStyle(fontSize: 13, color: AppColors.inkMuted))
                  else
                    for (var i = 0; i < _sessions.length; i++) ...[
                      if (i > 0) const Divider(height: 16, color: AppColors.border),
                      Row(
                        children: [
                          Icon(
                            _sessions[i].isCurrent ? Icons.smartphone : Icons.devices_outlined,
                            size: 18,
                            color: _sessions[i].isCurrent ? AppColors.accent : AppColors.inkMuted,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  _sessions[i].isCurrent ? 'This device' : 'Signed-in device',
                                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w500),
                                ),
                                Text(
                                  _formatTimestampIst(_sessions[i].createdAt),
                                  style: monoStyle(size: 11),
                                ),
                              ],
                            ),
                          ),
                          if (!_sessions[i].isCurrent)
                            TextButton(
                              onPressed: _revokingAll
                                  ? null
                                  : () async {
                                      try {
                                        await widget.repository.revokeSession(_sessions[i].id);
                                        await _loadSessions();
                                      } catch (e) {
                                        if (!context.mounted) return;
                                        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.toString())));
                                      }
                                    },
                              child: const Text('Revoke', style: TextStyle(color: AppColors.expiredText, fontSize: 12)),
                            ),
                        ],
                      ),
                    ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: widget.auth.busy ? null : () => widget.auth.logout(),
            icon: const Icon(Icons.logout, size: 18),
            label: const Text('Sign out'),
          ),
        ],
      ),
    );
  }
}
