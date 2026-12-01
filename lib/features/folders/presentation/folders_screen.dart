import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/database/app_database.dart';
import '../../records/presentation/record_list_tile.dart';
import '../../records/presentation/record_providers.dart';
import '../../../providers/repositories_provider.dart';
import '../domain/folder_node.dart';
import 'folder_providers.dart';

class FoldersScreen extends ConsumerWidget {
  const FoldersScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final folders = ref.watch(folderTreeProvider);
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 1000),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(24, 24, 24, 40),
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'Folders',
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                ),
                FilledButton.icon(
                  key: const Key('create-folder-button'),
                  onPressed: () => _createFolder(context, ref),
                  icon: const Icon(LucideIcons.folderPlus),
                  label: const Text('New folder'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'Organize records into folders and nested subfolders.',
              style: Theme.of(context).textTheme.bodyLarge,
            ),
            const SizedBox(height: 24),
            folders.when(
              loading: () => const Center(
                child: CircularProgressIndicator(
                  semanticsLabel: 'Loading folders',
                ),
              ),
              error: (error, stackTrace) => _LoadError(
                message: 'Folders could not be loaded: $error',
                onRetry: () => ref.invalidate(folderTreeProvider),
              ),
              data: (items) => Column(
                children: [
                  for (final folder in items)
                    _FolderNodeTile(node: folder, depth: 0),
                  Padding(
                    padding: const EdgeInsets.only(top: 16, bottom: 8),
                    child: Text(
                      'Unfiled records',
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  const _FolderRecordsSection(folderId: null),
                  if (items.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 24),
                      child: Text('No folders yet. Create one to get started.'),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _createFolder(BuildContext context, WidgetRef ref) async {
    final name = await _showFolderNameDialog(context, title: 'Create folder');
    if (name == null || !context.mounted) return;
    try {
      await ref.read(foldersRepositoryProvider).createFolder(name: name);
      if (!context.mounted) return;
      ref.invalidate(folderTreeProvider);
      _showMessage(context, 'Folder created.');
    } on Exception catch (error) {
      if (context.mounted) {
        _showMessage(context, 'Folder could not be created: $error');
      }
    }
  }
}

class _FolderNodeTile extends ConsumerWidget {
  const _FolderNodeTile({required this.node, required this.depth});

  final FolderNode node;
  final int depth;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final folder = node.folder;
    return Card(
      margin: EdgeInsets.only(left: depth * 14.0, bottom: 8),
      clipBehavior: Clip.antiAlias,
      child: ExpansionTile(
        key: PageStorageKey('folder-${folder.id}'),
        leading: const Icon(LucideIcons.folder),
        title: Text(folder.displayName),
        subtitle: Text(
          node.children.isEmpty
              ? 'Folder'
              : '${node.children.length} subfolder(s)',
        ),
        trailing: PopupMenuButton<String>(
          key: Key('folder-actions-${folder.id}'),
          tooltip: 'Folder actions',
          onSelected: (action) => _handleAction(context, ref, action),
          itemBuilder: (context) => const [
            PopupMenuItem(value: 'create-child', child: Text('New subfolder')),
            PopupMenuItem(value: 'rename', child: Text('Rename')),
            PopupMenuItem(value: 'delete', child: Text('Delete')),
          ],
        ),
        children: [
          _FolderRecordsSection(folderId: folder.id),
          for (final child in node.children)
            _FolderNodeTile(node: child, depth: depth + 1),
        ],
      ),
    );
  }

  Future<void> _handleAction(
    BuildContext context,
    WidgetRef ref,
    String action,
  ) async {
    try {
      final repository = ref.read(foldersRepositoryProvider);
      if (action == 'create-child') {
        final name = await _showFolderNameDialog(
          context,
          title: 'Create subfolder',
        );
        if (name == null || !context.mounted) return;
        await repository.createFolder(name: name, parentId: node.folder.id);
        if (!context.mounted) return;
        ref.invalidate(folderTreeProvider);
        _showMessage(context, 'Subfolder created.');
      } else if (action == 'rename') {
        final name = await _showFolderNameDialog(
          context,
          title: 'Rename folder',
          initialValue: node.folder.displayName,
        );
        if (name == null || !context.mounted) return;
        await repository.renameFolder(node.folder.id, name);
        if (!context.mounted) return;
        ref.invalidate(folderTreeProvider);
        _showMessage(context, 'Folder renamed.');
      } else if (action == 'delete') {
        await _deleteFolder(context, ref);
      }
    } on Exception catch (error) {
      if (context.mounted) {
        _showMessage(context, 'Folder operation failed: $error');
      }
    }
  }

  Future<void> _deleteFolder(BuildContext context, WidgetRef ref) async {
    final folders = ref.read(foldersRepositoryProvider);
    final records = ref.read(recordsRepositoryProvider);
    final affectedRecords = await records.listRecords(
      folderId: node.folder.id,
      limit: 10000,
      includeArchived: true,
      includeTrashed: true,
    );
    final children = await folders.listFolders(parentId: node.folder.id);
    if (!context.mounted) return;

    var moveRecordsToParent = node.folder.parentId != null;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: const Text('Delete folder?'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'This folder contains ${affectedRecords.length} record(s) '
                'and ${children.length} subfolder(s). Records will be kept '
                'and subfolders moved up one level.',
              ),
              if (affectedRecords.isNotEmpty &&
                  node.folder.parentId != null) ...[
                const SizedBox(height: 12),
                DropdownButtonFormField<bool>(
                  initialValue: moveRecordsToParent,
                  decoration: const InputDecoration(labelText: 'For records'),
                  items: const [
                    DropdownMenuItem(
                      value: true,
                      child: Text('Move records to the parent folder'),
                    ),
                    DropdownMenuItem(
                      value: false,
                      child: Text('Unfile the records'),
                    ),
                  ],
                  onChanged: (value) {
                    if (value != null) {
                      setDialogState(() => moveRecordsToParent = value);
                    }
                  },
                ),
              ],
              if (node.folder.parentId == null && affectedRecords.isNotEmpty)
                const Padding(
                  padding: EdgeInsets.only(top: 12),
                  child: Text('Records will be unfiled.'),
                ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              key: const Key('confirm-folder-delete-button'),
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: const Text('Move contents and delete'),
            ),
          ],
        ),
      ),
    );
    if (confirmed != true || !context.mounted) return;

    await folders.deleteFolderSafely(
      node.folder.id,
      moveRecordsToParent: moveRecordsToParent,
    );
    if (!context.mounted) return;
    ref.invalidate(folderTreeProvider);
    ref.invalidate(folderRecordsProvider);
    _showMessage(context, 'Folder deleted; its records were preserved.');
  }
}

class _FolderRecordsSection extends ConsumerWidget {
  const _FolderRecordsSection({required this.folderId});

  final String? folderId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final records = ref.watch(folderRecordsProvider(folderId));
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      child: records.when(
        loading: () => const LinearProgressIndicator(),
        error: (error, stackTrace) =>
            Text('Records could not be loaded: $error'),
        data: (items) => Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (items.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 12),
                child: Text(
                  folderId == null
                      ? 'No unfiled records.'
                      : 'No records in this folder.',
                ),
              )
            else
              for (final record in items)
                RecordListTile(
                  record: record,
                  statusLabel: record.archivedAt == null ? null : 'Archived',
                  trailing: IconButton(
                    key: Key('move-record-${record.id}'),
                    tooltip: 'Move record to another folder',
                    onPressed: () => _moveRecord(context, ref, record.id),
                    icon: const Icon(LucideIcons.folderInput),
                  ),
                ),
          ],
        ),
      ),
    );
  }

  Future<void> _moveRecord(
    BuildContext context,
    WidgetRef ref,
    String recordId,
  ) async {
    late final List<Folder> folders;
    try {
      folders = await ref.read(foldersRepositoryProvider).listFolders();
    } on Exception catch (error) {
      if (context.mounted) {
        _showMessage(context, 'Folders could not be loaded: $error');
      }
      return;
    }
    if (!context.mounted) return;
    String? destinationId = folderId;
    final decision = await showDialog<_FolderMoveDecision>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: const Text('Move record'),
          content: DropdownButtonFormField<String?>(
            key: const Key('record-folder-destination'),
            initialValue: destinationId,
            decoration: const InputDecoration(labelText: 'Destination folder'),
            items: [
              const DropdownMenuItem<String?>(
                value: null,
                child: Text('Unfiled'),
              ),
              for (final folder in folders)
                DropdownMenuItem<String?>(
                  value: folder.id,
                  child: Text(folder.displayName),
                ),
            ],
            onChanged: (value) => setDialogState(() => destinationId = value),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(),
              child: const Text('Cancel'),
            ),
            FilledButton(
              key: const Key('confirm-record-move-button'),
              onPressed: () =>
                  Navigator.of(dialogContext)
                      .pop(_FolderMoveDecision(folderId: destinationId)),
              child: const Text('Move'),
            ),
          ],
        ),
      ),
    );
    if (decision == null || !context.mounted) return;

    try {
      await ref
          .read(foldersRepositoryProvider)
          .moveRecordToFolder(recordId: recordId, folderId: decision.folderId);
      if (!context.mounted) return;
      ref.invalidate(folderRecordsProvider);
      ref.invalidate(recentRecordsProvider);
      _showMessage(context, 'Record moved.');
    } on Exception catch (error) {
      if (context.mounted) {
        _showMessage(context, 'Record could not be moved: $error');
      }
    }
  }
}

class _FolderMoveDecision {
  const _FolderMoveDecision({required this.folderId});

  final String? folderId;
}

Future<String?> _showFolderNameDialog(
  BuildContext context, {
  required String title,
  String initialValue = '',
}) {
  final formKey = GlobalKey<FormState>();
  String? enteredName;
  return showDialog<String>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      title: Text(title),
      content: Form(
        key: formKey,
        child: TextFormField(
          key: const Key('folder-name-field'),
          initialValue: initialValue,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Folder name'),
          validator: (value) =>
              value == null || value.trim().isEmpty ? 'Enter a name.' : null,
          onSaved: (value) => enteredName = value?.trim(),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(dialogContext).pop(),
          child: const Text('Cancel'),
        ),
        FilledButton(
          key: const Key('save-folder-name-button'),
          onPressed: () {
            if (formKey.currentState!.validate()) {
              formKey.currentState!.save();
              Navigator.of(dialogContext).pop(enteredName);
            }
          },
          child: const Text('Save'),
        ),
      ],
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
