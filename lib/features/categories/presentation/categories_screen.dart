import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/database/app_database.dart';
import '../../../providers/repositories_provider.dart';
import '../../records/presentation/record_list_tile.dart';
import '../domain/category_node.dart';
import 'category_providers.dart';

class CategoriesScreen extends ConsumerStatefulWidget {
  const CategoriesScreen({super.key});

  @override
  ConsumerState<CategoriesScreen> createState() => _CategoriesScreenState();
}

class _CategoriesScreenState extends ConsumerState<CategoriesScreen> {
  String? _selectedCategoryId;

  @override
  Widget build(BuildContext context) {
    final categories = ref.watch(categoryTreeProvider);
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
                    'Categories',
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                ),
                FilledButton.icon(
                  key: const Key('create-category-button'),
                  onPressed: () => _createCategory(null),
                  icon: const Icon(LucideIcons.tag),
                  label: const Text('New category'),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              'Create neutral categories and nested subcategories for records.',
              style: Theme.of(context).textTheme.bodyLarge,
            ),
            const SizedBox(height: 24),
            categories.when(
              loading: () => const Center(
                child: CircularProgressIndicator(
                  semanticsLabel: 'Loading categories',
                ),
              ),
              error: (error, stackTrace) => _LoadError(
                message: 'Categories could not be loaded: $error',
                onRetry: () => ref.invalidate(categoryTreeProvider),
              ),
              data: (items) => Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  for (final node in items)
                    _CategoryNodeTile(
                      node: node,
                      depth: 0,
                      selectedId: _selectedCategoryId,
                      onSelect: (category) {
                        setState(() => _selectedCategoryId = category.id);
                      },
                      onCreateChild: _createCategory,
                      onRename: _renameCategory,
                      onDelete: _deleteCategory,
                    ),
                  if (items.isEmpty)
                    const Padding(
                      padding: EdgeInsets.symmetric(vertical: 24),
                      child: Text(
                        'No categories yet. Create one to organize records.',
                      ),
                    ),
                  if (_selectedCategoryId != null) ...[
                    const SizedBox(height: 24),
                    _CategoryRecordsSection(categoryId: _selectedCategoryId!),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _createCategory(String? parentId) async {
    final name = await _showCategoryNameDialog(
      context,
      title: parentId == null ? 'Create category' : 'Create subcategory',
    );
    if (name == null || !mounted) return;
    try {
      final id = await ref
          .read(categoriesRepositoryProvider)
          .createCategory(name: name, parentCategoryId: parentId);
      if (!mounted) return;
      ref.invalidate(categoryTreeProvider);
      setState(() => _selectedCategoryId = id);
      _showMessage(
        context,
        parentId == null ? 'Category created.' : 'Subcategory created.',
      );
    } on Exception catch (error) {
      if (mounted && context.mounted) {
        _showMessage(context, 'Category could not be created: $error');
      }
    }
  }

  Future<void> _renameCategory(Category category) async {
    final name = await _showCategoryNameDialog(
      context,
      title: 'Rename category',
      initialValue: category.displayName,
    );
    if (name == null || !mounted) return;
    try {
      await ref
          .read(categoriesRepositoryProvider)
          .renameCategory(category.id, name);
      if (!mounted) return;
      ref.invalidate(categoryTreeProvider);
      _showMessage(context, 'Category renamed.');
    } on Exception catch (error) {
      if (mounted && context.mounted) {
        _showMessage(context, 'Category could not be renamed: $error');
      }
    }
  }

  Future<void> _deleteCategory(Category category) async {
    final repository = ref.read(categoriesRepositoryProvider);
    late final List<Record> affected;
    try {
      affected = await ref
          .read(recordsRepositoryProvider)
          .listRecordsForCategory(
            categoryId: category.id,
            limit: 10000,
            includeArchived: true,
            includeTrashed: true,
          );
    } on Exception catch (error) {
      if (mounted && context.mounted) {
        _showMessage(context, 'Category records could not be loaded: $error');
      }
      return;
    }
    if (!mounted) return;

    var moveRecordsToParent = true;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: const Text('Delete category?'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'This category has ${affected.length} associated record(s). '
                'Its subcategories will be promoted one level and records '
                'will remain.',
              ),
              if (affected.isNotEmpty && category.parentCategoryId != null) ...[
                const SizedBox(height: 12),
                DropdownButtonFormField<bool>(
                  initialValue: moveRecordsToParent,
                  decoration: const InputDecoration(labelText: 'For records'),
                  items: const [
                    DropdownMenuItem(
                      value: true,
                      child: Text('Move assignments to the parent'),
                    ),
                    DropdownMenuItem(
                      value: false,
                      child: Text('Remove category assignments'),
                    ),
                  ],
                  onChanged: (value) {
                    if (value != null) {
                      setDialogState(() => moveRecordsToParent = value);
                    }
                  },
                ),
              ],
              if (category.parentCategoryId == null &&
                  affected.any((record) => record.categoryId == category.id))
                const Padding(
                  padding: EdgeInsets.only(top: 12),
                  child: Text(
                    'Records assigned directly to this top-level category '
                    'will become uncategorized.',
                  ),
                ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(false),
              child: const Text('Cancel'),
            ),
            FilledButton(
              key: const Key('confirm-category-delete-button'),
              onPressed: () => Navigator.of(dialogContext).pop(true),
              child: const Text('Preserve records and delete'),
            ),
          ],
        ),
      ),
    );
    if (confirmed != true || !mounted) return;

    try {
      await repository.deleteCategorySafely(
        category.id,
        moveRecordsToParent: moveRecordsToParent,
      );
      if (!mounted) return;
      ref.invalidate(categoryTreeProvider);
      ref.invalidate(categoryRecordsProvider);
      setState(() {
        if (_selectedCategoryId == category.id) {
          _selectedCategoryId = category.parentCategoryId;
        }
      });
      _showMessage(context, 'Category deleted; records were preserved.');
    } on Exception catch (error) {
      if (mounted && context.mounted) {
        _showMessage(context, 'Category could not be deleted: $error');
      }
    }
  }
}

class _CategoryNodeTile extends StatelessWidget {
  const _CategoryNodeTile({
    required this.node,
    required this.depth,
    required this.selectedId,
    required this.onSelect,
    required this.onCreateChild,
    required this.onRename,
    required this.onDelete,
  });

  final CategoryNode node;
  final int depth;
  final String? selectedId;
  final ValueChanged<Category> onSelect;
  final ValueChanged<String?> onCreateChild;
  final ValueChanged<Category> onRename;
  final ValueChanged<Category> onDelete;

  @override
  Widget build(BuildContext context) {
    final category = node.category;
    return Padding(
      padding: EdgeInsets.only(left: depth * 14.0, bottom: 8),
      child: Column(
        children: [
          Card(
            child: ListTile(
              selected: selectedId == category.id,
              leading: const Icon(LucideIcons.tag),
              title: Text(category.displayName),
              subtitle: Text(
                category.isBuiltIn ? 'System category' : 'Custom category',
              ),
              onTap: () => onSelect(category),
              trailing: PopupMenuButton<String>(
                key: Key('category-actions-${category.id}'),
                tooltip: 'Category actions',
                onSelected: (action) {
                  if (action == 'create-child') {
                    onCreateChild(category.id);
                  } else if (action == 'rename') {
                    onRename(category);
                  } else if (action == 'delete') {
                    onDelete(category);
                  }
                },
                itemBuilder: (context) => [
                  const PopupMenuItem(
                    value: 'create-child',
                    child: Text('New subcategory'),
                  ),
                  if (!category.isBuiltIn) ...[
                    const PopupMenuItem(value: 'rename', child: Text('Rename')),
                    const PopupMenuItem(value: 'delete', child: Text('Delete')),
                  ],
                ],
              ),
            ),
          ),
          for (final child in node.children)
            _CategoryNodeTile(
              node: child,
              depth: depth + 1,
              selectedId: selectedId,
              onSelect: onSelect,
              onCreateChild: onCreateChild,
              onRename: onRename,
              onDelete: onDelete,
            ),
        ],
      ),
    );
  }
}

class _CategoryRecordsSection extends ConsumerWidget {
  const _CategoryRecordsSection({required this.categoryId});

  final String categoryId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final category = ref.watch(categoryRecordsProvider(categoryId));
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Records in this category',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 12),
            category.when(
              loading: () => const LinearProgressIndicator(),
              error: (error, stackTrace) =>
                  Text('Records could not be loaded: $error'),
              data: (records) => records.isEmpty
                  ? const Text('No records are assigned to this category.')
                  : Column(
                      children: [
                        for (final record in records)
                          RecordListTile(
                            record: record,
                            statusLabel: record.archivedAt == null
                                ? null
                                : 'Archived',
                          ),
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

Future<String?> _showCategoryNameDialog(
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
          key: const Key('category-name-field'),
          initialValue: initialValue,
          autofocus: true,
          decoration: const InputDecoration(labelText: 'Category name'),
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
          key: const Key('save-category-name-button'),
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
