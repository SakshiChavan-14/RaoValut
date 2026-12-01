import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/tables/records.dart';
import '../../categories/presentation/category_providers.dart';
import '../../folders/presentation/folder_providers.dart';
import '../../../providers/repositories_provider.dart';
import 'record_collections_screen.dart';
import '../domain/record_update.dart';
import 'record_providers.dart';
import 'search_providers.dart';

class RecordFormScreen extends ConsumerStatefulWidget {
  const RecordFormScreen({super.key, this.recordId});

  final String? recordId;

  @override
  ConsumerState<RecordFormScreen> createState() => _RecordFormScreenState();
}

class _RecordFormScreenState extends ConsumerState<RecordFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _titleController = TextEditingController();
  final _contentController = TextEditingController();

  late final Future<void> _loadFuture;
  List<Category> _categories = const [];
  List<Folder> _folders = const [];
  Record? _record;
  bool _notFound = false;
  bool _isSaving = false;
  RecordType _recordType = RecordType.note;
  String? _categoryId;
  String? _subcategoryId;
  String? _folderId;
  DateTime? _incidentDateTime;
  bool _categoryChanged = false;
  bool _subcategoryChanged = false;
  bool _folderChanged = false;
  bool _incidentDateTimeChanged = false;

  bool get _isEditing => widget.recordId != null;

  @override
  void initState() {
    super.initState();
    _loadFuture = _load();
  }

  @override
  void dispose() {
    _titleController.dispose();
    _contentController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    final categories = await ref
        .read(categoriesRepositoryProvider)
        .getAllCategories();
    final folders = await ref.read(foldersRepositoryProvider).listFolders();
    final record = widget.recordId == null
        ? null
        : await ref
              .read(recordsRepositoryProvider)
              .getRecordById(widget.recordId!);
    if (!mounted) return;

    _categories = categories;
    _folders = folders;
    _record = record;
    if (widget.recordId != null && record == null) {
      _notFound = true;
      return;
    }
    if (record != null) {
      _titleController.text = record.title;
      _contentController.text = record.content;
      _recordType = record.recordType;
      _categoryId = record.categoryId;
      _subcategoryId = record.subcategoryId;
      _folderId = record.folderId;
      _incidentDateTime = record.incidentDateTime;
    }
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<void>(
      future: _loadFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState != ConnectionState.done) {
          return const Center(
            child: CircularProgressIndicator(
              semanticsLabel: 'Loading record form',
            ),
          );
        }
        if (snapshot.hasError) {
          return _FormMessage(
            title: 'Record form could not be loaded',
            message: snapshot.error.toString(),
            onBack: () => context.go('/'),
          );
        }
        if (_notFound) {
          return _FormMessage(
            title: 'Record not found',
            message: 'It may have been permanently deleted.',
            onBack: () => context.go('/'),
          );
        }
        return _buildForm(context);
      },
    );
  }

  Widget _buildForm(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 820),
        child: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(24, 20, 24, 40),
            children: [
              Text(
                _isEditing ? 'Edit Record' : 'Create Record',
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              const SizedBox(height: 8),
              Text(
                _isEditing
                    ? 'Update the details you want to change.'
                    : 'Add a note, reference, or incident report.',
                style: Theme.of(context).textTheme.bodyLarge
                    ?.copyWith(color: colors.onSurfaceVariant),
              ),
              const SizedBox(height: 24),
              TextFormField(
                key: const Key('record-title-field'),
                controller: _titleController,
                autofocus: false,
                textCapitalization: TextCapitalization.sentences,
                decoration: const InputDecoration(
                  labelText: 'Title',
                  hintText: 'Give this record a clear title',
                  border: OutlineInputBorder(),
                ),
                validator: (value) => value == null || value.trim().isEmpty
                    ? 'Enter a title.'
                    : null,
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<RecordType>(
                key: const Key('record-type-dropdown'),
                initialValue: _recordType,
                decoration: const InputDecoration(
                  labelText: 'Record type',
                  border: OutlineInputBorder(),
                ),
                items: [
                  for (final type in RecordType.values)
                    DropdownMenuItem(
                      value: type,
                      child: Text(_recordTypeLabel(type)),
                    ),
                ],
                onChanged: (type) {
                  if (type != null) setState(() => _recordType = type);
                },
              ),
              const SizedBox(height: 16),
              TextFormField(
                key: const Key('record-content-field'),
                controller: _contentController,
                textCapitalization: TextCapitalization.sentences,
                minLines: 5,
                maxLines: 12,
                decoration: const InputDecoration(
                  labelText: 'Content',
                  hintText: 'Add details or notes (optional)',
                  alignLabelWithHint: true,
                  border: OutlineInputBorder(),
                ),
              ),
              if (_recordType == RecordType.incident) ...[
                const SizedBox(height: 16),
                _incidentDateField(context),
              ],
              const SizedBox(height: 16),
              DropdownButtonFormField<String?>(
                key: const Key('record-category-dropdown'),
                initialValue: _categoryId,
                hint: const Text('No category'),
                decoration: const InputDecoration(
                  labelText: 'Category (optional)',
                  border: OutlineInputBorder(),
                ),
                items: [
                  const DropdownMenuItem<String?>(
                    value: null,
                    child: Text('No category'),
                  ),
                  for (final category in _categories)
                    DropdownMenuItem<String?>(
                      value: category.id,
                      child: Text(_categoryLabel(category)),
                    ),
                ],
                onChanged: (id) {
                  setState(() {
                    _categoryId = id;
                    _categoryChanged = true;
                    if (!_categories.any(
                      (category) =>
                          category.id == _subcategoryId &&
                          category.parentCategoryId == id,
                    )) {
                      _subcategoryId = null;
                      _subcategoryChanged = true;
                    }
                  });
                },
              ),
              if (_categoryId != null) ...[
                const SizedBox(height: 16),
                DropdownButtonFormField<String?>(
                  key: const Key('record-subcategory-dropdown'),
                  initialValue: _subcategoryId,
                  hint: const Text('No subcategory'),
                  decoration: const InputDecoration(
                    labelText: 'Subcategory (optional)',
                    border: OutlineInputBorder(),
                  ),
                  items: [
                    const DropdownMenuItem<String?>(
                      value: null,
                      child: Text('No subcategory'),
                    ),
                    for (final category in _categories.where(
                      (item) => item.parentCategoryId == _categoryId,
                    ))
                      DropdownMenuItem<String?>(
                        value: category.id,
                        child: Text(category.displayName),
                      ),
                  ],
                  onChanged: (id) {
                    setState(() {
                      _subcategoryId = id;
                      _subcategoryChanged = true;
                    });
                  },
                ),
              ],
              const SizedBox(height: 16),
              DropdownButtonFormField<String?>(
                key: const Key('record-folder-dropdown'),
                initialValue: _folderId,
                hint: const Text('No folder'),
                decoration: const InputDecoration(
                  labelText: 'Folder (optional)',
                  border: OutlineInputBorder(),
                ),
                items: [
                  const DropdownMenuItem<String?>(
                    value: null,
                    child: Text('No folder'),
                  ),
                  for (final folder in _folders)
                    DropdownMenuItem<String?>(
                      value: folder.id,
                      child: Text(_folderLabel(folder)),
                    ),
                ],
                onChanged: (id) {
                  setState(() {
                    _folderId = id;
                    _folderChanged = true;
                  });
                },
              ),
              const SizedBox(height: 24),
              Align(
                alignment: Alignment.centerRight,
                child: Wrap(
                  spacing: 12,
                  runSpacing: 8,
                  alignment: WrapAlignment.end,
                  children: [
                    OutlinedButton(
                      onPressed: _isSaving ? null : () => context.pop(),
                      child: const Text('Cancel'),
                    ),
                    FilledButton.icon(
                      key: const Key('save-record-button'),
                      onPressed: _isSaving ? null : _save,
                      icon: _isSaving
                          ? const SizedBox.square(
                              dimension: 18,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(LucideIcons.check),
                      label: Text(_isEditing ? 'Save changes' : 'Save record'),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _incidentDateField(BuildContext context) {
    final date = _incidentDateTime;
    return InputDecorator(
      decoration: const InputDecoration(
        labelText: 'Incident date and time (optional)',
        border: OutlineInputBorder(),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              date == null
                  ? 'Not set'
                  : DateFormat.yMMMd().add_jm().format(date.toLocal()),
              key: const Key('incident-date-time-value'),
            ),
          ),
          TextButton.icon(
            key: const Key('incident-date-time-button'),
            onPressed: _pickIncidentDateTime,
            icon: const Icon(LucideIcons.calendarClock),
            label: Text(date == null ? 'Choose' : 'Change'),
          ),
          if (date != null)
            IconButton(
              tooltip: 'Clear incident date and time',
              onPressed: () {
                setState(() {
                  _incidentDateTime = null;
                  _incidentDateTimeChanged = true;
                });
              },
              icon: const Icon(LucideIcons.x),
            ),
        ],
      ),
    );
  }

  Future<void> _pickIncidentDateTime() async {
    final current = _incidentDateTime?.toLocal() ?? DateTime.now();
    final today = DateTime.now();
    final firstDate = DateTime(1900);
    final lastDate = DateTime(today.year + 20);
    final initialDate = DateTime(current.year, current.month, current.day);
    final clampedInitialDate = initialDate.isBefore(firstDate)
        ? firstDate
        : initialDate.isAfter(lastDate)
        ? lastDate
        : initialDate;
    final selectedDate = await showDatePicker(
      context: context,
      initialDate: clampedInitialDate,
      firstDate: firstDate,
      lastDate: lastDate,
      helpText: 'Select incident date',
    );
    if (selectedDate == null || !mounted) return;
    final selectedTime = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(current),
      helpText: 'Select incident time',
    );
    if (selectedTime == null || !mounted) return;

    setState(() {
      _incidentDateTime = DateTime(
        selectedDate.year,
        selectedDate.month,
        selectedDate.day,
        selectedTime.hour,
        selectedTime.minute,
      );
      _incidentDateTimeChanged = true;
    });
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _isSaving = true);

    try {
      final repository = ref.read(recordsRepositoryProvider);
      if (_record == null) {
        final id = await repository.createRecord(
          title: _titleController.text.trim(),
          content: _contentController.text,
          recordType: _recordType,
          categoryId: _categoryId,
          subcategoryId: _subcategoryId,
          folderId: _folderId,
          incidentDateTime: _recordType == RecordType.incident
              ? _incidentDateTime
              : null,
        );
        if (!mounted) return;
        _invalidateRecordLists(ref);
        _showMessage('Record created.');
        context.pop(id);
      } else {
        await repository.updateRecord(
          _record!.id,
          RecordUpdate(
            title: _titleController.text.trim(),
            content: _contentController.text,
            recordType: _recordType,
            categoryId: _categoryChanged
                ? FieldPatch<String>.set(_categoryId)
                : const FieldPatch<String>.unchanged(),
            subcategoryId: _subcategoryChanged
                ? FieldPatch<String>.set(_subcategoryId)
                : const FieldPatch<String>.unchanged(),
            folderId: _folderChanged
                ? FieldPatch<String>.set(_folderId)
                : const FieldPatch<String>.unchanged(),
            incidentDateTime: _incidentDateTimeChanged
                ? FieldPatch<DateTime>.set(_incidentDateTime)
                : const FieldPatch<DateTime>.unchanged(),
          ),
        );
        if (!mounted) return;
        _invalidateRecordLists(ref);
        ref.invalidate(recordDetailsProvider(_record!.id));
        _showMessage('Record updated.');
        context.pop(true);
      }
    } on Exception catch (error) {
      if (mounted) _showMessage('Unable to save record: $error', isError: true);
    } on ArgumentError catch (error) {
      if (mounted) _showMessage('Unable to save record: $error', isError: true);
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  String _categoryLabel(Category category) {
    final categoriesById = {for (final item in _categories) item.id: item};
    final names = <String>[category.displayName];
    final visited = <String>{category.id};
    var parentId = category.parentCategoryId;
    while (parentId != null && visited.add(parentId)) {
      final parent = categoriesById[parentId];
      if (parent == null) break;
      names.insert(0, parent.displayName);
      parentId = parent.parentCategoryId;
    }
    return names.join(' / ');
  }

  String _folderLabel(Folder folder) {
    final foldersById = {for (final item in _folders) item.id: item};
    final names = <String>[folder.displayName];
    final visited = <String>{folder.id};
    var parentId = folder.parentId;
    while (parentId != null && visited.add(parentId)) {
      final parent = foldersById[parentId];
      if (parent == null) break;
      names.insert(0, parent.displayName);
      parentId = parent.parentId;
    }
    return names.join(' / ');
  }

  void _showMessage(String message, {bool isError = false}) {
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        SnackBar(
          content: Text(message),
          backgroundColor: isError ? Theme.of(context).colorScheme.error : null,
        ),
      );
  }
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

class _FormMessage extends StatelessWidget {
  const _FormMessage({
    required this.title,
    required this.message,
    required this.onBack,
  });

  final String title;
  final String message;
  final VoidCallback onBack;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(title, style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 8),
            Text(message, textAlign: TextAlign.center),
            const SizedBox(height: 16),
            FilledButton.tonal(
              onPressed: onBack,
              child: const Text('Back to records'),
            ),
          ],
        ),
      ),
    );
  }
}
