import 'package:flutter/foundation.dart';
import '../../../data/repositories/gym_repository.dart';
import '../../../data/repositories/demo_repository.dart';
import '../../../domain/models.dart';

class AuthViewModel extends ChangeNotifier {
  AuthViewModel({required GymRepository repository}) : _repo = repository;

  final GymRepository _repo;

  SessionUser? _user;
  SessionUser? get user => _user;

  bool _initializing = true;
  bool get initializing => _initializing;

  bool _busy = false;
  bool get busy => _busy;

  String? _error;
  String? get error => _error;

  bool get demo=>_repo is DemoRepository;
  String get apiBaseUrl => _repo.baseUrl;

  Future<void> bootstrap() async {
    _initializing = true;
    _error = null;
    notifyListeners();
    try {
      await _repo.init();
      _user = await _repo.restoreSession();
    } catch (e) {
      // Keep startup clean if server is temporarily unreachable on launch.
      _error = e.toString();
      _user = null;
    } finally {
      _initializing = false;
      notifyListeners();
    }
  }

  Future<void> setApiBaseUrl(String url) async {
    await _repo.updateBaseUrl(url);
    _error = null;
    notifyListeners();
  }

  Future<bool> login(String identifier, String password) async {
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      _user = await _repo.login(identifier: identifier, password: password);
      return true;
    } catch (e) {
      _error = e.toString();
      return false;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }

  Future<String> requestPasswordReset(String identifier) =>
      _repo.requestPasswordReset(identifier);

  Future<void> logout() async {
    _busy = true;
    _error = null;
    notifyListeners();
    try {
      await _repo.logout();
      _user = null;
    } finally {
      _busy = false;
      notifyListeners();
    }
  }
}
