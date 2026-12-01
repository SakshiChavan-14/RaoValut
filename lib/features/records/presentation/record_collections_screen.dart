import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/database/app_database.dart';
import '../../categories/presentation/category_providers.dart';
import '../../folders/presentation/folder_providers.dart';
import '../../../providers/repositories_provider.dart';
import 'record_list_tile.dart';
import 'record_providers.dart';
import 'search_providers.dart';

enum RecordCollection { favourites, archive, trash }

final recordCollectionProvider =
    FutureProvider.family<List<Record>, RecordCollection>((ref, collection) {
      final repository = ref.watch(recordsRepositoryProvider);
      return switch (collection) {
        RecordCollection.favourites => repository.listFavouriteRecords(
          limit: 1000,
        ),
        RecordCollection.archive => repository.listArchivedRecords(limit: 1000),
        RecordCollection.trash => repository.listTrashedRecords(limit: 1000),
      };
    });

class RecordCollectionsScreen extends ConsumerWidget {
  const RecordCollectionsScreen({required this.collection, super.key});

  final RecordCollection collection;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final records = ref.watch(recordCollectionProvider(collection));
    final title = switch (collection) {
      RecordCollection.favourites => 'Favourites',
      RecordCollection.archive => 'Archive',
      RecordCollection.trash => 'Trash',
    };
    final emptyMessage = switch (collection) {
      RecordCollection.favourites => 'No favourite records yet.',
      RecordCollection.archive => 'No archived records.',
      RecordCollection.trash => 'Trash is empty.',
    };

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 960),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(24, 24, 24, 40),
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    title,
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                ),
                if (collection == RecordCollection.trash)
                  records.maybeWhen(
                    data: (items) => items.isEmpty
                        ? const SizedBox.shrink()
                        : OutlinedButton.icon(
                            key: const Key('empty-trash-button'),
                            onPressed: () => _emptyTrash(context, ref, items),
                            icon: const Icon(LucideIcons.trash2),
                            label: const Text('Empty Trash'),
                          ),
                    orElse: () => const SizedBox.shrink(),
                  ),
              ],
            ),
            const SizedBox(height: 20),
            records.when(
              loading: () => const Center(
                child: CircularProgressIndicator(
                  semanticsLabel: 'Loading records',
                ),
              ),
              error: (error, stackTrace) => _LoadError(
                message: '$title could not be loaded: $error',
                onRetry: () =>
                    ref.invalidate(recordCollectionProvider(collection)),
              ),
              data: (items) => items.isEmpty
                  ? _EmptyState(title: emptyMessage)
                  : Column(
                      children: [
                        for (final record in items)
                          RecordListTile(
                            record: record,
                            statusLabel:
                                collection == RecordCollection.favourites
                                ? null
                                : collection == RecordCollection.archive
                                ? 'Archived'
                                : 'In Trash',
                            trailing: _recordActions(context, ref, record),
                            onTap: collection == RecordCollection.trash
                                ? null
                                : () async {
                                    await context.push<void>(
                                      '/records/${record.id}',
                                    );
                                    if (context.mounted) {
                                      ref.invalidate(
                                        recordCollectionProvider(collection),
                                      );
                                    }
                                  },
                          ),
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _recordActions(BuildContext context, WidgetRef ref, Record record) {
    return switch (collection) {
      RecordCollection.favourites => IconButton(
        key: Key('remove-favourite-${record.id}'),
        tooltip: 'Remove from favourites',
        icon: const Icon(LucideIcons.heartOff),
        onPressed: () => _perform(
          context,
          ref,
          () => ref.read(recordsRepositoryProvider).unmarkFavourite(record.id),
          'Removed from favourites.',
        ),
      ),
      RecordCollection.archive => TextButton(
        key: Key('restore-archive-${record.id}'),
        onPressed: () => _perform(
          context,
          ref,
          () => ref.read(recordsRepositoryProvider).unarchiveRecord(record.id),
          'Record restored from Archive.',
        ),
        child: const Text('Restore'),
      ),
      RecordCollection.trash => Wrap(
        spacing: 4,
        children: [
          TextButton(
            key: Key('restore-trash-${record.id}'),
            onPressed: () => _perform(
              context,
              ref,
              () => ref
                  .read(recordsRepositoryProvider)
                  .restoreFromTrash(record.id),
              'Record restored from Trash.',
            ),
            child: const Text('Restore'),
          ),
          IconButton(
            key: Key('delete-permanently-${record.id}'),
            tooltip: 'Delete permanently',
            icon: const Icon(LucideIcons.trash),
            onPressed: () => _deletePermanently(context, ref, record.id),
          ),
        ],
      ),
    };
  }

  Future<void> _perform(
    BuildContext context,
    WidgetRef ref,
    Future<void> Function() operation,
    String message,
  ) async {
    try {
      await operation();
      if (!context.mounted) return;
      _invalidateRecordLists(ref);
      _showMessage(context, message);
    } on Exception catch (error) {
      if (context.mounted) {
        _showMessage(context, 'Record action failed: $error');
      }
    }
  }

  Future<void> _deletePermanently(
    BuildContext context,
    WidgetRef ref,
    String recordId,
  ) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Delete record permanently?'),
        content: const Text(
          'This cannot be undone. The record and its attachment references '
          'will be permanently removed. Local files are not deleted.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            key: const Key('confirm-permanent-delete-button'),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Delete permanently'),
          ),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return;
    await _perform(
      context,
      ref,
      () => ref.read(recordsRepositoryProvider).deletePermanently(recordId),
      'Record permanently deleted.',
    );
  }

  Future<void> _emptyTrash(
    BuildContext context,
    WidgetRef ref,
    List<Record> records,
  ) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Empty Trash?'),
        content: Text(
          'Permanently delete all ${records.length} record(s) in Trash? '
          'This cannot be undone. Local attachment files will not be deleted.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            key: const Key('confirm-empty-trash-button'),
            onPressed: () => Navigator.of(dialogContext).pop(true),
            child: const Text('Empty Trash'),
          ),
        ],
      ),
    );
    if (confirmed != true || !context.mounted) return;

    try {
      await ref.read(recordsRepositoryProvider).emptyTrash();
      if (!context.mounted) return;
      _invalidateRecordLists(ref);
      _showMessage(context, 'Trash emptied.');
    } on Exception catch (error) {
      if (context.mounted) {
        _showMessage(context, 'Trash could not be emptied: $error');
      }
    }
  }
}

void _invalidateRecordLists(WidgetRef ref) {
  ref.invalidate(recordCollectionProvider);
  ref.invalidate(recentRecordsProvider);
  ref.invalidate(searchResultsProvider);
  ref.invalidate(folderRecordsProvider);
  ref.invalidate(categoryRecordsProvider);
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(32),
      child: Center(
        child: Text(title, style: Theme.of(context).textTheme.titleLarge),
      ),
    ),
  );
}

class _LoadError extends StatelessWidget {
  const _LoadError({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        children: [
          Text(message),
          TextButton(onPressed: onRetry, child: const Text('Try again')),
        ],
      ),
    ),
  );
}

void _showMessage(BuildContext context, String message) {
  ScaffoldMessenger.of(context)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(message)));
}
