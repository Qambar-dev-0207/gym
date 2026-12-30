import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gymlko_app/data/repositories/gym_repository.dart';
import 'package:gymlko_app/data/services/api_client.dart';
import 'package:gymlko_app/data/services/token_store.dart';
import 'package:gymlko_app/domain/models.dart';
import 'package:gymlko_app/ui/core/formatters.dart';
import 'package:gymlko_app/ui/core/theme.dart';
import 'package:gymlko_app/ui/features/auth/auth_view_model.dart';
import 'package:gymlko_app/ui/features/auth/login_view.dart';

class _FakeAuthViewModel extends AuthViewModel {
  _FakeAuthViewModel()
      : super(
          repository: GymRepository(
            apiClient: ApiClient(tokenStore: TokenStore()),
            tokenStore: TokenStore(),
          ),
        );

  @override
  bool get initializing => false;

  @override
  String get apiBaseUrl => 'http://10.0.2.2:3000';
}

void main() {
  group('Domain & formatters', () {
    test('UserRole maps API strings to home routes', () {
      expect(UserRole.fromApi('SUPER_ADMIN').homeRoute, '/admin');
      expect(UserRole.fromApi('OWNER').homeRoute, '/owner');
      expect(UserRole.fromApi('DESK').homeRoute, '/desk');
      expect(UserRole.fromApi('TRAINER').homeRoute, '/trainer');
      expect(UserRole.fromApi('MEMBER').homeRoute, '/member');
    });

    test('PassState parses known and unknown states safely', () {
      expect(PassState.fromApi('ACTIVE'), PassState.active);
      expect(PassState.fromApi('GRACE'), PassState.grace);
      expect(PassState.fromApi('PAUSED'), PassState.paused);
      expect(PassState.fromApi('NO_TERM'), PassState.noTerm);
      expect(PassState.fromApi('EXPIRED'), PassState.expired);
      expect(PassState.fromApi('UNKNOWN'), PassState.expired);
    });

    test('formatINR formats Indian currency grouping cleanly', () {
      expect(formatINR(150000), '₹1,500');
      expect(formatINR(34200000), '₹3,42,000');
      expect(formatINR(0), '₹0');
      expect(formatINR(-80000), '-₹800');
    });

    test('formatDateShort formats ISO dates', () {
      expect(formatDateShort('2026-08-15'), '15 Aug');
      expect(formatDateShort('2026-08-15', includeYear: true), '15 Aug 2026');
      expect(formatDateShort(null), '—');
    });
  });

  testWidgets('LoginView renders sign-in form and demo accounts', (tester) async {
    final auth = _FakeAuthViewModel();
    await tester.pumpWidget(
      MaterialApp(
        theme: buildAppTheme(),
        home: LoginView(auth: auth),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('GYM / LKO'), findsOneWidget);
    expect(find.text('Sign in'), findsOneWidget);
    expect(find.text('Continue'), findsOneWidget);
    expect(find.text('Owner, North Lane Gym'), findsOneWidget);
    expect(find.text('Member, Aditi Verma'), findsOneWidget);
  });
}
