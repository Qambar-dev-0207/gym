import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import 'auth_view_model.dart';

const _showDemoAccounts = bool.fromEnvironment(
  'SHOW_DEMO_ACCOUNTS',
  defaultValue: !kReleaseMode,
);

class LoginView extends StatefulWidget {
  const LoginView({super.key, required this.auth});
  final AuthViewModel auth;

  @override
  State<LoginView> createState() => _LoginViewState();
}

class _LoginViewState extends State<LoginView> {
  final _idCtrl = TextEditingController(
    text: _showDemoAccounts ? 'owner@northlane.demo' : '',
  );
  final _pwCtrl = TextEditingController(
    text: _showDemoAccounts ? 'demo1234' : '',
  );
  late final TextEditingController _urlCtrl;
  bool _showServer = false;

  static const _demoAccounts = [
    (label: 'Owner, North Lane Gym', meta: 'Full desk and reports', email: 'owner@northlane.demo', dot: AppColors.active),
    (label: 'Reception, North Lane', meta: 'Check-in and leads', email: 'desk@northlane.demo', dot: AppColors.active),
    (label: 'Trainer, Vikram Yadav', meta: 'Badges and PT only', email: 'trainer@northlane.demo', dot: AppColors.inkSecondary),
    (label: 'Member, Aditi Verma', meta: 'Active QR, PT 4/12', email: 'aditi@northlane.demo', dot: AppColors.active),
    (label: 'Member, Faiz Ali', meta: 'Grace period QR', email: 'faiz@northlane.demo', dot: AppColors.grace),
    (label: 'Member, Zoya Khan', meta: 'Expired, locked QR', email: 'zoya@northlane.demo', dot: AppColors.expired),
    (label: 'Owner, Iron Peak Fitness', meta: 'Second gym tenant', email: 'owner@ironpeak.demo', dot: AppColors.inkSecondary),
  ];

  @override
  void initState() {
    super.initState();
    _urlCtrl = TextEditingController(text: widget.auth.apiBaseUrl);
  }

  @override
  void dispose() {
    _idCtrl.dispose();
    _pwCtrl.dispose();
    _urlCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit([String? email, String? password]) async {
    final id = email ?? _idCtrl.text.trim();
    final pw = password ?? _pwCtrl.text;
    if (id.isEmpty || pw.isEmpty) return;
    if (email != null) {
      _idCtrl.text = email;
      _pwCtrl.text = password ?? 'demo1234';
    }
    await widget.auth.login(id, pw);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: ListenableBuilder(
          listenable: widget.auth,
          builder: (context, _) {
            return SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 460),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          const Row(
                            children: [
                              BrandMark(),
                              SizedBox(width: 10),
                              Text(
                                'GYM / LKO',
                                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, color: AppColors.ink),
                              ),
                            ],
                          ),
                          TextButton(
                            onPressed: () => setState(() => _showServer = !_showServer),
                            child: Text(
                              _showServer ? 'Hide server' : 'Server URL',
                              style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 24),
                      if (_showServer) ...[
                        Card(
                          child: Padding(
                            padding: const EdgeInsets.all(16),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text('Backend API URL', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
                                const SizedBox(height: 4),
                                const Text(
                                  'Emulator: http://10.0.2.2:3000  ·  Wi-Fi phone: http://YOUR-PC-IP:3000',
                                  style: TextStyle(fontSize: 11, color: AppColors.inkMuted),
                                ),
                                const SizedBox(height: 10),
                                Row(
                                  children: [
                                    Expanded(
                                      child: TextField(
                                        controller: _urlCtrl,
                                        style: monoStyle(size: 13, color: AppColors.ink),
                                        decoration: const InputDecoration(hintText: 'http://192.168.1.12:3000'),
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    FilledButton(
                                      style: FilledButton.styleFrom(minimumSize: const Size(72, 44)),
                                      onPressed: () async {
                                        try {
                                          await widget.auth.setApiBaseUrl(_urlCtrl.text);
                                        } catch (error) {
                                          if (context.mounted) {
                                            ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(error.toString())));
                                          }
                                          return;
                                        }
                                        if (context.mounted) {
                                          ScaffoldMessenger.of(context).showSnackBar(
                                            const SnackBar(content: Text('Server URL saved')),
                                          );
                                        }
                                      },
                                      child: const Text('Save'),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                        ),
                        const SizedBox(height: 16),
                      ],
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(20),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text('Sign in', style: Theme.of(context).textTheme.headlineMedium),
                              const SizedBox(height: 4),
                              const Text(
                                'One app for owners, reception, trainers, and members',
                                style: TextStyle(fontSize: 14, color: AppColors.inkSecondary),
                              ),
                              const SizedBox(height: 20),
                              const Text('Email or phone', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
                              const SizedBox(height: 6),
                              TextField(
                                controller: _idCtrl,
                                keyboardType: TextInputType.emailAddress,
                                decoration: const InputDecoration(hintText: 'name@gym.in'),
                              ),
                              const SizedBox(height: 14),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  const Text('Password', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500)),
                                  TextButton(
                                    style: TextButton.styleFrom(
                                      padding: EdgeInsets.zero,
                                      minimumSize: const Size(0, 28),
                                      tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                    ),
                                    onPressed: () {
                                      showDialog<void>(
                                        context: context,
                                        builder: (_) => _ForgotPasswordDialog(
                                          auth: widget.auth,
                                          initialIdentifier: _idCtrl.text.trim(),
                                        ),
                                      );
                                    },
                                    child: const Text(
                                      'Forgot password?',
                                      style: TextStyle(fontSize: 12, color: AppColors.accent),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 6),
                              TextField(
                                controller: _pwCtrl,
                                obscureText: true,
                                onSubmitted: (_) => _submit(),
                              ),
                              if (widget.auth.error != null) ...[
                                const SizedBox(height: 14),
                                FeedbackBanner(message: widget.auth.error!, isError: true),
                              ],
                              const SizedBox(height: 18),
                              FilledButton(
                                onPressed: widget.auth.busy ? null : () => _submit(),
                                child: Text(widget.auth.busy ? 'Signing in' : 'Continue'),
                              ),
                            ],
                          ),
                        ),
                      ),
                      if (_showDemoAccounts) ...[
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
                                    const Text('Demo accounts', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w500)),
                                    Text('demo1234', style: monoStyle(size: 12)),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                for (var i = 0; i < _demoAccounts.length; i++) ...[
                                  if (i > 0) const Divider(height: 1, color: AppColors.border),
                                  InkWell(
                                    onTap: widget.auth.busy
                                        ? null
                                        : () => _submit(_demoAccounts[i].email, 'demo1234'),
                                    borderRadius: BorderRadius.circular(6),
                                    child: Padding(
                                      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
                                      child: Row(
                                        children: [
                                          Container(
                                            width: 6,
                                            height: 6,
                                            decoration: BoxDecoration(
                                              color: _demoAccounts[i].dot,
                                              shape: BoxShape.circle,
                                            ),
                                          ),
                                          const SizedBox(width: 10),
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  _demoAccounts[i].label,
                                                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
                                                ),
                                                Text(
                                                  _demoAccounts[i].meta,
                                                  style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
                                                ),
                                              ],
                                            ),
                                          ),
                                          const Icon(Icons.chevron_right, size: 18, color: AppColors.inkMuted),
                                        ],
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            );
          },
        ),
      ),
    );
  }
}

class _ForgotPasswordDialog extends StatefulWidget {
  const _ForgotPasswordDialog({required this.auth, required this.initialIdentifier});
  final AuthViewModel auth;
  final String initialIdentifier;

  @override
  State<_ForgotPasswordDialog> createState() => _ForgotPasswordDialogState();
}

class _ForgotPasswordDialogState extends State<_ForgotPasswordDialog> {
  late final TextEditingController _ctrl;
  String? _feedback;
  bool _isError = false;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _ctrl = TextEditingController(text: widget.initialIdentifier);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Forgot password'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Log a request and ask your gym owner or reception for a WhatsApp reset link (valid 1 hour).',
              style: TextStyle(fontSize: 13, color: AppColors.inkSecondary),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _ctrl,
              decoration: const InputDecoration(labelText: 'Email or 10-digit phone'),
            ),
            if (_feedback != null) ...[
              const SizedBox(height: 10),
              Text(
                _feedback!,
                style: TextStyle(fontSize: 12, color: _isError ? AppColors.expiredText : AppColors.activeText),
              ),
            ],
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Close')),
        FilledButton(
          onPressed: _busy
              ? null
              : () async {
                  if (_ctrl.text.trim().length < 3) {
                    setState(() {
                      _feedback = 'Enter your email or 10-digit phone number.';
                      _isError = true;
                    });
                    return;
                  }
                  setState(() {
                    _busy = true;
                    _feedback = null;
                  });
                  try {
                    final msg = await widget.auth.requestPasswordReset(_ctrl.text.trim());
                    if (mounted) {
                      setState(() {
                        _feedback = msg;
                        _isError = false;
                      });
                    }
                  } catch (e) {
                    if (mounted) {
                      setState(() {
                        _feedback = e.toString();
                        _isError = true;
                      });
                    }
                  } finally {
                    if (mounted) setState(() => _busy = false);
                  }
                },
          child: Text(_busy ? 'Sending...' : 'Request link'),
        ),
      ],
    );
  }
}
