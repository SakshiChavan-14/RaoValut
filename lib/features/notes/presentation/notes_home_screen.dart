import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';

import '../../../core/database/tables/records.dart';
import '../../records/presentation/record_providers.dart';

class NotesHomeScreen extends ConsumerWidget {
  const NotesHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final colors = Theme.of(context).colorScheme;
    final records = ref.watch(recentRecordsProvider);

    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 960),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(24, 28, 24, 40),
          children: [
            Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Your records',
                        style: Theme.of(context).textTheme.headlineMedium,
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Notes, references, and incident reports in one place.',
                        style: Theme.of(context).textTheme.bodyLarge
                            ?.copyWith(color: colors.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 16),
                FilledButton.icon(
                  key: const Key('add-record-button'),
                  onPressed: () async {
                    await context.push<String>('/records/new');
                    if (context.mounted) {
                      ref.invalidate(recentRecordsProvider);
                    }
                  },
                  icon: const Icon(LucideIcons.plus),
                  label: const Text('Add Record'),
                ),
              ],
            ),
            const SizedBox(height: 32),
            Text(
              'Recent records',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 12),
            records.when(
              loading: () => const Padding(
                padding: EdgeInsets.symmetric(vertical: 48),
                child: Center(
                  child: CircularProgressIndicator(
                    semanticsLabel: 'Loading records',
                  ),
                ),
              ),
              error: (error, stackTrace) => _LoadError(
                message: 'Records could not be loaded: $error',
                onRetry: () => ref.invalidate(recentRecordsProvider),
              ),
              data: (items) {
                if (items.isEmpty) {
                  return _EmptyRecords(
                    onAdd: () async {
                      await context.push<String>('/records/new');
                      if (context.mounted) {
                        ref.invalidate(recentRecordsProvider);
                      }
                    },
                  );
                }
                return Column(
                  children: [
                    for (final record in items)
                      Card(
                        clipBehavior: Clip.antiAlias,
                        child: ListTile(
                          key: ValueKey('record-${record.id}'),
                          contentPadding: const EdgeInsets.symmetric(
                            horizontal: 20,
                            vertical: 8,
                          ),
                          leading: CircleAvatar(
                            backgroundColor: colors.secondaryContainer,
                            foregroundColor: colors.onSecondaryContainer,
                            child: Icon(_iconFor(record.recordType)),
                          ),
                          title: Text(
                            record.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          subtitle: Padding(
                            padding: const EdgeInsets.only(top: 5),
                            child: Text(
                              '${_labelFor(record.recordType)} · '
                              '${DateFormat.yMMMd().format(record.createdAt.toLocal())}',
                            ),
                          ),
                          trailing: const Icon(LucideIcons.chevronRight),
                          onTap: () async {
                            await context.push<void>('/records/${record.id}');
                            if (context.mounted) {
                              ref.invalidate(recentRecordsProvider);
                            }
                          },
                        ),
                      ),
                  ],
                );
              },
            ),
          ],
        ),
      ),
    );
  }
}

class _EmptyRecords extends StatelessWidget {
  const _EmptyRecords({required this.onAdd});

  final VoidCallback onAdd;

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 40),
        child: Column(
          children: [
            Container(
              width: 76,
              height: 76,
              decoration: BoxDecoration(
                color: colors.primaryContainer,
                borderRadius: BorderRadius.circular(24),
              ),
              child: Icon(
                LucideIcons.notebookPen,
                size: 34,
                color: colors.onPrimaryContainer,
              ),
            ),
            const SizedBox(height: 22),
            Text(
              'No records yet',
              style: Theme.of(context).textTheme.headlineSmall,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 8),
            Text(
              'Create a note, reference, or incident report to get started.',
              style: Theme.of(context).textTheme.bodyLarge
                  ?.copyWith(color: colors.onSurfaceVariant),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 20),
            FilledButton.icon(
              onPressed: onAdd,
              icon: const Icon(LucideIcons.plus),
              label: const Text('Add your first record'),
            ),
          ],
        ),
      ),
    );
  }
}

class _LoadError extends StatelessWidget {
  const _LoadError({required this.message, required this.onRetry});

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(message),
            const SizedBox(height: 12),
            TextButton.icon(
              onPressed: onRetry,
              icon: const Icon(LucideIcons.refreshCw),
              label: const Text('Try again'),
            ),
          ],
        ),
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
