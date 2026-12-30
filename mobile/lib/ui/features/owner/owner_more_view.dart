import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import '../../core/theme.dart';
import '../auth/auth_view_model.dart';

class OwnerMoreView extends StatelessWidget {
  const OwnerMoreView({super.key, required this.auth});
  final AuthViewModel auth;

  @override
  Widget build(BuildContext context) {
    final user = auth.user;
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Container(
                  width: 40,
                  height: 40,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: AppColors.accent.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    (user?.name.isNotEmpty == true ? user!.name[0] : 'O').toUpperCase(),
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w600,
                      color: AppColors.accent,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        user?.name ?? 'Owner',
                        style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w500),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${user?.role.label ?? "Owner"} · ${user?.gymName ?? ""}',
                        style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 16),
        Card(
          child: Column(
            children: [
              ListTile(
                leading: const Icon(Icons.bar_chart_outlined, size: 20, color: AppColors.inkSecondary),
                title: const Text('Reports & summary', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500)),
                subtitle: const Text('Cohort renewal rate, collections, Monday summary', style: TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                trailing: const Icon(Icons.chevron_right, size: 18, color: AppColors.inkMuted),
                onTap: () => context.push('/owner/reports'),
              ),
              const Divider(height: 1, color: AppColors.border),
              ListTile(
                leading: const Icon(Icons.chat_bubble_outline, size: 20, color: AppColors.inkSecondary),
                title: const Text('WhatsApp follow-ups', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500)),
                subtitle: const Text('One-tap Hinglish and English renewal queue', style: TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                trailing: const Icon(Icons.chevron_right, size: 18, color: AppColors.inkMuted),
                onTap: () => context.push('/owner/followups'),
              ),
              if (!auth.demo) ...[
                const Divider(height: 1, color: AppColors.border),
                ListTile(
                  leading: const Icon(Icons.security_outlined, size: 20, color: AppColors.inkSecondary),
                  title: const Text('Account & security', style: TextStyle(fontSize: 14, fontWeight: FontWeight.w500)),
                  subtitle: const Text('Change password and manage active devices', style: TextStyle(fontSize: 12, color: AppColors.inkMuted)),
                  trailing: const Icon(Icons.chevron_right, size: 18, color: AppColors.inkMuted),
                  onTap: () => context.push('/account'),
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
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('Connection', style: TextStyle(fontSize: 13, fontWeight: FontWeight.w500, color: AppColors.inkSecondary)),
                const SizedBox(height: 6),
                Text(auth.apiBaseUrl, style: monoStyle(size: 12, color: AppColors.ink)),
                const SizedBox(height: 14),
                OutlinedButton.icon(
                  onPressed: auth.busy ? null : () => auth.logout(),
                  icon: const Icon(Icons.logout, size: 18),
                  label: Text(auth.demo?'Switch role':'Sign out'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
