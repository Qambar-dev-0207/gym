import 'package:flutter/material.dart';
import '../../domain/models.dart';
import 'theme.dart';

class BrandMark extends StatelessWidget {
  const BrandMark({super.key, this.dark = false});
  final bool dark;

  @override
  Widget build(BuildContext context) {
    final c = dark ? const Color(0xFFE5E5E5) : AppColors.accent;
    return Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Container(width: 3, height: 8, decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(1))),
        const SizedBox(width: 2),
        Container(width: 3, height: 12, decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(1))),
        const SizedBox(width: 2),
        Container(width: 3, height: 16, decoration: BoxDecoration(color: c, borderRadius: BorderRadius.circular(1))),
      ],
    );
  }
}

class StatusDotLabel extends StatelessWidget {
  const StatusDotLabel({
    super.key,
    required this.state,
    this.label,
    this.onDark = false,
  });

  final PassState state;
  final String? label;
  final bool onDark;

  @override
  Widget build(BuildContext context) {
    final text = label ?? state.shortLabel;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 6,
          height: 6,
          decoration: BoxDecoration(
            color: AppColors.forStateDot(state),
            shape: BoxShape.circle,
          ),
        ),
        const SizedBox(width: 6),
        Text(
          text,
          style: TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w500,
            color: onDark ? const Color(0xFFE5E5E5) : AppColors.forStateText(state),
          ),
        ),
      ],
    );
  }
}

class FeedbackBanner extends StatelessWidget {
  const FeedbackBanner({
    super.key,
    required this.message,
    this.isError = false,
    this.isWarning = false,
  });

  final String message;
  final bool isError;
  final bool isWarning;

  @override
  Widget build(BuildContext context) {
    final bg = isError
        ? AppColors.expiredBg
        : isWarning
            ? AppColors.graceBg
            : AppColors.activeBg;
    final border = isError
        ? AppColors.expiredBorder
        : isWarning
            ? AppColors.graceBorder
            : AppColors.activeBorder;
    final fg = isError
        ? AppColors.expiredText
        : isWarning
            ? AppColors.graceText
            : AppColors.activeText;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: bg,
        border: Border.all(color: border),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Text(message, style: TextStyle(fontSize: 13, color: fg)),
    );
  }
}

class StatTile extends StatelessWidget {
  const StatTile({
    super.key,
    required this.label,
    required this.value,
    required this.meta,
    this.selected = false,
    this.onTap,
  });

  final String label;
  final String value;
  final String meta;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppColors.surface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: selected ? AppColors.accent : AppColors.border),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(fontSize: 13, color: AppColors.inkSecondary),
            ),
            const SizedBox(height: 8),
            FittedBox(
              fit: BoxFit.scaleDown,
              alignment: Alignment.centerLeft,
              child: Text(
                value,
                maxLines: 1,
                style: monoStyle(size: 24, color: AppColors.ink, weight: FontWeight.w500),
              ),
            ),
            const SizedBox(height: 6),
            Text(
              meta,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: monoStyle(size: 11, color: AppColors.inkMuted),
            ),
          ],
        ),
      ),
    );
  }
}

class SheetHandle extends StatelessWidget {
  const SheetHandle({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Container(
        width: 36,
        height: 4,
        margin: const EdgeInsets.only(bottom: 16),
        decoration: BoxDecoration(
          color: const Color(0xFFE5E5E5),
          borderRadius: BorderRadius.circular(99),
        ),
      ),
    );
  }
}
