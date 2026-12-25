import 'package:flutter/material.dart';
import '../../../data/repositories/demo_repository.dart';
import '../../core/theme.dart';
import '../../core/widgets.dart';
import 'auth_view_model.dart';

class DemoHome extends StatefulWidget {
  const DemoHome({super.key, required this.auth, required this.repo});
  final AuthViewModel auth;
  final DemoRepository repo;
  @override
  State<DemoHome> createState() => _DemoHomeState();
}

class _DemoHomeState extends State<DemoHome> {
  bool resetting = false;
  String? error;
  void open(String id) {
    if (!widget.auth.busy && !resetting) widget.auth.login(id, '');
  }

  Future<void> reset() async {
    final yes = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Reset this demo?'),
        content: const Text(
          'Replace all changes on this phone with fresh sample members, visits, leads and payments.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c),
            child: const Text('Cancel'),
          ),
          TextButton(
            onPressed: () => Navigator.pop(c, true),
            child: const Text('Reset demo'),
          ),
        ],
      ),
    );
    if (yes != true || !mounted) return;
    setState(() => resetting = true);
    try {
      await widget.repo.reset();
      error = null;
    } catch (e) {
      error = e.toString();
    }
    if (mounted) setState(() => resetting = false);
  }

  Future<void> members() async {
    final selected = await showModalBottomSheet<String>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (c) => SizedBox(
        height: MediaQuery.sizeOf(c).height * .76,
        child: Column(
          children: [
            const SheetHandle(),
            const ListTile(
              title: Text(
                'Open a member pass',
                style: TextStyle(fontSize: 20, fontWeight: FontWeight.bold),
              ),
              subtitle: Text('Includes members you add at the desk.'),
            ),
            Expanded(
              child: ListView(
                children: [
                  for (final m in widget.repo.members)
                    ListTile(
                      onTap: () => Navigator.pop(c, m.id),
                      leading: const Icon(Icons.qr_code_rounded),
                      title: Text(m.name),
                      subtitle: Text(m.status),
                      trailing: const Icon(Icons.chevron_right),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
    if (mounted && selected != null) open(selected);
  }

  Widget role(
    String title,
    String meta,
    IconData icon,
    VoidCallback onTap, {
    bool primary = false,
  }) {
    final ink = primary ? Colors.white : AppColors.ink;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Material(
        color: primary ? const Color(0xff103e34) : Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: AppColors.border),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  width: 44,
                  height: 44,
                  decoration: BoxDecoration(
                    color: primary
                        ? const Color(0xffc4f582)
                        : const Color(0xffe6f4ec),
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Icon(icon, color: AppColors.accent),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.w600,
                          color: ink,
                        ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        meta,
                        style: TextStyle(
                          fontSize: 13,
                          color: primary
                              ? const Color(0xffcfe6da)
                              : AppColors.inkSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
                Icon(Icons.chevron_right, color: ink, size: 20),
              ],
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: const Color(0xfff4f7f4),
    body: SafeArea(
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 520),
          child: ListenableBuilder(
            listenable: widget.auth,
            builder: (_, _) => ListView(
              padding: const EdgeInsets.fromLTRB(20, 22, 20, 24),
              children: [
                Row(
                  children: [
                    const BrandMark(),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        alignment: Alignment.centerLeft,
                        child: Text(
                          'GYM / LKO',
                          style: TextStyle(
                            fontSize: 16,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 6,
                      ),
                      decoration: BoxDecoration(
                        color: const Color(0xffe0efe5),
                        borderRadius: BorderRadius.circular(24),
                      ),
                      child: const Text(
                        'OFFLINE DEMO',
                        style: TextStyle(
                          color: AppColors.accent,
                          fontSize: 11,
                          letterSpacing: 1,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 32),
                const Text(
                  'North Lane Gym',
                  style: TextStyle(
                    fontWeight: FontWeight.w700,
                    fontSize: 30,
                    letterSpacing: -1,
                  ),
                ),
                const Text(
                  'Gomti Nagar, Lucknow',
                  style: TextStyle(color: AppColors.inkSecondary),
                ),
                const SizedBox(height: 24),
                if (widget.auth.busy || resetting)
                  const LinearProgressIndicator(),
                if (error != null || widget.auth.error != null)
                  FeedbackBanner(
                    message: error ?? widget.auth.error!,
                    isError: true,
                  ),
                if (widget.repo.ready) ...[
                  role(
                    'Owner',
                    'Renewals, payments & reports',
                    Icons.space_dashboard_outlined,
                    () => open('owner'),
                    primary: true,
                  ),
                  role(
                    'Member',
                    'QR pass, visits & renewals',
                    Icons.qr_code_2_rounded,
                    members,
                  ),
                  role(
                    'Reception',
                    'Scan a pass or follow up a lead',
                    Icons.qr_code_scanner,
                    () => open('desk'),
                  ),
                  role(
                    'Trainer',
                    'PT sessions & diet plans',
                    Icons.fitness_center,
                    () => open('trainer'),
                  ),
                ],
                const SizedBox(height: 6),
                const Text(
                  'Use fictional details only. Changes stay on this phone. Payments and messages are simulated.',
                  style: TextStyle(
                    fontSize: 13,
                    height: 1.5,
                    color: AppColors.inkSecondary,
                  ),
                ),
                const SizedBox(height: 8),
                TextButton.icon(
                  onPressed: resetting ? null : reset,
                  icon: const Icon(Icons.restart_alt),
                  label: const Text('Reset demo'),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}
