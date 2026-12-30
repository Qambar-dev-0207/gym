import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:http_parser/http_parser.dart';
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

  Future<http.Response> _send(Future<http.Response> Function() fn) async {
    try {
      return await fn().timeout(const Duration(seconds: 20));
    } on TimeoutException {
      throw ApiException(0, 'Server timed out at $_baseUrl. Check your connection or Server URL.');
    } on SocketException {
      throw ApiException(0, 'Cannot reach server at $_baseUrl. Check Wi-Fi, USB reverse, or Server URL.');
    } on http.ClientException {
      throw ApiException(0, 'Network error contacting $_baseUrl. Check your connection and try again.');
    }
  }

  Future<Map<String, dynamic>> get(String path) async {
    final headers = await _headers();
    final resp = await _send(() => _client.get(_uri(path), headers: headers));
    return _decode(resp);
  }

  Future<Map<String, dynamic>> post(String path, [Map<String, dynamic>? body]) async {
    final headers = await _headers();
    final resp = await _send(
      () => _client.post(
        _uri(path),
        headers: headers,
        body: body != null ? jsonEncode(body) : null,
      ),
    );
    return _decode(resp);
  }

  Future<Map<String, dynamic>> patch(String path, Map<String, dynamic> body) async {
    final headers = await _headers();
    final resp = await _send(
      () => _client.patch(_uri(path), headers: headers, body: jsonEncode(body)),
    );
    return _decode(resp);
  }

  Future<Map<String, dynamic>> delete(String path) async {
    final headers = await _headers();
    final resp = await _send(() => _client.delete(_uri(path), headers: headers));
    return _decode(resp);
  }

  Future<Map<String, dynamic>> postMultipart(
    String path, {
    required String field,
    required List<int> bytes,
    required String filename,
    required String contentType,
  }) async {
    final token = await _tokenStore.readToken();
    final req = http.MultipartRequest('POST', _uri(path))
      ..headers['X-Client'] = 'mobile';
    if (token != null && token.isNotEmpty) {
      req.headers['Authorization'] = 'Bearer $token';
    }
    final parts = contentType.split('/');
    req.files.add(
      http.MultipartFile.fromBytes(
        field,
        bytes,
        filename: filename,
        contentType: parts.length == 2 ? MediaType(parts[0], parts[1]) : null,
      ),
    );
    final resp = await _send(() async {
      final streamed = await _client.send(req);
      return http.Response.fromStream(streamed);
    });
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
