import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/tables/records.dart';

class RecordListTile extends StatelessWidget {
  const RecordListTile({
    required this.record,
    this.statusLabel,
    this.trailing,
    this.onTap,
    super.key,
  });

  final Record record;
  final String? statusLabel;
  final Widget? trailing;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    final status = statusLabel == null ? '' : ' · $statusLabel';
    return Card(
      clipBehavior: Clip.antiAlias,
      child: ListTile(
        key: ValueKey('record-${record.id}'),
        contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 8),
        leading: CircleAvatar(
          backgroundColor: colors.secondaryContainer,
          foregroundColor: colors.onSecondaryContainer,
          child: Icon(_iconFor(record.recordType)),
        ),
        title: Text(record.title, maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: 5),
          child: Text(
            '${_labelFor(record.recordType)} · '
            '${DateFormat.yMMMd().format(record.createdAt.toLocal())}$status',
          ),
        ),
        trailing: trailing ?? const Icon(LucideIcons.chevronRight),
        onTap: onTap ?? () => context.push<void>('/records/${record.id}'),
      ),
    );
  }
}

String _labelFor(RecordType type) => switch (type) {
  RecordType.note => 'Note',
  RecordType.reference => 'Reference',
  RecordType.incident => 'Incident Report',
};

IconData _iconFor(RecordType type) => switch (type) {
  RecordType.note => LucideIcons.notebookPen,
  RecordType.reference => LucideIcons.bookOpen,
  RecordType.incident => LucideIcons.fileWarning,
};
