enum UserRole {
  superAdmin,
  owner,
  desk,
  trainer,
  member;

  static UserRole fromApi(String raw) {
    switch (raw.toUpperCase()) {
      case 'SUPER_ADMIN':
        return UserRole.superAdmin;
      case 'OWNER':
        return UserRole.owner;
      case 'DESK':
        return UserRole.desk;
      case 'TRAINER':
        return UserRole.trainer;
      default:
        return UserRole.member;
    }
  }

  String get label {
    switch (this) {
      case UserRole.superAdmin:
        return 'Super-Admin';
      case UserRole.owner:
        return 'Owner';
      case UserRole.desk:
        return 'Reception';
      case UserRole.trainer:
        return 'Trainer';
      case UserRole.member:
        return 'Member';
    }
  }

  String get homeRoute {
    switch (this) {
      case UserRole.superAdmin:
        return '/admin';
      case UserRole.owner:
        return '/owner';
      case UserRole.desk:
        return '/desk';
      case UserRole.trainer:
        return '/trainer';
      case UserRole.member:
        return '/member';
    }
  }
}

enum PassState {
  active,
  grace,
  expired,
  paused,
  noTerm;

  static PassState fromApi(String raw) {
    switch (raw.toUpperCase()) {
      case 'ACTIVE':
        return PassState.active;
      case 'GRACE':
        return PassState.grace;
      case 'PAUSED':
        return PassState.paused;
      case 'NO_TERM':
        return PassState.noTerm;
      default:
        return PassState.expired;
    }
  }

  String get shortLabel {
    switch (this) {
      case PassState.active:
        return 'Active';
      case PassState.grace:
        return 'Grace';
      case PassState.expired:
        return 'Expired';
      case PassState.paused:
        return 'Paused';
      case PassState.noTerm:
        return 'No plan';
    }
  }
}

class SessionUser {
  const SessionUser({
    required this.userId,
    required this.gymId,
    required this.gymName,
    required this.gymSlug,
    required this.gymGraceDays,
    required this.gymUpiId,
    required this.role,
    required this.name,
    required this.phone,
    this.email,
    this.memberId,
  });

  final String userId;
  final String gymId;
  final String gymName;
  final String gymSlug;
  final int gymGraceDays;
  final String gymUpiId;
  final UserRole role;
  final String name;
  final String phone;
  final String? email;
  final String? memberId;

  factory SessionUser.fromJson(Map<String, dynamic> j) => SessionUser(
        userId: (j['userId'] ?? j['id'] ?? '') as String,
        gymId: (j['gymId'] ?? '') as String,
        gymName: (j['gymName'] ?? '') as String,
        gymSlug: (j['gymSlug'] ?? '') as String,
        gymGraceDays: (j['gymGraceDays'] ?? 3) as int,
        gymUpiId: (j['gymUpiId'] ?? '') as String,
        role: UserRole.fromApi((j['role'] ?? 'MEMBER') as String),
        name: (j['name'] ?? '') as String,
        phone: (j['phone'] ?? '') as String,
        email: j['email'] as String?,
        memberId: j['memberId'] as String?,
      );
}

class PassInfo {
  const PassInfo({
    required this.state,
    required this.label,
    required this.canEnter,
    required this.isExpiringSoon,
    this.graceDeadline,
    this.graceDay,
    required this.totalGraceDays,
  });

  final PassState state;
  final String label;
  final bool canEnter;
  final bool isExpiringSoon;
  final String? graceDeadline;
  final int? graceDay;
  final int totalGraceDays;

  factory PassInfo.fromJson(Map<String, dynamic> j) => PassInfo(
        state: PassState.fromApi((j['state'] ?? 'EXPIRED') as String),
        label: (j['label'] ?? 'Expired') as String,
        canEnter: (j['canEnter'] ?? false) as bool,
        isExpiringSoon: (j['isExpiringSoon'] ?? false) as bool,
        graceDeadline: j['graceDeadline'] as String?,
        graceDay: j['graceDay'] as int?,
        totalGraceDays: (j['totalGraceDays'] ?? 3) as int,
      );
}

class PtSummary {
  const PtSummary({
    required this.id,
    required this.packName,
    required this.totalSessions,
    required this.remainingSessions,
    required this.status,
  });

  final String id;
  final String packName;
  final int totalSessions;
  final int remainingSessions;
  final String status;

  factory PtSummary.fromJson(Map<String, dynamic> j) => PtSummary(
        id: (j['id'] ?? '') as String,
        packName: (j['packName'] ?? 'PT Pack') as String,
        totalSessions: (j['totalSessions'] ?? 0) as int,
        remainingSessions: (j['remainingSessions'] ?? 0) as int,
        status: (j['status'] ?? 'ACTIVE') as String,
      );
}

class GymPlan {
  const GymPlan({
    required this.id,
    required this.name,
    required this.durationDays,
    required this.pricePaise,
    required this.isActive,
  });

  final String id;
  final String name;
  final int durationDays;
  final int pricePaise;
  final bool isActive;

  factory GymPlan.fromJson(Map<String, dynamic> j) => GymPlan(
        id: j['id'] as String,
        name: j['name'] as String,
        durationDays: (j['durationDays'] ?? 30) as int,
        pricePaise: (j['pricePaise'] ?? 0) as int,
        isActive: (j['isActive'] ?? true) as bool,
      );
}

class StaffMember {
  const StaffMember({
    required this.id,
    required this.name,
    required this.role,
    required this.isActive,
  });

  final String id;
  final String name;
  final String role;
  final bool isActive;

  factory StaffMember.fromJson(Map<String, dynamic> j) => StaffMember(
        id: j['id'] as String,
        name: j['name'] as String,
        role: (j['role'] ?? 'DESK') as String,
        isActive: (j['isActive'] ?? true) as bool,
      );
}

class OpenBill {
  const OpenBill({
    required this.id,
    required this.description,
    required this.remainingPaise,
    required this.dueDate,
  });

  final String id;
  final String description;
  final int remainingPaise;
  final String dueDate;

  factory OpenBill.fromJson(Map<String, dynamic> j) => OpenBill(
        id: j['id'] as String,
        description: (j['description'] ?? 'Pending instalment') as String,
        remainingPaise: (j['remainingPaise'] ?? 0) as int,
        dueDate: (j['dueDate'] ?? '') as String,
      );
}

class MemberRecord {
  const MemberRecord({
    required this.id,
    required this.fullName,
    required this.phone,
    required this.phoneLast4,
    required this.passToken,
    required this.preferredLang,
    required this.consentService,
    required this.consentOffers,
    required this.consentTrainer,
    required this.pass,
    required this.duePaise,
    required this.openBills,
    required this.visitedToday,
    this.lastVisitDate,
    required this.visitsThisMonth,
    this.planName,
    this.endDate,
    this.activePt,
  });

  final String id;
  final String fullName;
  final String phone;
  final String phoneLast4;
  final String passToken;
  final String preferredLang;
  final bool consentService;
  final bool consentOffers;
  final bool consentTrainer;
  final PassInfo pass;
  final int duePaise;
  final List<OpenBill> openBills;
  final bool visitedToday;
  final String? lastVisitDate;
  final int visitsThisMonth;
  final String? planName;
  final String? endDate;
  final PtSummary? activePt;

  factory MemberRecord.fromJson(Map<String, dynamic> j) {
    final term = j['currentTerm'] as Map<String, dynamic>?;
    final billsRaw = (j['openBills'] as List<dynamic>?) ?? const [];
    final ptRaw = j['activePt'] as Map<String, dynamic>?;
    return MemberRecord(
      id: j['id'] as String,
      fullName: j['fullName'] as String,
      phone: j['phone'] as String,
      phoneLast4: j['phoneLast4'] as String,
      passToken: (j['passToken'] ?? '') as String,
      preferredLang: (j['preferredLang'] ?? 'en') as String,
      consentService: (j['consentService'] ?? true) as bool,
      consentOffers: (j['consentOffers'] ?? true) as bool,
      consentTrainer: (j['consentTrainer'] ?? false) as bool,
      pass: PassInfo.fromJson(j['pass'] as Map<String, dynamic>),
      duePaise: (j['duePaise'] ?? 0) as int,
      openBills: billsRaw.map((e) => OpenBill.fromJson(e as Map<String, dynamic>)).toList(),
      visitedToday: (j['visitedToday'] ?? false) as bool,
      lastVisitDate: j['lastVisitDate'] as String?,
      visitsThisMonth: (j['visitsThisMonth'] ?? 0) as int,
      planName: term?['planNameSnapshot'] as String?,
      endDate: term?['endDate'] as String?,
      activePt: ptRaw != null ? PtSummary.fromJson(ptRaw) : null,
    );
  }
}

class ReceiptSummary {
  const ReceiptSummary({
    required this.id,
    required this.receiptNumber,
    required this.memberName,
    required this.kind,
    required this.method,
    required this.amountPaise,
    required this.localDate,
  });

  final String id;
  final int receiptNumber;
  final String memberName;
  final String kind;
  final String method;
  final int amountPaise;
  final String localDate;

  factory ReceiptSummary.fromJson(Map<String, dynamic> j) => ReceiptSummary(
        id: j['id'] as String,
        receiptNumber: (j['receiptNumber'] ?? 0) as int,
        memberName: (j['memberName'] ?? '') as String,
        kind: (j['kind'] ?? '') as String,
        method: (j['method'] ?? '') as String,
        amountPaise: (j['amountPaise'] ?? 0) as int,
        localDate: (j['localDate'] ?? '') as String,
      );
}

class GymSnapshot {
  const GymSnapshot({
    required this.today,
    required this.gymName,
    required this.locality,
    required this.graceDays,
    required this.total,
    required this.active,
    required this.expiringSoon,
    required this.grace,
    required this.expired,
    required this.duesTotalPaise,
    required this.duesCount,
    required this.visitsToday,
    required this.collectedTodayPaise,
    required this.members,
    required this.plans,
    required this.staff,
    required this.todayReceipts,
  });

  final String today;
  final String gymName;
  final String locality;
  final int graceDays;
  final int total;
  final int active;
  final int expiringSoon;
  final int grace;
  final int expired;
  final int duesTotalPaise;
  final int duesCount;
  final int visitsToday;
  final int collectedTodayPaise;
  final List<MemberRecord> members;
  final List<GymPlan> plans;
  final List<StaffMember> staff;
  final List<ReceiptSummary> todayReceipts;

  factory GymSnapshot.fromJson(Map<String, dynamic> j) {
    final gym = j['gym'] as Map<String, dynamic>;
    final m = j['metrics'] as Map<String, dynamic>;
    return GymSnapshot(
      today: j['today'] as String,
      gymName: gym['name'] as String,
      locality: (gym['locality'] ?? '') as String,
      graceDays: (gym['graceDays'] ?? 3) as int,
      total: (m['total'] ?? 0) as int,
      active: (m['active'] ?? 0) as int,
      expiringSoon: (m['expiringSoon'] ?? 0) as int,
      grace: (m['grace'] ?? 0) as int,
      expired: (m['expired'] ?? 0) as int,
      duesTotalPaise: (m['duesTotalPaise'] ?? 0) as int,
      duesCount: (m['duesCount'] ?? 0) as int,
      visitsToday: (m['visitsToday'] ?? 0) as int,
      collectedTodayPaise: (m['collectedTodayPaise'] ?? 0) as int,
      members: ((j['members'] as List<dynamic>?) ?? const [])
          .map((e) => MemberRecord.fromJson(e as Map<String, dynamic>))
          .toList(),
      plans: ((j['plans'] as List<dynamic>?) ?? const [])
          .map((e) => GymPlan.fromJson(e as Map<String, dynamic>))
          .toList(),
      staff: ((j['staff'] as List<dynamic>?) ?? const [])
          .map((e) => StaffMember.fromJson(e as Map<String, dynamic>))
          .toList(),
      todayReceipts: ((j['todayReceipts'] as List<dynamic>?) ?? const [])
          .map((e) => ReceiptSummary.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class DietPlanItem {
  const DietPlanItem({
    required this.id,
    required this.title,
    required this.content,
    required this.publishedDate,
  });

  final String id;
  final String title;
  final String content;
  final String publishedDate;

  factory DietPlanItem.fromJson(Map<String, dynamic> j) => DietPlanItem(
        id: j['id'] as String,
        title: j['title'] as String,
        content: j['content'] as String,
        publishedDate: (j['publishedDate'] ?? '') as String,
      );
}

class TrainerMember {
  const TrainerMember({
    required this.id,
    required this.fullName,
    required this.passState,
    required this.passLabel,
    required this.visitedToday,
    this.activePt,
    this.latestDiet,
  });

  final String id;
  final String fullName;
  final PassState passState;
  final String passLabel;
  final bool visitedToday;
  final PtSummary? activePt;
  final DietPlanItem? latestDiet;

  factory TrainerMember.fromJson(Map<String, dynamic> j) => TrainerMember(
        id: j['id'] as String,
        fullName: j['fullName'] as String,
        passState: PassState.fromApi((j['passState'] ?? 'EXPIRED') as String),
        passLabel: (j['passLabel'] ?? 'Expired') as String,
        visitedToday: (j['visitedToday'] ?? false) as bool,
        activePt: j['activePt'] != null ? PtSummary.fromJson(j['activePt'] as Map<String, dynamic>) : null,
        latestDiet: j['latestDiet'] != null ? DietPlanItem.fromJson(j['latestDiet'] as Map<String, dynamic>) : null,
      );
}

class TrainerSnapshot {
  const TrainerSnapshot({required this.today, required this.gymName, required this.members});

  final String today;
  final String gymName;
  final List<TrainerMember> members;

  factory TrainerSnapshot.fromJson(Map<String, dynamic> j) => TrainerSnapshot(
        today: j['today'] as String,
        gymName: j['gymName'] as String,
        members: ((j['members'] as List<dynamic>?) ?? const [])
            .map((e) => TrainerMember.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class MemberPassData {
  const MemberPassData({
    required this.today,
    required this.gymName,
    required this.upiId,
    required this.fullName,
    this.passToken,
    this.qrExpiresAtMs,
    this.qrWindowSeconds = 60,
    this.photoUrl,
    required this.preferredLang,
    required this.consentService,
    required this.consentOffers,
    required this.consentTrainer,
    required this.pass,
    this.endDate,
    required this.duePaise,
    this.upiRenewLink,
    required this.renewAmountPaise,
    required this.visitedToday,
    this.lastVisitDate,
    required this.calendar,
    required this.visitsThisMonth,
    this.ptPackage,
    required this.receipts,
    required this.dietPlans,
  });

  final String today;
  final String gymName;
  final String upiId;
  final String fullName;
  final String? passToken;
  final int? qrExpiresAtMs;
  final int qrWindowSeconds;
  final String? photoUrl;
  final String preferredLang;
  final bool consentService;
  final bool consentOffers;
  final bool consentTrainer;
  final PassInfo pass;
  final String? endDate;
  final int duePaise;
  final String? upiRenewLink;
  final int renewAmountPaise;
  final bool visitedToday;
  final String? lastVisitDate;
  final List<({int day, bool visited})> calendar;
  final int visitsThisMonth;
  final PtSummary? ptPackage;
  final List<ReceiptSummary> receipts;
  final List<DietPlanItem> dietPlans;

  factory MemberPassData.fromJson(Map<String, dynamic> j) {
    final gym = j['gym'] as Map<String, dynamic>;
    final m = j['member'] as Map<String, dynamic>;
    final term = j['currentTerm'] as Map<String, dynamic>?;
    final renewPlan = j['renewalPlan'] as Map<String, dynamic>?;
    final pt = j['ptPackage'] as Map<String, dynamic>?;
    return MemberPassData(
      today: j['today'] as String,
      gymName: gym['name'] as String,
      upiId: (gym['upiId'] ?? '') as String,
      fullName: m['fullName'] as String,
      passToken: m['passToken'] as String?,
      qrExpiresAtMs: m['qrExpiresAtMs'] as int?,
      qrWindowSeconds: (m['qrWindowSeconds'] ?? 60) as int,
      photoUrl: m['photoUrl'] as String?,
      preferredLang: (m['preferredLang'] ?? 'en') as String,
      consentService: (m['consentService'] ?? true) as bool,
      consentOffers: (m['consentOffers'] ?? true) as bool,
      consentTrainer: (m['consentTrainer'] ?? false) as bool,
      pass: PassInfo.fromJson(j['pass'] as Map<String, dynamic>),
      endDate: term?['endDate'] as String?,
      duePaise: (j['duePaise'] ?? 0) as int,
      upiRenewLink: j['upiRenewLink'] as String?,
      renewAmountPaise: (renewPlan?['pricePaise'] ?? 150000) as int,
      visitedToday: (j['visitedToday'] ?? false) as bool,
      lastVisitDate: j['lastVisitDate'] as String?,
      calendar: ((j['calendar'] as List<dynamic>?) ?? const []).map((e) {
        final map = e as Map<String, dynamic>;
        return (day: (map['day'] ?? 1) as int, visited: (map['visited'] ?? false) as bool);
      }).toList(),
      visitsThisMonth: (j['visitsThisMonth'] ?? 0) as int,
      ptPackage: pt != null
          ? PtSummary(
              id: '',
              packName: (pt['packName'] ?? 'PT Pack') as String,
              totalSessions: (pt['totalSessions'] ?? 0) as int,
              remainingSessions: (pt['remainingSessions'] ?? 0) as int,
              status: (pt['status'] ?? 'ACTIVE') as String,
            )
          : null,
      receipts: ((j['receipts'] as List<dynamic>?) ?? const [])
          .map((e) => ReceiptSummary.fromJson(e as Map<String, dynamic>))
          .toList(),
      dietPlans: ((j['dietPlans'] as List<dynamic>?) ?? const [])
          .map((e) => DietPlanItem.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }
}

class LeadItem {
  const LeadItem({
    required this.id,
    required this.fullName,
    required this.phone,
    required this.source,
    required this.status,
    required this.interest,
    this.trialDate,
    this.nextFollowUpDate,
    this.notes,
  });

  final String id;
  final String fullName;
  final String phone;
  final String source;
  final String status;
  final String interest;
  final String? trialDate;
  final String? nextFollowUpDate;
  final String? notes;

  factory LeadItem.fromJson(Map<String, dynamic> j) => LeadItem(
        id: j['id'] as String,
        fullName: j['fullName'] as String,
        phone: j['phone'] as String,
        source: (j['source'] ?? 'WALK_IN') as String,
        status: (j['status'] ?? 'NEW') as String,
        interest: (j['interest'] ?? 'GYM') as String,
        trialDate: j['trialDate'] as String?,
        nextFollowUpDate: j['nextFollowUpDate'] as String?,
        notes: j['notes'] as String?,
      );
}

class WeeklyPoint {
  const WeeklyPoint({
    required this.label,
    required this.totalPaise,
    required this.isCurrent,
  });

  final String label;
  final int totalPaise;
  final bool isCurrent;

  factory WeeklyPoint.fromJson(Map<String, dynamic> j) => WeeklyPoint(
        label: (j['label'] ?? '') as String,
        totalPaise: (j['totalPaise'] ?? 0) as int,
        isCurrent: (j['isCurrent'] ?? false) as bool,
      );
}

class ReportData {
  const ReportData({
    required this.rangeDays,
    required this.gymName,
    required this.ownerPhone,
    required this.dueCount,
    required this.renewedCount,
    required this.renewalRatePct,
    required this.recoveredPaise,
    required this.atRiskPaise,
    required this.rangeTotalPaise,
    required this.receiptCount,
    required this.weeklySeries,
    required this.silentChurnCount,
    required this.ptWatchCount,
    required this.leadTotal,
    required this.leadConverted,
    required this.leadOpen,
    required this.leadConversionPct,
    required this.leadSources,
    required this.mondaySummaryText,
  });

  final int rangeDays;
  final String gymName;
  final String ownerPhone;
  final int dueCount;
  final int renewedCount;
  final double renewalRatePct;
  final int recoveredPaise;
  final int atRiskPaise;
  final int rangeTotalPaise;
  final int receiptCount;
  final List<WeeklyPoint> weeklySeries;
  final int silentChurnCount;
  final int ptWatchCount;
  final int leadTotal;
  final int leadConverted;
  final int leadOpen;
  final int leadConversionPct;
  final List<({String label, int total, int converted})> leadSources;
  final String mondaySummaryText;

  factory ReportData.fromJson(Map<String, dynamic> j) {
    final gym = j['gym'] as Map<String, dynamic>;
    final c = j['cohort'] as Map<String, dynamic>;
    final col = j['collections'] as Map<String, dynamic>;
    final leads = j['leads'] as Map<String, dynamic>;
    return ReportData(
      rangeDays: (j['rangeDays'] ?? 30) as int,
      gymName: (gym['name'] ?? '') as String,
      ownerPhone: (gym['ownerPhone'] ?? '') as String,
      dueCount: (c['dueCount'] ?? 0) as int,
      renewedCount: (c['renewedCount'] ?? 0) as int,
      renewalRatePct: ((c['renewalRatePct'] ?? 0) as num).toDouble(),
      recoveredPaise: (c['recoveredPaise'] ?? 0) as int,
      atRiskPaise: (c['atRiskPaise'] ?? 0) as int,
      rangeTotalPaise: (col['rangeTotalPaise'] ?? 0) as int,
      receiptCount: (col['receiptCount'] ?? 0) as int,
      weeklySeries: ((col['weeklySeries'] as List<dynamic>?) ?? const [])
          .map((e) => WeeklyPoint.fromJson(e as Map<String, dynamic>))
          .toList(),
      silentChurnCount: ((j['silentChurn'] as List<dynamic>?) ?? const []).length,
      ptWatchCount: ((j['ptWatch'] as List<dynamic>?) ?? const []).length,
      leadTotal: (leads['total'] ?? 0) as int,
      leadConverted: (leads['convertedCount'] ?? 0) as int,
      leadOpen: (leads['openCount'] ?? 0) as int,
      leadConversionPct: (leads['conversionRatePct'] ?? 0) as int,
      leadSources: ((leads['bySource'] as List<dynamic>?) ?? const []).map((e) {
        final m = e as Map<String, dynamic>;
        return (
          label: (m['label'] ?? '') as String,
          total: (m['total'] ?? 0) as int,
          converted: (m['converted'] ?? 0) as int,
        );
      }).toList(),
      mondaySummaryText: (j['mondaySummaryText'] ?? '') as String,
    );
  }
}
