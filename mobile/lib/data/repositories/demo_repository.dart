import 'dart:convert';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../../domain/models.dart';
import '../../ui/core/formatters.dart';
import 'gym_repository.dart';

typedef RowData = Map<String, dynamic>;

/// A single device is the entire gym in the standalone presentation build.
/// No API credentials, customer contacts, or network calls are used.
class DemoRepository implements GymRepository {
  DemoRepository({DateTime Function()? clock, this.read, this.write})
    : clock = clock ?? DateTime.now;
  final DateTime Function() clock;
  final Future<String?> Function()? read;
  final Future<void> Function(String)? write;
  static const _storage = FlutterSecureStorage();
  static const _key = 'gym_demo_ledger_v1';
  static const gym = 'North Lane Gym';
  static const plans = [
    {
      'id': 'monthly',
      'name': '30 days',
      'durationDays': 30,
      'pricePaise': 150000,
    },
    {
      'id': 'quarter',
      'name': '90 days',
      'durationDays': 90,
      'pricePaise': 380000,
    },
    {
      'id': 'year',
      'name': '365 days',
      'durationDays': 365,
      'pricePaise': 1250000,
    },
  ];
  static const _staff = {
    'owner': 'Aryan Kapoor',
    'desk': 'Nisha Rao',
    'trainer': 'Vikram Yadav',
  };
  RowData _db = {};
  bool get ready => _db.containsKey('people');
  String? _identity;
  bool _writing = false;

  @override
  String get baseUrl => 'Offline demo • Saved on this phone';
  @override
  Future<void> updateBaseUrl(String url) async =>
      throw StateError('Offline demo');
  DateTime get _day {
    final d = clock().toUtc().add(const Duration(hours: 5, minutes: 30));
    return DateTime.utc(d.year, d.month, d.day);
  }

  String _date([int offset = 0]) =>
      _day.add(Duration(days: offset)).toIso8601String().substring(0, 10);
  int _offset(String date) =>
      DateTime.parse('${date}T00:00:00Z').difference(_day).inDays;
  List<RowData> _rows(String key) => (_db[key] as List).cast<RowData>();
  List<RowData> get _people => _rows('people');
  List<RowData> get _receipts => _rows('receipts');
  List<RowData> get _leads => _rows('leads');
  RowData _person(String id) => _people.firstWhere(
    (p) => p['id'] == id,
    orElse: () => throw 'Member not found.',
  );
  List<({String id, String name, String status})> get members => [
    for (final m in _people)
      (
        id: m['id'] as String,
        name: m['fullName'] as String,
        status: _pass(m)['label'] as String,
      ),
  ];
  String _next() => 'd${_db['seq']++}';
  String _newName(String raw) => raw.trim().replaceAll(RegExp(r'\s+'), ' ');
  String _phone(String raw) {
    final digits = raw
        .replaceAll(RegExp(r'[\s-]'), '')
        .replaceFirst(RegExp(r'^\+91'), '');
    if (!RegExp(r'^[0-9]{10}$').hasMatch(digits)) {
      throw 'Enter a 10-digit number.';
    }
    return digits;
  }

  RowData _make(
    String id,
    String name,
    String phone,
    int end, {
    int due = 0,
    List<int> visits = const [],
    bool assigned = false,
  }) => <String, dynamic>{
    'id': id,
    'fullName': name,
    'phone': phone,
    'phoneLast4': phone.substring(6),
    'passToken': 'LKO-DEMO-$id',
    'end': _date(end),
    'plan': 'monthly',
    'grace': 3,
    'due': due,
    'bill': 'b-$id',
    'preferredLang': 'en',
    'consentService': false,
    'consentOffers': false,
    'consentTrainer': false,
    'visits': visits.map(_date).toList(),
    'diet': <RowData>[],
    'assigned': assigned,
  };
  RowData _initial() {
    final people = [
      _make(
          'aditi',
          'Aditi Verma',
          '0000004821',
          3,
          visits: [-10, -8, -7, -5, -3, -1],
          assigned: true,
        )
        ..['activePt'] = <String, dynamic>{
          'id': 'pt1',
          'packName': 'Strength coaching',
          'totalSessions': 12,
          'remainingSessions': 4,
        }
        ..['consentTrainer'] = true
        ..['consentOffers'] = true
        ..['diet'] = [
          <String, dynamic>{
            'id': 'diet1',
            'title': 'Week 2 • Sample menu',
            'content':
                'Breakfast • Poha and curd\nLunch • Dal, roti and vegetables\nDinner • Rice and paneer',
            'publishedDate': _date(-2),
          },
        ],
      _make(
        'kabir',
        'Kabir Singh',
        '0000008721',
        18,
        due: 50000,
        visits: [-6, -2],
        assigned: true,
      ),
      _make('zoya', 'Zoya Khan', '0000004498', -8, visits: [-12, -10])
        ..['consentOffers'] = true,
      _make('faiz', 'Faiz Ali', '0000001909', -1, visits: [-4, -2])
        ..['preferredLang'] = 'hi',
      _make('riya', 'Riya Gupta', '0000003045', 16)..['paused'] = _date(-2),
      _make('dev', 'Dev Sharma', '0000008821', 12, visits: [-13]),
      _make(
        'meera',
        'Meera Roy',
        '0000001080',
        29,
        visits: [0],
        assigned: true,
      ),
      _make('anuj', 'Anuj Sen', '0000007401', 25, due: 30000, visits: [-2, 0]),
    ];
    for (final m in people) {
      m['consentService'] = m['id'] != 'anuj';
    }
    return {
      'seq': 101,
      'people': people,
      'leads': [
        {
          'id': 'l1',
          'fullName': 'Rahul Patel',
          'phone': '0000001111',
          'source': 'WALK_IN',
          'interest': 'GYM',
          'status': 'TRIAL_DONE',
          'nextFollowUpDate': _date(),
          'date': _date(-2),
        },
        {
          'id': 'l2',
          'fullName': 'Neha Sinha',
          'phone': '0000002222',
          'source': 'REFERRAL',
          'interest': 'PT',
          'status': 'NEW',
          'date': _date(-1),
        },
      ],
      'receipts': [
        for (final (i, offset, amount) in [
          (6, 0, 150000),
          (7, -4, 120000),
          (1, -11, 100000),
          (0, -26, 150000),
        ])
          {
            'id': 's$i',
            'receiptNumber': 90 + i,
            'memberId': people[i]['id'],
            'memberName': people[i]['fullName'],
            'kind': 'JOIN',
            'amountPaise': amount,
            'localDate': _date(offset),
            'method': i.isEven ? 'CASH' : 'DIRECT_UPI',
          },
      ],
      'messages': [],
      'renewals': [],
    };
  }

  @override
  Future<void> init() async {
    final raw = await (read?.call() ?? _storage.read(key: _key));
    if (raw == null) {
      await reset();
    } else {
      _db = jsonDecode(raw) as RowData;
    }
  }

  Future<void> reset() async {
    await _change(() {
      _db = jsonDecode(jsonEncode(_initial())) as RowData;
    });
    _identity = null;
  }

  Future<T> _change<T>(T Function() op) async {
    if (_writing) throw 'Saving the previous action. Please wait.';
    _writing = true;
    final before = jsonEncode(_db);
    try {
      final result = op();
      final encoded = jsonEncode(_db);
      await (write?.call(encoded) ?? _storage.write(key: _key, value: encoded));
      return result;
    } catch (_) {
      _db = jsonDecode(before) as RowData;
      rethrow;
    } finally {
      _writing = false;
    }
  }

  @override
  Future<SessionUser?> restoreSession() async => null;
  @override
  Future<SessionUser> login({
    required String identifier,
    required String password,
  }) async {
    final isStaff = _staff.containsKey(identifier);
    final name = isStaff
        ? _staff[identifier]!
        : _person(identifier)['fullName'] as String;
    _identity = identifier;
    return SessionUser(
      userId: identifier,
      gymId: 'north',
      gymName: gym,
      gymSlug: 'north-lane',
      gymGraceDays: 3,
      gymUpiId: '',
      role: isStaff ? UserRole.values.byName(identifier) : UserRole.member,
      name: name,
      phone: '',
      memberId: isStaff ? null : identifier,
    );
  }

  @override
  Future<void> logout() async {
    _identity = null;
  }

  void _require(List<String> ids) {
    if (!ids.contains(_identity)) throw 'Switch to the right demo role.';
  }

  RowData _pass(RowData m) {
    final days = _offset(m['end']);
    final grace = m['grace'] as int;
    final state = m['paused'] != null
        ? 'PAUSED'
        : days >= 0
        ? 'ACTIVE'
        : days >= -grace
        ? 'GRACE'
        : 'EXPIRED';
    return {
      'state': state,
      'label': PassState.fromApi(state).shortLabel,
      'canEnter': state == 'ACTIVE' || state == 'GRACE',
      'isExpiringSoon': state == 'ACTIVE' && days <= 7,
      'graceDeadline': _date(days + grace),
      'graceDay': state == 'GRACE' ? -days : null,
      'totalGraceDays': grace,
    };
  }

  RowData _plan(String? id) => plans.firstWhere(
    (p) => p['id'] == (id ?? 'monthly'),
    orElse: () => throw 'Choose a valid plan.',
  );
  RowData _profile(RowData m) {
    final visits = (m['visits'] as List).cast<String>();
    final pass = _pass(m);
    return {
      ...m,
      'pass': pass,
      'currentTerm': {
        'endDate': m['end'],
        'planNameSnapshot': _plan(m['plan'])['name'],
      },
      'duePaise': m['due'],
      'openBills': [
        if (m['due'] > 0)
          {
            'id': m['bill'],
            'description': 'Membership balance',
            'remainingPaise': m['due'],
            'dueDate': m['dueDate'] ?? _date(),
          },
      ],
      'visitedToday': visits.contains(_date()),
      'lastVisitDate': visits.lastOrNull,
      'visitsThisMonth': visits
          .where((s) => s.startsWith(_date().substring(0, 7)))
          .length,
    };
  }

  @override
  Future<GymSnapshot> getGymSnapshot() async {
    _require(['owner', 'desk']);
    final rows = _people.map(_profile).toList();
    final receipts = _receipts.where((r) => r['localDate'] == _date()).toList();
    int count(String state) =>
        rows.where((r) => r['pass']['state'] == state).length;
    return GymSnapshot.fromJson({
      'today': _date(),
      'gym': {'name': gym, 'locality': 'Gomti Nagar'},
      'metrics': {
        'total': rows.length,
        'active': count('ACTIVE'),
        'grace': count('GRACE'),
        'expired': count('EXPIRED'),
        'expiringSoon': rows.where((m) => m['pass']['isExpiringSoon']).length,
        'duesTotalPaise': _sum(rows, 'due'),
        'duesCount': rows.where((m) => m['due'] > 0).length,
        'visitsToday': rows.where((r) => r['visitedToday']).length,
        'collectedTodayPaise': _sum(receipts, 'amountPaise'),
      },
      'members': rows,
      'plans': plans,
      'staff': [
        {'id': 'trainer', 'role': 'TRAINER', 'name': _staff['trainer']},
      ],
      'todayReceipts': receipts,
    });
  }

  int _sum(Iterable<RowData> rows, String key) =>
      rows.fold<int>(0, (n, r) => n + (r[key] as int));
  @override
  Future<TrainerSnapshot> getTrainerSnapshot() async {
    _require(['trainer']);
    return TrainerSnapshot.fromJson({
      'today': _date(),
      'gymName': gym,
      'members': [
        for (final m in _people.where((m) => m['assigned']))
          {
            ...m,
            'passState': _pass(m)['state'],
            'passLabel': _pass(m)['label'],
            'visitedToday': m['visits'].contains(_date()),
            'latestDiet': (m['diet'] as List).firstOrNull,
          },
      ],
    });
  }

  @override
  Future<MemberPassData> getMemberPass() async {
    final m = _person(_identity!);
    final view = _profile(m);
    return MemberPassData.fromJson({
      ...view,
      'today': _date(),
      'gym': {'name': gym},
      'member': {
        ...m,
        'passToken': view['pass']['canEnter'] ? m['passToken'] : null,
      },
      'renewalPlan': _plan(m['plan']),
      'ptPackage': m['activePt'],
      'dietPlans': m['diet'],
      'calendar': [
        for (var i = 1; i <= _day.day; i++)
          {'day': i, 'visited': m['visits'].contains(_date(i - _day.day))},
      ],
      'receipts': _receipts.where((r) => r['memberId'] == _identity).toList(),
    });
  }

  @override
  Future<void> updateMemberPreferences(RowData patch) => _change(() {
    final m = _person(_identity!);
    for (final k in [
      'preferredLang',
      'consentOffers',
      'consentService',
      'consentTrainer',
    ]) {
      if (patch.containsKey(k)) m[k] = patch[k];
    }
  });
  @override
  Future<RowData> checkIn({
    String? memberId,
    String? passToken,
    String method = 'DESK_SEARCH',
  }) => _change(() {
    _require(['owner', 'desk']);
    final m = passToken != null
        ? _people.firstWhere(
            (r) => r['passToken'] == passToken,
            orElse: () => throw 'Unknown pass. Use a Gym LKO demo QR.',
          )
        : _person(memberId!);
    final s = _pass(m)['state'];
    final visits = m['visits'] as List;
    final (status, msg) = switch (s) {
      'PAUSED' => ('PAUSED', 'On hold. Ask the owner to resume.'),
      'EXPIRED' => ('LOCKED', 'Expired. Renew before entry.'),
      _ when visits.contains(_date()) => (
        'ALREADY_CHECKED_IN',
        'Already checked in today.',
      ),
      'GRACE' => ('GRACE_ADMITTED', 'Admitted in grace. Renewal due.'),
      _ => ('ADMITTED', 'Checked in successfully.'),
    };
    if (status.endsWith('ADMITTED')) visits.add(_date());
    return <String, dynamic>{
      'status': status,
      'message': msg,
      'memberName': m['fullName'],
    };
  });

  int _money(double amount, {int? max}) {
    if (!amount.isFinite || amount < 0 || amount > 500000) {
      throw 'Enter a valid amount.';
    }
    final p = (amount * 100).round();
    if (max != null && p > max) throw 'The payment is larger than the balance.';
    return p;
  }

  int? _receipt(RowData m, int paid, String method, String kind) {
    if (paid == 0) return null;
    final num = _db['seq']++ as int;
    _receipts.insert(0, {
      'id': 'r$num',
      'receiptNumber': num,
      'memberId': m['id'],
      'memberName': m['fullName'],
      'localDate': _date(),
      'kind': kind,
      'amountPaise': paid,
      'method': method,
    });
    return num;
  }

  RowData _join(
    String name,
    String number,
    String? planId,
    double paid,
    String method,
  ) {
    _require(['owner', 'desk']);
    final phone = _phone(number);
    if (_people.any((m) => m['phone'] == phone)) {
      throw 'That number is already registered.';
    }
    if (_newName(name).length < 2) throw 'Enter a member name.';
    final p = _plan(planId);
    final price = p['pricePaise'] as int;
    final amount = _money(paid, max: price);
    final m =
        _make(
            _next(),
            _newName(name),
            phone,
            (p['durationDays'] as int) - 1,
            due: price - amount,
          )
          ..['dueDate'] = _date()
          ..['plan'] = p['id'];
    _people.insert(0, m);
    return {
      'memberId': m['id'],
      'receiptNumber': _receipt(m, amount, method, 'JOIN'),
    };
  }

  @override
  Future<void> addMember({
    required String fullName,
    required String phone,
    String? planId,
    required double paidNowRupees,
    required String method,
  }) => _change(() {
    _join(fullName, phone, planId, paidNowRupees, method);
  });
  @override
  Future<RowData> renewMember({
    required String memberId,
    required String planId,
    required double paidNowRupees,
    required String method,
    String? note,
  }) => _change(() {
    _require(['owner']);
    return _renew(_person(memberId), _plan(planId), paidNowRupees, method);
  });
  RowData _renew(RowData m, RowData plan, double amount, String method) {
    if (m['paused'] != null) throw 'Resume the membership first.';
    final price = plan['pricePaise'] as int;
    if (_money(amount) != price) throw 'Confirm the full renewal amount.';
    final oldEnd = m['end'] as String;
    final days = _offset(oldEnd);
    final end = _date((days < 0 ? -1 : days) + (plan['durationDays'] as int));
    m['end'] = end;
    m['plan'] = plan['id'];
    m['grace'] = 3;
    _rows(
      'renewals',
    ).add({'due': oldEnd, 'date': _date(), 'paid': price, 'memberId': m['id']});
    return {
      'endDate': end,
      'receiptNumber': _receipt(m, price, method, 'RENEWAL'),
    };
  }

  RowData _settle(RowData m, String billId, int paid, String method) {
    if (m['bill'] != billId || paid <= 0 || m['due'] < paid) {
      throw 'Review the current balance first.';
    }
    m['due'] -= paid;
    return {'receiptNumber': _receipt(m, paid, method, 'DUES')};
  }

  @override
  Future<RowData> settleDue({
    required String memberId,
    required String billId,
    required double amountRupees,
    required String method,
  }) => _change(() {
    _require(['owner']);
    return _settle(_person(memberId), billId, _money(amountRupees), method);
  });
  Future<RowData> checkout(int expected) => _change(() {
    final m = _person(_identity!);
    if (m['due'] > 0 && m['due'] == expected) {
      return _settle(m, m['bill'], expected, 'DEMO');
    }
    if (m['due'] > 0) throw 'Please check the balance again.';
    return _renew(m, _plan(m['plan']), expected / 100, 'DEMO');
  });
  @override
  Future<RowData> grantGraceOverride({
    required String memberId,
    required int days,
    required String reason,
  }) => _change(() {
    _require(['owner']);
    final m = _person(memberId);
    final passed = -_offset(m['end']);
    if (passed < 1 || m['paused'] != null || days < 1 || days > 7) {
      throw 'Grace applies to a recently ended plan.';
    }
    m['grace'] = (m['grace'] as int).clamp(passed, 9999) + days;
    return <String, dynamic>{'newDeadline': _pass(m)['graceDeadline']};
  });
  @override
  Future<RowData> togglePause({
    required String memberId,
    required bool currentlyPaused,
  }) => _change(() {
    _require(['owner']);
    final m = _person(memberId);
    if (currentlyPaused != (m['paused'] != null)) {
      throw 'Refresh before changing this pass.';
    }
    if (currentlyPaused) {
      m['end'] = _date(_offset(m['end']) - _offset(m['paused']));
      m.remove('paused');
    } else {
      if (_offset(m['end']) < 0) throw 'Only active memberships can be paused.';
      m['paused'] = _date();
    }
    return <String, dynamic>{'ok': true};
  });
  @override
  Future<void> assignPtPack({
    required String memberId,
    required String packName,
    required int totalSessions,
    required double priceRupees,
    String? trainerId,
    String method = 'DIRECT_UPI',
  }) => _change(() {
    _require(['owner']);
    final m = _person(memberId);
    if ((m['activePt']?['remainingSessions'] ?? 0) > 0) {
      throw 'Finish the existing pack first.';
    }
    if (totalSessions < 1 || totalSessions > 100) {
      throw 'Choose 1 to 100 sessions.';
    }
    m['assigned'] = true;
    m['activePt'] = <String, dynamic>{
      'id': _next(),
      'packName': packName,
      'totalSessions': totalSessions,
      'remainingSessions': totalSessions,
    };
    _receipt(m, _money(priceRupees), method, 'PT_PACK');
  });
  @override
  Future<RowData> logPtSession(String packageId) => _change(() {
    _require(['trainer']);
    final m = _people.firstWhere(
      (r) => r['assigned'] && r['activePt']?['id'] == packageId,
    );
    final pack = m['activePt'];
    if (!_pass(m)['canEnter'] || pack['remainingSessions'] <= 0) {
      throw 'No available sessions on this pass.';
    }
    pack['remainingSessions']--;
    return <String, dynamic>{'remainingSessions': pack['remainingSessions']};
  });
  @override
  Future<void> publishDietPlan({
    required String memberId,
    required String title,
    required String content,
  }) => _change(() {
    _require(['trainer']);
    final m = _person(memberId);
    if (!m['assigned'] || title.trim().isEmpty || content.trim().isEmpty) {
      throw 'Enter a title and a plan for an assigned client.';
    }
    (m['diet'] as List).insert(0, <String, dynamic>{
      'id': _next(),
      'title': title,
      'content': content,
      'publishedDate': _date(),
    });
    if (m['consentTrainer']) {
      _message(
        m,
        'TRAINER',
        'Your trainer has shared $title. Open your pass to view it.',
      );
    }
  });
  void _message(RowData m, String purpose, String body) {
    _rows('messages').insert(0, {
      'memberId': m['id'],
      'purpose': purpose,
      'body': body,
      'date': _date(),
    });
  }

  bool get isOwner => _identity == 'owner';
  int get offerAudience =>
      _people.where((m) => m['consentOffers'] == true).length;
  Future<int> offer(String raw) => _change(() {
    _require(['owner']);
    final text = raw.trim();
    if (text.isEmpty) throw 'Type an offer first.';
    int n = 0;
    for (final m in _people.where((m) => m['consentOffers'] == true)) {
      if (_rows('messages').any(
        (r) =>
            r['memberId'] == m['id'] &&
            r['purpose'] == 'OFFER' &&
            r['date'] == _date(),
      )) {
        continue;
      }
      _message(m, 'OFFER', 'Gym offer • $text');
      n++;
    }
    return n;
  });

  // Re-evaluate local alerts at read time. Paid or renewed items disappear.
  List<String> get inbox {
    final m = _person(_identity!);
    final pass = _pass(m);
    return [
      if (m['consentService'] && m['due'] > 0)
        'Payment reminder • ${formatINR(m['due'])} remains on your membership bill.',
      if (m['consentService'] && pass['isExpiringSoon'])
        'Renewal reminder • Your pass ends on ${formatDateShort(m['end'])}. Renew early to keep your remaining days.',
      if (m['consentService'] && pass['state'] == 'GRACE')
        'Grace access ends on ${formatDateShort(pass['graceDeadline'])}. Please renew.',
      ..._rows('messages')
          .where((r) => r['memberId'] == _identity)
          .map((r) => r['body'] as String),
    ];
  }

  @override
  Future<void> logWhatsAppMessage({
    required String memberId,
    required String purpose,
    required String body,
  }) => _change(() {
    _require(['owner', 'desk']);
    final m = _person(memberId);
    if (m[purpose == 'LAPSED_OFFER' ? 'consentOffers' : 'consentService'] !=
        true) {
      throw 'This member opted out.';
    }
    if (_rows('messages').any(
      (r) =>
          r['memberId'] == memberId &&
          r['body'] == body &&
          r['date'] == _date(),
    )) {
      throw 'Already added to this inbox today.';
    }
    _message(m, purpose, body);
  });
  @override
  Future<({List<LeadItem> leads, List<GymPlan> plans, String today})>
  getLeads() async {
    _require(['owner', 'desk']);
    return (
      leads: _leads.map(LeadItem.fromJson).toList(),
      plans: plans.map(GymPlan.fromJson).toList(),
      today: _date(),
    );
  }

  @override
  Future<void> addLead({
    required String fullName,
    required String phone,
    required String source,
    required String interest,
    String? trialDate,
    String? nextFollowUpDate,
    String? notes,
  }) => _change(() {
    _require(['owner', 'desk']);
    final num = _phone(phone);
    if (_newName(fullName).length < 2) throw 'Enter a name.';
    if ([..._people, ..._leads].any((m) => m['phone'] == num)) {
      throw 'This number is already on file.';
    }
    _leads.insert(0, {
      'id': _next(),
      'fullName': _newName(fullName),
      'phone': num,
      'source': source,
      'interest': interest,
      'status': 'NEW',
      'date': _date(),
      'nextFollowUpDate': nextFollowUpDate ?? _date(1),
      'trialDate': trialDate,
      'notes': notes?.trim(),
    });
  });
  RowData _lead(String id) {
    _require(['owner', 'desk']);
    final lead = _leads.firstWhere((r) => r['id'] == id);
    if (lead['status'] == 'CONVERTED') throw 'Already converted.';
    return lead;
  }

  @override
  Future<void> updateLeadStatus(String id, String status) => _change(() {
    _lead(id)['status'] = status;
  });
  @override
  Future<RowData> convertLead({
    required String leadId,
    required String planId,
    required double paidNowRupees,
    required String method,
  }) => _change(() {
    final lead = _lead(leadId);
    final result = _join(
      lead['fullName'],
      lead['phone'],
      planId,
      paidNowRupees,
      method,
    );
    lead['status'] = 'CONVERTED';
    return result;
  });
  @override
  Future<ReportData> getReport({int rangeDays = 30}) async {
    _require(['owner']);
    bool recent(String day) => _offset(day) > -rangeDays && _offset(day) <= 0;
    final due = _people
        .where((m) => m['paused'] == null && recent(m['end']))
        .toList();
    final renewed = _rows('renewals').where((r) => recent(r['due'])).toList();
    final dueCount = due.length + renewed.length;
    final paid = _receipts.where((r) => recent(r['localDate'])).toList();
    final leads = _leads.where((l) => recent(l['date'])).toList();
    int converted(Iterable<RowData> list) =>
        list.where((r) => r['status'] == 'CONVERTED').length;
    final total = _sum(paid, 'amountPaise');
    final atRisk = due.fold<int>(
      0,
      (a, m) => a + (_plan(m['plan'])['pricePaise'] as int),
    );
    final periods = (rangeDays / 7).ceil();
    return ReportData.fromJson({
      'rangeDays': rangeDays,
      'gym': {'name': gym},
      'cohort': {
        'dueCount': dueCount,
        'renewedCount': renewed.length,
        'renewalRatePct': dueCount == 0 ? 0 : 100 * renewed.length / dueCount,
        'recoveredPaise': _sum(renewed, 'paid'),
        'atRiskPaise': atRisk,
      },
      'collections': {
        'rangeTotalPaise': total,
        'receiptCount': paid.length,
        'weeklySeries': [
          for (int i = periods - 1; i >= 0; i--)
            {
              'label': formatDateShort(_date(-i * 7)),
              'isCurrent': i == 0,
              'totalPaise': _sum(
                paid.where((r) => (-_offset(r['localDate']) ~/ 7) == i),
                'amountPaise',
              ),
            },
        ],
      },
      'silentChurn': _people
          .where(
            (m) =>
                _pass(m)['state'] == 'ACTIVE' &&
                (m['visits'] as List).isNotEmpty &&
                _offset(m['visits'].last) < -9,
          )
          .toList(),
      'ptWatch': _people
          .where((m) => (m['activePt']?['remainingSessions'] ?? 99) <= 2)
          .toList(),
      'leads': {
        'total': leads.length,
        'convertedCount': converted(leads),
        'openCount': leads
            .where((l) => !['LOST', 'CONVERTED'].contains(l['status']))
            .length,
        'conversionRatePct': leads.isEmpty
            ? 0
            : (100 * converted(leads) / leads.length).round(),
        'bySource': [
          for (final source in leads.map((l) => l['source']).toSet())
            {
              'label': source,
              'total': leads.where((l) => l['source'] == source).length,
              'converted': converted(leads.where((l) => l['source'] == source)),
            },
        ],
      },
      'mondaySummaryText':
          '$gym • Last $rangeDays days\n${formatINR(total)} collected across ${paid.length} receipts.\n${renewed.length} of $dueCount plans due renewed.\n${formatINR(_sum(_people, "due"))} outstanding today.',
    });
  }

  @override
  Future<Map<String, dynamic>> sendMemberInvite(String memberId) async =>
      throw 'App invites are disabled in offline Pitch Demo.';

  @override
  Future<Map<String, dynamic>> sendMemberResetLink(String memberId) async =>
      throw 'Password reset links are disabled in offline Pitch Demo.';

  @override
  Future<Map<String, dynamic>> sendStaffLink(String staffId, {String type = 'RESET'}) async =>
      throw 'Staff links are disabled in offline Pitch Demo.';

  @override
  Future<String> requestPasswordReset(String identifier) async =>
      'Password reset is disabled in offline Pitch Demo.';

  @override
  Future<int> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async =>
      throw 'Password changes are disabled in offline Pitch Demo.';

  @override
  Future<List<({String id, String createdAt, String expiresAt, bool isCurrent})>> getActiveSessions() async =>
      const [];

  @override
  Future<bool> revokeSession(String sessionId) async => false;

  @override
  Future<({bool canEnter, String? payload, int? expiresAtMs, int windowSeconds})> getRotatingQr() async =>
      (canEnter: false, payload: null, expiresAtMs: null, windowSeconds: 60);

  @override
  Future<String?> uploadMemberPhoto({
    required String memberId,
    required List<int> bytes,
    required String filename,
    required String contentType,
  }) async =>
      throw 'Photo uploads are disabled in offline Pitch Demo.';
}
