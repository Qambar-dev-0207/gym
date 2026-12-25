import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:gymlko_app/data/repositories/demo_repository.dart';
import 'package:gymlko_app/main.dart';
import 'package:gymlko_app/ui/features/auth/auth_view_model.dart';
import 'package:qr_flutter/qr_flutter.dart';

void main() {
  late DemoRepository repo;
  late DateTime now;
  String? saved;
  DemoRepository make() => DemoRepository(
    clock: () => now,
    read: () async => saved,
    write: (v) async {
      saved = v;
    },
  );
  Future<void> open(String who) async {
    await repo.login(identifier: who, password: '');
  }

  setUp(() async {
    saved = null;
    now = DateTime.utc(2026, 8, 12, 6);
    repo = make();
    await repo.init();
  });
  test('entry by QR, re-entry, locks and local midnight', () async {
    await open('aditi');
    final qr = (await repo.getMemberPass()).passToken;
    expect(qr, 'LKO-DEMO-aditi');
    await open('desk');
    expect((await repo.checkIn(passToken: qr))['status'], 'ADMITTED');
    expect(
      (await repo.checkIn(memberId: 'aditi'))['status'],
      'ALREADY_CHECKED_IN',
    );
    expect((await repo.checkIn(memberId: 'riya'))['status'], 'PAUSED');
    expect((await repo.checkIn(memberId: 'zoya'))['status'], 'LOCKED');
    expect((await repo.checkIn(memberId: 'faiz'))['status'], 'GRACE_ADMITTED');
    expect((await repo.getGymSnapshot()).visitsToday, 4);
    await expectLater(repo.checkIn(passToken: 'invalid'), throwsA(anything));
    now = DateTime.utc(2026, 8, 12, 18, 30);
    expect((await repo.checkIn(passToken: qr))['status'], 'ADMITTED');
  });
  test('early and late renewals, settle arrears, persist and reset', () async {
    await open('owner');
    final start = (await repo.getGymSnapshot()).collectedTodayPaise;
    expect(
      (await repo.renewMember(
        memberId: 'aditi',
        planId: 'monthly',
        paidNowRupees: 1500,
        method: 'CASH',
      ))['endDate'],
      '2026-09-14',
    );
    await open('zoya');
    expect((await repo.getMemberPass()).passToken, null);
    await repo.checkout(150000);
    expect((await repo.getMemberPass()).endDate, '2026-09-10');
    expect((await repo.getMemberPass()).passToken, isNotNull);
    await open('kabir');
    final old = (await repo.getMemberPass()).endDate;
    await repo.checkout(50000);
    expect((await repo.getMemberPass()).endDate, old);
    repo = make();
    await repo.init();
    await open('owner');
    final snap = await repo.getGymSnapshot();
    expect(snap.collectedTodayPaise, start + 350000);
    expect(snap.duesTotalPaise, 30000);
    expect((await repo.getReport()).renewedCount, 1);
    await repo.reset();
    await open('owner');
    expect((await repo.getGymSnapshot()).collectedTodayPaise, start);
  });
  test('registration, consent, leads, PT, diet and pause', () async {
    await open('owner');
    await repo.addMember(
      fullName: 'New Person',
      phone: '0000009999',
      paidNowRupees: 300,
      method: 'CASH',
    );
    final id = repo.members.first.id;
    await expectLater(
      repo.addMember(
        fullName: 'Repeated',
        phone: '0000009999',
        paidNowRupees: 0,
        method: 'CASH',
      ),
      throwsA(anything),
    );
    await expectLater(
      repo.logWhatsAppMessage(
        memberId: id,
        purpose: 'EXPIRY',
        body: 'Reminder',
      ),
      throwsA(anything),
    );
    await repo.assignPtPack(
      memberId: id,
      packName: 'Training',
      totalSessions: 5,
      priceRupees: 3200,
      method: 'CASH',
    );
    await open(id);
    final m = await repo.getMemberPass();
    expect(m.fullName, 'New Person');
    expect(m.duePaise, 120000);
    await repo.updateMemberPreferences({'consentTrainer': true});
    await open('trainer');
    final trainer = await repo.getTrainerSnapshot();
    final p = trainer.members.firstWhere((m) => m.id == id).activePt!;
    expect((await repo.logPtSession(p.id))['remainingSessions'], 4);
    await repo.publishDietPlan(
      memberId: id,
      title: 'Meal update',
      content: 'Week 3',
    );
    await open(id);
    expect((await repo.getMemberPass()).dietPlans.first.title, 'Meal update');
    expect(repo.inbox, isNotEmpty);
    await open('owner');
    await repo.togglePause(memberId: id, currentlyPaused: false);
    now = now.add(const Duration(days: 4));
    await repo.togglePause(memberId: id, currentlyPaused: true);
    await repo.convertLead(
      leadId: 'l1',
      planId: 'quarter',
      paidNowRupees: 3800,
      method: 'CASH',
    );
    expect((await repo.getReport()).leadConverted, 1);
    await open(id);
    expect((await repo.getMemberPass()).endDate, '2026-09-14');
  });
  test(
    'Offers honor opt-outs and expiry notices clear after renewal',
    () async {
      await open('zoya');
      await repo.updateMemberPreferences({'consentOffers': false});
      await open('owner');
      expect(await repo.offer('Members day'), 1);
      expect(await repo.offer('Second offer'), 0);
      await open('zoya');
      expect(repo.inbox, isEmpty);
      await open('aditi');
      expect(repo.inbox.length, 2);
      await repo.checkout(150000);
      expect(repo.inbox.single, contains('Members day'));
    },
  );
  test('Lead notes, duplicate conversion and grace deadline', () async {
    await open('owner');
    await repo.addLead(
      fullName: 'Test Client',
      phone: '0000003333',
      source: 'GOOGLE',
      interest: 'GYM',
      notes: 'Morning trial',
    );
    final lead = (await repo.getLeads()).leads.first;
    expect(lead.notes, 'Morning trial');
    Future<void> convert() async {
      await repo.convertLead(
        leadId: lead.id,
        planId: 'monthly',
        paidNowRupees: 1500,
        method: 'CASH',
      );
    }

    await convert();
    await expectLater(convert(), throwsA(anything));
    expect((await repo.getGymSnapshot()).total, 9);
    await repo.grantGraceOverride(memberId: 'zoya', days: 3, reason: 'Demo');
    expect((await repo.checkIn(memberId: 'zoya'))['status'], 'GRACE_ADMITTED');
  });
  for (final width in [320.0, 390.0]) {
    testWidgets('owner, reception, trainer and member at $width', (t) async {
      t.view.physicalSize = Size(width, 800);
      t.view.devicePixelRatio = 1;
      addTearDown(t.view.resetPhysicalSize);
      addTearDown(t.view.resetDevicePixelRatio);
      final auth = AuthViewModel(repository: repo)..bootstrap();
      await t.pumpWidget(GymLkoApp(auth: auth, repository: repo));
      await t.pumpAndSettle();
      Future<void> tap(String text) async {
        final target = find.text(text).last;
        await t.ensureVisible(target);
        await t.pumpAndSettle();
        await t.tap(target);
        await t.pumpAndSettle();
      }

      Future<void> backHome() async {
        await t.tap(find.byTooltip('Switch role'));
        await t.pumpAndSettle();
        expect(find.text('Owner'), findsOneWidget);
      }

      await tap('Owner');
      expect(find.text('Active'), findsWidgets);
      await tap('Check-in');
      await tap('Leads');
      await tap('More');
      await tap('Reports & summary');
      await t.pageBack();
      await t.pumpAndSettle();
      await tap('WhatsApp follow-ups');
      await t.pageBack();
      await t.pumpAndSettle();
      await tap('Desk');
      await tap('Aditi Verma');
      await tap('Renew membership');
      await tap('Confirm demo');
      await backHome();
      await tap('Reception');
      await backHome();
      await tap('Trainer');
      await tap('Aditi Verma');
      await tap('Log 1 session');
      await backHome();
      await tap('Member');
      await tap('Zoya Khan');
      expect(find.text('QR pass locked'), findsOneWidget);
      await tap('Renew pass • Demo');
      await tap('Confirm demo');
      expect((await repo.getMemberPass()).passToken, isNotNull);
      expect(
        find.byType(QrImageView),
        findsOneWidget,
        reason: t
            .widgetList<Text>(find.byType(Text))
            .map((v) => v.data)
            .join('/'),
      );
      await backHome();
    });
  }
}
