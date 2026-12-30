import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'data/repositories/gym_repository.dart';
import 'data/repositories/demo_repository.dart';
import 'ui/features/auth/demo_home.dart';
import 'data/services/api_client.dart';
import 'data/services/token_store.dart';
import 'domain/models.dart';
import 'ui/core/theme.dart';
import 'ui/core/widgets.dart';
import 'ui/features/auth/account_security_view.dart';
import 'ui/features/auth/auth_view_model.dart';
import 'ui/features/auth/login_view.dart';
import 'ui/features/desk/check_in_view.dart';
import 'ui/features/member/member_pass_view.dart';
import 'ui/features/owner/follow_ups_view.dart';
import 'ui/features/owner/owner_desk_view.dart';
import 'ui/features/owner/owner_leads_view.dart';
import 'ui/features/owner/owner_more_view.dart';
import 'ui/features/owner/owner_reports_view.dart';
import 'ui/features/trainer/trainer_view.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final tokenStore = TokenStore();
  final apiClient = ApiClient(tokenStore: tokenStore);
  final GymRepository repository = const bool.fromEnvironment('PITCH_DEMO') ? DemoRepository() : GymRepository(apiClient: apiClient, tokenStore: tokenStore);
  final auth = AuthViewModel(repository: repository)..bootstrap();
  runApp(GymLkoApp(auth: auth, repository: repository));
}

class GymLkoApp extends StatefulWidget {
  const GymLkoApp({super.key, required this.auth, required this.repository});
  final AuthViewModel auth;
  final GymRepository repository;

  @override
  State<GymLkoApp> createState() => _GymLkoAppState();
}

class _GymLkoAppState extends State<GymLkoApp> {
  late final GoRouter _router;

  @override
  void initState() {
    super.initState();
    _router = buildAppRouter(auth: widget.auth, repository: widget.repository);
  }

  @override
  void dispose() {
    _router.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      title: 'GYM / LKO',
      debugShowCheckedModeBanner: false,
      theme: buildAppTheme(),
      routerConfig: _router,
    );
  }
}

GoRouter buildAppRouter({
  required AuthViewModel auth,
  required GymRepository repository,
}) {
  return GoRouter(
    initialLocation: '/splash',
    refreshListenable: auth,
    redirect: (context, state) {
      final loc = state.matchedLocation;

      if (auth.initializing) {
        return loc == '/splash' ? null : '/splash';
      }

      final user = auth.user;
      if (user == null) {
        return loc == '/login' ? null : '/login';
      }

      final home = user.role == UserRole.superAdmin ? '/admin-web' : user.role.homeRoute;
      if (loc == '/splash' || loc == '/login' || loc == '/') {
        return home;
      }

      if (user.role == UserRole.superAdmin && loc != '/admin-web') return '/admin-web';
      if (loc.startsWith('/owner') && user.role != UserRole.owner) return home;
      if (loc.startsWith('/desk') && user.role != UserRole.desk) return home;
      if (loc.startsWith('/trainer') && user.role != UserRole.trainer) return home;
      if (loc.startsWith('/member') && user.role != UserRole.member) return home;

      return null;
    },
    routes: [
      GoRoute(
        path: '/splash',
        builder: (context, state) => const _SplashScreen(),
      ),
      GoRoute(
        path: '/login',
        builder: (context, state) => repository is DemoRepository ? DemoHome(auth:auth, repo:repository) : LoginView(auth: auth),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => _RoleShellScaffold(
          auth: auth,
          navigationShell: shell,
          destinations: const [
            NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard), label: 'Desk'),
            NavigationDestination(icon: Icon(Icons.qr_code_scanner_outlined), selectedIcon: Icon(Icons.qr_code_scanner), label: 'Check-in'),
            NavigationDestination(icon: Icon(Icons.person_add_alt_outlined), selectedIcon: Icon(Icons.person_add_alt_1), label: 'Leads'),
            NavigationDestination(icon: Icon(Icons.more_horiz), selectedIcon: Icon(Icons.more_horiz), label: 'More'),
          ],
        ),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/owner',
                builder: (context, state) => OwnerDeskView(repository: repository),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/owner/checkin',
                builder: (context, state) => CheckInView(repository: repository),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/owner/leads',
                builder: (context, state) => OwnerLeadsView(
                  repository: repository,
                  gymName: auth.user?.gymName ?? 'Gym',
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/owner/more',
                builder: (context, state) => OwnerMoreView(auth: auth),
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        path: '/owner/reports',
        builder: (context, state) => Scaffold(
          appBar: AppBar(title: const Text('Reports & summary', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500))),
          body: OwnerReportsView(repository: repository),
        ),
      ),
      GoRoute(
        path: '/owner/followups',
        builder: (context, state) => Scaffold(
          appBar: AppBar(title: const Text('WhatsApp follow-ups', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500))),
          body: FollowUpsView(repository: repository),
        ),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, shell) => _RoleShellScaffold(
          auth: auth,
          navigationShell: shell,
          destinations: const [
            NavigationDestination(icon: Icon(Icons.qr_code_scanner_outlined), selectedIcon: Icon(Icons.qr_code_scanner), label: 'Check-in'),
            NavigationDestination(icon: Icon(Icons.person_add_alt_outlined), selectedIcon: Icon(Icons.person_add_alt_1), label: 'Leads'),
            NavigationDestination(icon: Icon(Icons.chat_bubble_outline), selectedIcon: Icon(Icons.chat_bubble), label: 'Follow-ups'),
          ],
        ),
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/desk',
                builder: (context, state) => CheckInView(repository: repository),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/desk/leads',
                builder: (context, state) => OwnerLeadsView(
                  repository: repository,
                  gymName: auth.user?.gymName ?? 'Gym',
                ),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/desk/followups',
                builder: (context, state) => FollowUpsView(repository: repository),
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        path: '/trainer',
        builder: (context, state) => Scaffold(
          appBar: _buildRoleAppBar(auth, showAccount: true),
          body: TrainerView(repository: repository),
        ),
      ),
      GoRoute(
        path: '/admin-web',
        builder: (context, state) => Scaffold(
          appBar: _buildRoleAppBar(auth),
          body: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 380),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.admin_panel_settings_outlined, size: 32, color: AppColors.accent),
                        const SizedBox(height: 12),
                        Text('Super-Admin uses the web console', style: Theme.of(context).textTheme.titleMedium, textAlign: TextAlign.center),
                        const SizedBox(height: 6),
                        const Text(
                          'Open /admin in a desktop or mobile browser to onboard gyms and manage subscriptions.',
                          style: TextStyle(fontSize: 13, color: AppColors.inkSecondary),
                          textAlign: TextAlign.center,
                        ),
                        const SizedBox(height: 16),
                        OutlinedButton.icon(
                          onPressed: () => auth.logout(),
                          icon: const Icon(Icons.logout, size: 18),
                          label: const Text('Sign out'),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
      GoRoute(
        path: '/account',
        builder: (context, state) => Scaffold(
          appBar: AppBar(title: const Text('Account & security', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w500))),
          body: AccountSecurityView(auth: auth, repository: repository),
        ),
      ),
      GoRoute(
        path: '/member',
        builder: (context, state) => Scaffold(
          appBar: _buildRoleAppBar(auth, showAccount: true),
          body: MemberPassView(repository: repository),
        ),
      ),
    ],
  );
}

PreferredSizeWidget _buildRoleAppBar(AuthViewModel auth, {bool showAccount = false}) {
  final user = auth.user;
  return AppBar(
    title: Row(
      children: [
        const BrandMark(),
        const SizedBox(width: 10),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                user?.gymName.isNotEmpty == true ? user!.gymName : 'GYM / LKO',
                style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: AppColors.ink),
                overflow: TextOverflow.ellipsis,
              ),
              Text(
                user != null ? '${auth.demo ? 'Demo  /  ' : ''}${user.role.label} · ${user.name}' : '',
                style: const TextStyle(fontSize: 11, color: AppColors.inkMuted),
                overflow: TextOverflow.ellipsis,
              ),
            ],
          ),
        ),
      ],
    ),
    actions: [
      if (showAccount && !auth.demo)
        Builder(
          builder: (ctx) => IconButton(
            tooltip: 'Account & security',
            onPressed: () => ctx.push('/account'),
            icon: const Icon(Icons.manage_accounts_outlined, size: 20, color: AppColors.inkSecondary),
          ),
        ),
      IconButton(
        tooltip: auth.demo ? 'Switch role' : 'Sign out',
        onPressed: auth.busy ? null : () => auth.logout(),
        icon: Icon(auth.demo ? Icons.switch_account_outlined : Icons.logout, size: 20, color: AppColors.inkSecondary),
      ),
    ],
  );
}

class _RoleShellScaffold extends StatelessWidget {
  const _RoleShellScaffold({
    required this.auth,
    required this.navigationShell,
    required this.destinations,
  });

  final AuthViewModel auth;
  final StatefulNavigationShell navigationShell;
  final List<NavigationDestination> destinations;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: _buildRoleAppBar(auth, showAccount: auth.user?.role == UserRole.desk),
      body: navigationShell,
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: AppColors.border)),
        ),
        child: NavigationBar(
          selectedIndex: navigationShell.currentIndex,
          destinations: destinations,
          onDestinationSelected: (index) => navigationShell.goBranch(
            index,
            initialLocation: index == navigationShell.currentIndex,
          ),
        ),
      ),
    );
  }
}

class _SplashScreen extends StatelessWidget {
  const _SplashScreen();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            BrandMark(),
            SizedBox(height: 12),
            Text('GYM / LKO', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: AppColors.ink)),
            SizedBox(height: 16),
            SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)),
          ],
        ),
      ),
    );
  }
}
