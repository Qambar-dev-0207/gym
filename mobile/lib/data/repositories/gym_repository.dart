import '../../domain/models.dart';
import '../services/api_client.dart';
import '../services/token_store.dart';

class GymRepository {
  GymRepository({required ApiClient apiClient, required TokenStore tokenStore})
      : _api = apiClient,
        _tokens = tokenStore;

  final ApiClient _api;
  final TokenStore _tokens;

  String get baseUrl => _api.baseUrl;
  Future<void> init() => _api.init();
  Future<void> updateBaseUrl(String url) async {
    final uri = Uri.tryParse(url.trim());
    if (uri==null || !uri.hasAuthority || !['https','http'].contains(uri.scheme) || uri.host.isEmpty || uri.userInfo.isNotEmpty) {
      throw 'Enter a valid server address.';
    }
    if (url.trim() != baseUrl) await _tokens.clearToken();
    await _api.setBaseUrl(url);
  }

  Future<SessionUser?> restoreSession() async {
    final token = await _tokens.readToken();
    if (token == null || token.isEmpty) return null;
    try {
      final json = await _api.get('/api/auth/me');
      final user = json['user'] as Map<String, dynamic>?;
      if (user == null) return null;
      return SessionUser.fromJson(user);
    } on ApiException catch (e) {
      if (e.statusCode == 401) {
        await _tokens.clearToken();
        return null;
      }
      rethrow;
    }
  }

  Future<SessionUser> login({required String identifier, required String password}) async {
    final json = await _api.post('/api/auth/login', {
      'identifier': identifier.trim(),
      'password': password,
    });
    final token = json['token'] as String?;
    if (token != null && token.isNotEmpty) {
      await _tokens.writeToken(token);
    }
    final me = await _api.get('/api/auth/me');
    final user = SessionUser.fromJson(me['user'] as Map<String, dynamic>);
    if (user.role == UserRole.superAdmin) {
      await logout();
      throw 'Platform Super-Admin console is available on the web at /admin.';
    }
    return user;
  }

  Future<void> logout() async {
    try {
      await _api.post('/api/auth/logout');
    } catch (_) {
      // clear local token even if offline
    }
    await _tokens.clearToken();
  }

  Future<GymSnapshot> getGymSnapshot() async =>
      GymSnapshot.fromJson(await _api.get('/api/snapshot'));

  Future<TrainerSnapshot> getTrainerSnapshot() async =>
      TrainerSnapshot.fromJson(await _api.get('/api/snapshot'));

  Future<MemberPassData> getMemberPass() async =>
      MemberPassData.fromJson(await _api.get('/api/member/me'));

  Future<void> updateMemberPreferences(Map<String, dynamic> patch) async {
    await _api.patch('/api/member/preferences', patch);
  }

  Future<Map<String, dynamic>> checkIn({
    String? memberId,
    String? passToken,
    String method = 'DESK_SEARCH',
  }) {
    return _api.post('/api/visits/checkin', {
      if (memberId != null) 'memberId': memberId,
      if (passToken != null) 'passToken': passToken,
      'method': method,
    });
  }

  Future<void> addMember({
    required String fullName,
    required String phone,
    String? planId,
    required double paidNowRupees,
    required String method,
  }) async {
    await _api.post('/api/members', {
      'fullName': fullName,
      'phone': phone,
      if (planId != null) 'planId': planId,
      'paidNowRupees': paidNowRupees,
      'method': method,
    });
  }

  Future<Map<String, dynamic>> renewMember({
    required String memberId,
    required String planId,
    required double paidNowRupees,
    required String method,
    String? note,
  }) {
    return _api.post('/api/members/$memberId/renew', {
      'planId': planId,
      'paidNowRupees': paidNowRupees,
      'method': method,
      if (note != null && note.isNotEmpty) 'referenceNote': note,
    });
  }

  Future<Map<String, dynamic>> settleDue({
    required String memberId,
    required String billId,
    required double amountRupees,
    required String method,
  }) {
    return _api.post('/api/members/$memberId/settle-due', {
      'billId': billId,
      'amountRupees': amountRupees,
      'method': method,
    });
  }

  Future<Map<String, dynamic>> grantGraceOverride({
    required String memberId,
    required int days,
    required String reason,
  }) {
    return _api.post('/api/members/$memberId/grace-override', {
      'days': days,
      'reason': reason,
    });
  }

  Future<Map<String, dynamic>> togglePause({
    required String memberId,
    required bool currentlyPaused,
  }) {
    return _api.post('/api/members/$memberId/pause', {
      'action': currentlyPaused ? 'RESUME' : 'PAUSE',
      if (!currentlyPaused) 'reason': 'Owner hold',
    });
  }

  Future<void> assignPtPack({
    required String memberId,
    required String packName,
    required int totalSessions,
    required double priceRupees,
    String? trainerId,
    String method='DIRECT_UPI',
  }) async {
    await _api.post('/api/members/$memberId/pt', {
      'packName': packName,
      'totalSessions': totalSessions,
      'priceRupees': priceRupees,
      if (trainerId != null && trainerId.isNotEmpty) 'trainerId': trainerId,
      'method': method,
    });
  }

  Future<Map<String, dynamic>> logPtSession(String packageId) {
    return _api.post('/api/pt/$packageId/decrement', {'note': 'Logged on mobile'});
  }

  Future<void> publishDietPlan({
    required String memberId,
    required String title,
    required String content,
  }) async {
    await _api.post('/api/members/$memberId/diet', {
      'title': title,
      'content': content,
    });
  }

  Future<void> logWhatsAppMessage({
    required String memberId,
    required String purpose,
    required String body,
  }) async {
    await _api.post('/api/messages/log', {
      'memberId': memberId,
      'purpose': purpose,
      'body': body,
    });
  }

  Future<({List<LeadItem> leads, List<GymPlan> plans, String today})> getLeads() async {
    final json = await _api.get('/api/leads');
    return (
      today: json['today'] as String,
      leads: ((json['leads'] as List<dynamic>?) ?? const [])
          .map((e) => LeadItem.fromJson(e as Map<String, dynamic>))
          .toList(),
      plans: ((json['plans'] as List<dynamic>?) ?? const [])
          .map((e) => GymPlan.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  Future<void> addLead({
    required String fullName,
    required String phone,
    required String source,
    required String interest,
    String? trialDate,
    String? nextFollowUpDate,
    String? notes,
  }) async {
    await _api.post('/api/leads', {
      'fullName': fullName,
      'phone': phone,
      'source': source,
      'interest': interest,
      if (trialDate != null && trialDate.isNotEmpty) 'trialDate': trialDate,
      if (nextFollowUpDate != null && nextFollowUpDate.isNotEmpty)
        'nextFollowUpDate': nextFollowUpDate,
      if (notes != null && notes.isNotEmpty) 'notes': notes,
    });
  }

  Future<void> updateLeadStatus(String id, String status) async {
    await _api.patch('/api/leads/$id', {'status': status});
  }

  Future<Map<String, dynamic>> convertLead({
    required String leadId,
    required String planId,
    required double paidNowRupees,
    required String method,
  }) {
    return _api.post('/api/leads/$leadId/convert', {
      'planId': planId,
      'paidNowRupees': paidNowRupees,
      'method': method,
    });
  }

  Future<ReportData> getReport({int rangeDays = 30}) async =>
      ReportData.fromJson(await _api.get('/api/reports?range=$rangeDays'));

  Future<Map<String, dynamic>> sendMemberInvite(String memberId) =>
      _api.post('/api/members/$memberId/invite');

  Future<Map<String, dynamic>> sendMemberResetLink(String memberId) =>
      _api.post('/api/members/$memberId/reset-link');

  Future<Map<String, dynamic>> sendStaffLink(String staffId, {String type = 'RESET'}) =>
      _api.post('/api/staff/$staffId/invite', {'type': type});

  Future<String> requestPasswordReset(String identifier) async {
    final res = await _api.post('/api/auth/forgot-password', {'identifier': identifier.trim()});
    return (res['message'] ?? 'Ask your gym owner for a WhatsApp reset link.') as String;
  }

  Future<int> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    final res = await _api.post('/api/auth/change-password', {
      'currentPassword': currentPassword,
      'newPassword': newPassword,
    });
    return (res['revokedOtherSessions'] ?? 0) as int;
  }

  Future<List<({String id, String createdAt, String expiresAt, bool isCurrent})>> getActiveSessions() async {
    final res = await _api.get('/api/auth/sessions');
    final raw = (res['sessions'] as List<dynamic>?) ?? const [];
    return raw.map((e) {
      final m = e as Map<String, dynamic>;
      return (
        id: m['id'] as String,
        createdAt: (m['createdAt'] ?? '') as String,
        expiresAt: (m['expiresAt'] ?? '') as String,
        isCurrent: (m['isCurrent'] ?? false) as bool,
      );
    }).toList();
  }

  Future<bool> revokeSession(String sessionId) async {
    final res = await _api.delete('/api/auth/sessions/$sessionId');
    return (res['revokedCurrent'] ?? false) as bool;
  }

  Future<({bool canEnter, String? payload, int? expiresAtMs, int windowSeconds})> getRotatingQr() async {
    final res = await _api.get('/api/member/qr');
    return (
      canEnter: (res['canEnter'] ?? false) as bool,
      payload: res['payload'] as String?,
      expiresAtMs: res['expiresAtMs'] as int?,
      windowSeconds: (res['windowSeconds'] ?? 60) as int,
    );
  }

  Future<String?> uploadMemberPhoto({
    required String memberId,
    required List<int> bytes,
    required String filename,
    required String contentType,
  }) async {
    final res = await _api.postMultipart(
      '/api/members/$memberId/photo',
      field: 'photo',
      bytes: bytes,
      filename: filename,
      contentType: contentType,
    );
    return res['photoUrl'] as String?;
  }
}
