import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import '../../domain/models.dart';

/// Neutral light graphite ramp + single forest green accent (#00654f).
abstract final class AppColors {
  static const bg = Color(0xFFFAFAFA);
  static const sidebar = Color(0xFFF5F5F5);
  static const surface = Color(0xFFFFFFFF);
  static const raised = Color(0xFFF4F4F5);
  static const border = Color(0x14171717); // 8% ink
  static const borderStrong = Color(0x24171717); // 14% ink

  static const ink = Color(0xFF171717);
  static const inkSecondary = Color(0xFF525252);
  static const inkMuted = Color(0xFF737373);

  static const accent = Color(0xFF00654F);
  static const accentHover = Color(0xFF00513F);

  static const passCardDark = Color(0xFF141415);
  static const passCardInner = Color(0xFF1C1C1E);
  static const passCardBorder = Color(0xFF262626);

  static const active = Color(0xFF16A34A);
  static const activeText = Color(0xFF15803D);
  static const activeBg = Color(0xFFF0FDF4);
  static const activeBorder = Color(0xFFBBF7D0);

  static const grace = Color(0xFFD97706);
  static const graceText = Color(0xFFB45309);
  static const graceBg = Color(0xFFFFFBEB);
  static const graceBorder = Color(0xFFFDE68A);

  static const expired = Color(0xFFDC2626);
  static const expiredText = Color(0xFFB91C1C);
  static const expiredBg = Color(0xFFFEF2F2);
  static const expiredBorder = Color(0xFFFECACA);

  static const paused = Color(0xFF737373);

  static Color forStateDot(PassState s) => switch (s) {
        PassState.active => active,
        PassState.grace => grace,
        PassState.expired || PassState.noTerm => expired,
        PassState.paused => paused,
      };

  static Color forStateText(PassState s) => switch (s) {
        PassState.active => activeText,
        PassState.grace => graceText,
        PassState.expired || PassState.noTerm => expiredText,
        PassState.paused => inkSecondary,
      };
}

ThemeData buildAppTheme() {
  final baseText = GoogleFonts.interTextTheme();
  return ThemeData(
    useMaterial3: true,
    scaffoldBackgroundColor: AppColors.bg,
    colorScheme: const ColorScheme.light(
      primary: AppColors.accent,
      onPrimary: Colors.white,
      secondary: AppColors.ink,
      onSecondary: Colors.white,
      surface: AppColors.surface,
      onSurface: AppColors.ink,
      error: AppColors.expired,
    ),
    textTheme: baseText.copyWith(
      headlineMedium: baseText.headlineMedium?.copyWith(
        fontSize: 26,
        fontWeight: FontWeight.w500,
        color: AppColors.ink,
        letterSpacing: -0.4,
      ),
      titleLarge: baseText.titleLarge?.copyWith(
        fontSize: 20,
        fontWeight: FontWeight.w500,
        color: AppColors.ink,
      ),
      titleMedium: baseText.titleMedium?.copyWith(
        fontSize: 16,
        fontWeight: FontWeight.w500,
        color: AppColors.ink,
      ),
      bodyMedium: baseText.bodyMedium?.copyWith(
        fontSize: 14,
        fontWeight: FontWeight.w400,
        color: AppColors.ink,
      ),
      bodySmall: baseText.bodySmall?.copyWith(
        fontSize: 12,
        fontWeight: FontWeight.w400,
        color: AppColors.inkMuted,
      ),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: AppColors.surface,
      foregroundColor: AppColors.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      surfaceTintColor: Colors.transparent,
      shape: Border(bottom: BorderSide(color: AppColors.border)),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: AppColors.surface,
      elevation: 0,
      height: 64,
      indicatorColor: AppColors.accent.withValues(alpha: 0.1),
      surfaceTintColor: Colors.transparent,
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return TextStyle(
          fontSize: 11,
          fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
          color: selected ? AppColors.accent : AppColors.inkMuted,
        );
      }),
      iconTheme: WidgetStateProperty.resolveWith((states) {
        final selected = states.contains(WidgetState.selected);
        return IconThemeData(
          size: 20,
          color: selected ? AppColors.accent : AppColors.inkMuted,
        );
      }),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: AppColors.surface,
      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide: const BorderSide(color: AppColors.borderStrong),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide: const BorderSide(color: AppColors.borderStrong),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide: const BorderSide(color: AppColors.accent, width: 1.5),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: AppColors.accent,
        foregroundColor: Colors.white,
        minimumSize: const Size.fromHeight(44),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: AppColors.ink,
        side: const BorderSide(color: AppColors.borderStrong),
        minimumSize: const Size.fromHeight(44),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
        textStyle: const TextStyle(fontSize: 14, fontWeight: FontWeight.w500),
      ),
    ),
    cardTheme: CardThemeData(
      color: AppColors.surface,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: const BorderSide(color: AppColors.border),
      ),
    ),
  );
}

TextStyle monoStyle({double size = 12, Color color = AppColors.inkMuted, FontWeight weight = FontWeight.w400}) {
  return GoogleFonts.jetBrainsMono(
    fontSize: size,
    color: color,
    fontWeight: weight,
    fontFeatures: const [FontFeature.tabularFigures()],
  );
}
