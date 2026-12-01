import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/tables/records.dart';
import '../../../features/categories/presentation/category_providers.dart';
import '../../../features/folders/presentation/folder_providers.dart';
import '../../../providers/repositories_provider.dart';
import 'record_collections_screen.dart';
import 'record_providers.dart';
import 'search_providers.dart';

class RecordDetailsScreen extends ConsumerWidget {
  const RecordDetailsScreen({required this.recordId, super.key});

  final String recordId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final details = ref.watch(recordDetailsProvider(recordId));
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 960),
        child: details.when(
          loading: () => const Center(
            child: CircularProgressIndicator(
              semanticsLabel: 'Loading record details',
            ),
          ),
          error: (error, stackTrace) => _DetailsMessage(
            title: 'Record could not be loaded',
            message: error.toString(),
            action: TextButton.icon(
              onPressed: () => ref.invalidate(recordDetailsProvider(recordId)),
              icon: const Icon(LucideIcons.refreshCw),
              label: const Text('Try again'),
            ),
          ),
          data: (value) => value == null
              ? _DetailsMessage(
                  title: 'Record not found',
                  message: 'It may have been permanently deleted.',
                  action: FilledButton.tonal(
                    onPressed: () => context.go('/'),
                    child: const Text('Back to records'),
                  ),
                )
              : _DetailsContent(
                  details: value,
                  onEdit: () => _edit(context, ref),
                  onToggleFavourite: () =>
                      _toggleFavourite(context, ref, value.record),
                  onArchive: () => _archive(context, ref),
                  onTrash: () => _confirmTrash(context, ref),
                ),
        ),
      ),
    );
  }

  Future<void> _edit(BuildContext context, WidgetRef ref) async {
    await context.push<bool>('/records/$recordId/edit');
    if (!context.mounted) return;
    _invalidateRecordLists(ref);
    ref.invalidate(recordDetailsProvider(recordId));
  }

  Future<void> _toggleFavourite(
    BuildContext context,
    WidgetRef ref,
    Record record,
  ) async {
    try {
      final repository = ref.read(recordsRepositoryProvider);
      if (record.isFavourite) {
        await repository.unmarkFavourite(recordId);
      } else {
        await repository.markFavourite(recordId);
      }
      if (!context.mounted) return;
      _invalidateRecordLists(ref);
      ref.invalidate(recordDetailsProvider(recordId));
      _showMessage(
        context,
        record.isFavourite
            ? 'Removed from favourites.'
            : 'Added to favourites.',
      );
    } on Exception catch (error) {
      if (context.mounted) {
        _showMessage(context, 'Favourite could not be updated: $error');
      }
    }
  }

  Future<void> _archive(BuildContext context, WidgetRef ref) async {
    try {
      await ref.read(recordsRepositoryProvider).archiveRecord(recordId);
      if (!context.mounted) return;
      _invalidateRecordLists(ref);
      ref.invalidate(recordDetailsProvider(recordId));
      _showMessage(context, 'Record archived.');
      context.pop();
    } on Exception catch (error) {
      if (context.mounted) {
        _showMessage(context, 'Record could not be archived: $error');
      }
    }
  }

  Future<void> _confirmTrash(BuildContext context, WidgetRef ref) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Move record to Trash?'),
        content: const Text('You can restore this record from Trash later.'),
        actions: [
          TextButton(
            key: const Key('cancel-trash-button'),
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            key: const Key('confirm-trash-button'),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Move to Trash'),
          ),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return;

    try {
      await ref.read(recordsRepositoryProvider).moveToTrash(recordId);
      if (!context.mounted) return;
      _invalidateRecordLists(ref);
      ref.invalidate(recordDetailsProvider(recordId));
      _showMessage(context, 'Record moved to Trash.');
      context.pop();
    } on Exception catch (error) {
      if (context.mounted) {
        _showMessage(context, 'Record could not be moved to Trash: $error');
      }
    }
  }
}

class _DetailsContent extends StatelessWidget {
  const _DetailsContent({
    required this.details,
    required this.onEdit,
    required this.onToggleFavourite,
    required this.onArchive,
    required this.onTrash,
  });

  final RecordDetails details;
  final VoidCallback onEdit;
  final VoidCallback onToggleFavourite;
  final VoidCallback onArchive;
  final VoidCallback onTrash;

  @override
  Widget build(BuildContext context) {
    final record = details.record;
    final colors = Theme.of(context).colorScheme;
    final dateFormat = DateFormat.yMMMd().add_jm();

    return ListView(
      padding: const EdgeInsets.fromLTRB(24, 20, 24, 40),
      children: [
        TextButton.icon(
          key: const Key('back-to-records-button'),
          onPressed: () => context.go('/'),
          icon: const Icon(LucideIcons.arrowLeft),
          label: const Text('All records'),
          style: TextButton.styleFrom(alignment: Alignment.centerLeft),
        ),
        const SizedBox(height: 8),
        Text(record.title, style: Theme.of(context).textTheme.headlineMedium),
        const SizedBox(height: 8),
        Row(
          children: [
            Icon(_iconFor(record.recordType), size: 18, color: colors.primary),
            const SizedBox(width: 8),
            Text(
              _recordTypeLabel(record.recordType),
              style: Theme.of(context).textTheme.titleMedium,
            ),
          ],
        ),
        const SizedBox(height: 20),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          children: [
            FilledButton.icon(
              key: const Key('edit-record-button'),
              onPressed: onEdit,
              icon: const Icon(LucideIcons.pencil),
              label: const Text('Edit'),
            ),
            OutlinedButton.icon(
              key: const Key('toggle-favourite-button'),
              onPressed: onToggleFavourite,
              icon: Icon(
                record.isFavourite ? LucideIcons.heartOff : LucideIcons.heart,
              ),
              label: Text(
                record.isFavourite ? 'Remove favourite' : 'Add to favourites',
              ),
            ),
            OutlinedButton.icon(
              key: const Key('archive-record-button'),
              onPressed: onArchive,
              icon: const Icon(LucideIcons.archive),
              label: const Text('Archive'),
            ),
            OutlinedButton.icon(
              key: const Key('trash-record-button'),
              onPressed: onTrash,
              icon: const Icon(LucideIcons.trash2),
              label: const Text('Move to Trash'),
            ),
          ],
        ),
        const SizedBox(height: 24),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: SelectableText(
              record.content.isEmpty ? 'No content' : record.content,
              key: const Key('record-detail-content'),
              style: Theme.of(context).textTheme.bodyLarge,
            ),
          ),
        ),
        const SizedBox(height: 16),
        Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (record.recordType == RecordType.incident &&
                    record.incidentDateTime != null)
                  _MetadataRow(
                    icon: LucideIcons.calendarClock,
                    label: 'Incident date and time',
                    value: dateFormat.format(
                      record.incidentDateTime!.toLocal(),
                    ),
                  ),
                _MetadataRow(
                  icon: LucideIcons.clock3,
                  label: 'Created',
                  value: dateFormat.format(record.createdAt.toLocal()),
                ),
                _MetadataRow(
                  icon: LucideIcons.history,
                  label: 'Last updated',
                  value: dateFormat.format(record.updatedAt.toLocal()),
                ),
                if (details.categoryName != null)
                  _MetadataRow(
                    icon: LucideIcons.tag,
                    label: 'Category',
                    value: details.categoryName!,
                  ),
                if (details.folderName != null)
                  _MetadataRow(
                    icon: LucideIcons.folder,
                    label: 'Folder',
                    value: details.folderName!,
                  ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _MetadataRow extends StatelessWidget {
  const _MetadataRow({
    required this.icon,
    required this.label,
    required this.value,
  });

  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 18, color: colors.onSurfaceVariant),
          const SizedBox(width: 12),
          SizedBox(
            width: 150,
            child: Text(
              label,
              style: Theme.of(context).textTheme.bodyMedium
                  ?.copyWith(color: colors.onSurfaceVariant),
            ),
          ),
          Expanded(child: SelectableText(value)),
        ],
      ),
    );
  }
}

class _DetailsMessage extends StatelessWidget {
  const _DetailsMessage({
    required this.title,
    required this.message,
    required this.action,
  });

  final String title;
  final String message;
  final Widget action;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(title, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 8),
          Text(message, textAlign: TextAlign.center),
          const SizedBox(height: 16),
          action,
        ],
      ),
    );
  }
}

void _showMessage(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));
}

void _invalidateRecordLists(WidgetRef ref) {
  ref.invalidate(recentRecordsProvider);
  ref.invalidate(searchResultsProvider);
  ref.invalidate(recordCollectionProvider);
  ref.invalidate(folderRecordsProvider);
  ref.invalidate(categoryRecordsProvider);
}

String _recordTypeLabel(RecordType type) => switch (type) {
  RecordType.note => 'Note',
  RecordType.reference => 'Reference',
  RecordType.incident => 'Incident Report',
};

IconData _iconFor(RecordType type) => switch (type) {
  RecordType.note => LucideIcons.notebookPen,
  RecordType.reference => LucideIcons.bookOpen,
  RecordType.incident => LucideIcons.fileWarning,
};
