import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'token_store.dart';

class ApiException implements Exception {
  ApiException(this.statusCode, this.message);
  final int statusCode;
  final String message;

  @override
  String toString() => message;
}

class ApiClient {
  ApiClient({required TokenStore tokenStore, http.Client? client})
      : _tokenStore = tokenStore,
        _client = client ?? http.Client();

  final TokenStore _tokenStore;
  final http.Client _client;

  static const _envBaseUrl = String.fromEnvironment('API_BASE_URL');

  String _baseUrl = _defaultBaseUrl();
  String get baseUrl => _baseUrl;

  static String _defaultBaseUrl() {
    if (_envBaseUrl.isNotEmpty) return _trimSlash(_envBaseUrl);
    if (kIsWeb) return 'http://localhost:3000';
    if (defaultTargetPlatform == TargetPlatform.android) return 'http://10.0.2.2:3000';
    return 'http://localhost:3000';
  }

  static String _trimSlash(String url) =>
      url.endsWith('/') ? url.substring(0, url.length - 1) : url;

  Future<void> init() async {
    final saved = await _tokenStore.readBaseUrl();
    if (saved != null && saved.trim().isNotEmpty) {
      _baseUrl = _trimSlash(saved.trim());
    }
  }

  Future<void> setBaseUrl(String url) async {
    final cleaned = _trimSlash(url.trim());
    _baseUrl = cleaned;
    await _tokenStore.writeBaseUrl(cleaned);
  }

  Future<Map<String, String>> _headers() async {
    final token = await _tokenStore.readToken();
    return {
      'Content-Type': 'application/json',
      'X-Client': 'mobile',
      if (token != null && token.isNotEmpty) 'Authorization': 'Bearer $token',
    };
  }

  Uri _uri(String path) => Uri.parse('$_baseUrl$path');

  Future<Map<String, dynamic>> get(String path) async {
    final resp = await _client
        .get(_uri(path), headers: await _headers())
        .timeout(const Duration(seconds: 20));
    return _decode(resp);
  }

  Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) async {
    final resp = await _client
        .post(
          _uri(path),
          headers: await _headers(),
          body: body != null ? jsonEncode(body) : null,
        )
        .timeout(const Duration(seconds: 20));
    return _decode(resp);
  }

  Future<Map<String, dynamic>> patch(String path, Map<String, dynamic> body) async {
    final resp = await _client
        .patch(_uri(path), headers: await _headers(), body: jsonEncode(body))
        .timeout(const Duration(seconds: 20));
    return _decode(resp);
  }

  Future<Map<String, dynamic>> delete(String path) async {
    final resp = await _client
        .delete(_uri(path), headers: await _headers())
        .timeout(const Duration(seconds: 20));
    return _decode(resp);
  }

  Map<String, dynamic> _decode(http.Response resp) {
    Map<String, dynamic> data;
    try {
      final parsed = jsonDecode(resp.body);
      data = parsed is Map<String, dynamic> ? parsed : {'data': parsed};
    } catch (_) {
      data = {'error': 'Unexpected server response (${resp.statusCode})'};
    }
    if (resp.statusCode >= 400) {
      throw ApiException(
        resp.statusCode,
        (data['error'] ?? data['message'] ?? 'Request failed (${resp.statusCode})') as String,
      );
    }
    return data;
  }
}
