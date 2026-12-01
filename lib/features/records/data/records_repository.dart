import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/records_dao.dart';
import '../../../core/database/tables/records.dart';
import '../../../core/errors/repository_exceptions.dart';
import '../domain/record_update.dart';

class RecordsRepository {
  RecordsRepository(this._database) : _dao = _database.recordsDao;

  final AppDatabase _database;
  final RecordsDao _dao;

  Future<String> createRecord({
    required String title,
    required String content,
    required RecordType recordType,
    String? categoryId,
    String? subcategoryId,
    String? folderId,
    DateTime? incidentDateTime,
  }) {
    if (title.trim().isEmpty) {
      throw ArgumentError.value(
        title,
        'title',
        'Record title cannot be empty.',
      );
    }

    return _dao.createRecord(
      title: title.trim(),
      content: content,
      recordType: recordType,
      categoryId: categoryId,
      subcategoryId: subcategoryId,
      folderId: folderId,
      incidentDateTime: incidentDateTime,
    );
  }

  Future<Record?> getRecordById(String id) => _dao.getRecordById(id);

  Future<List<Record>> listRecords({
    int limit = 50,
    int offset = 0,
    String? categoryId,
    String? folderId,
    RecordType? recordType,
    bool? isFavourite,
    bool includeArchived = false,
    bool includeTrashed = false,
    bool unfiledOnly = false,
  }) {
    _validatePagination(limit, offset);
    return _dao.getRecords(
      limit: limit,
      offset: offset,
      categoryId: categoryId,
      folderId: folderId,
      recordType: recordType,
      isFavourite: isFavourite,
      includeArchived: includeArchived,
      includeTrashed: includeTrashed,
      unfiledOnly: unfiledOnly,
    );
  }

  Future<List<Record>> searchRecords(
    String searchTerm, {
    int limit = 50,
    int offset = 0,
    bool includeArchived = false,
    bool includeTrashed = false,
  }) {
    _validatePagination(limit, offset);
    return _dao.searchRecords(
      searchTerm,
      limit: limit,
      offset: offset,
      includeArchived: includeArchived,
      includeTrashed: includeTrashed,
    );
  }

  Future<List<Record>> listRecordsForCategory({
    required String categoryId,
    int limit = 100,
    int offset = 0,
    bool includeArchived = false,
    bool includeTrashed = false,
  }) {
    _validatePagination(limit, offset);
    return _dao.getRecordsForCategory(
      categoryId: categoryId,
      limit: limit,
      offset: offset,
      includeArchived: includeArchived,
      includeTrashed: includeTrashed,
    );
  }

  Future<List<Record>> listFavouriteRecords({int limit = 100, int offset = 0}) {
    _validatePagination(limit, offset);
    return _dao.getFavouriteRecords(limit: limit, offset: offset);
  }

  Future<List<Record>> listArchivedRecords({int limit = 100, int offset = 0}) {
    _validatePagination(limit, offset);
    return _dao.getArchivedRecords(limit: limit, offset: offset);
  }

  Future<List<Record>> listTrashedRecords({int limit = 100, int offset = 0}) {
    _validatePagination(limit, offset);
    return _dao.getTrashedRecords(limit: limit, offset: offset);
  }

  Future<void> updateRecord(String id, RecordUpdate changes) async {
    if (!changes.hasChanges) {
      throw const InvalidOperationException(
        'Update must include at least one field.',
      );
    }
    if (changes.title != null && changes.title!.trim().isEmpty) {
      throw ArgumentError.value(
        changes.title,
        'title',
        'Record title cannot be empty.',
      );
    }

    await _database.transaction(() async {
      final current = await _requireRecord(id);
      final categoryId = changes.categoryId.isSet
          ? changes.categoryId.value
          : current.categoryId;
      final subcategoryId = changes.subcategoryId.isSet
          ? changes.subcategoryId.value
          : current.subcategoryId;
      final folderId = changes.folderId.isSet
          ? changes.folderId.value
          : current.folderId;

      await _dao.validateReferences(
        categoryId: categoryId,
        subcategoryId: subcategoryId,
        folderId: folderId,
      );

      await _dao.updateRecord(
        id,
        RecordsCompanion(
          title: changes.title == null
              ? const Value.absent()
              : Value(changes.title!.trim()),
          content: changes.content == null
              ? const Value.absent()
              : Value(changes.content!),
          recordType: changes.recordType == null
              ? const Value.absent()
              : Value(changes.recordType!),
          categoryId: changes.categoryId.isSet
              ? Value(changes.categoryId.value)
              : const Value.absent(),
          subcategoryId: changes.subcategoryId.isSet
              ? Value(changes.subcategoryId.value)
              : const Value.absent(),
          folderId: changes.folderId.isSet
              ? Value(changes.folderId.value)
              : const Value.absent(),
          incidentDateTime: changes.incidentDateTime.isSet
              ? Value(changes.incidentDateTime.value?.toUtc())
              : const Value.absent(),
        ),
      );
    });
  }

  Future<void> markFavourite(String id) => _updateIfChanged(id, (record) {
    if (record.isFavourite) return null;
    return const RecordsCompanion(isFavourite: Value(true));
  });

  Future<void> unmarkFavourite(String id) => _updateIfChanged(id, (record) {
    if (!record.isFavourite) return null;
    return const RecordsCompanion(isFavourite: Value(false));
  });

  Future<void> archiveRecord(String id) => _updateIfChanged(id, (record) {
    if (record.archivedAt != null) return null;
    return RecordsCompanion(archivedAt: Value(DateTime.now().toUtc()));
  });

  Future<void> unarchiveRecord(String id) => _updateIfChanged(id, (record) {
    if (record.archivedAt == null) return null;
    return const RecordsCompanion(archivedAt: Value(null));
  });

  Future<void> moveToTrash(String id) => _updateIfChanged(id, (record) {
    if (record.deletedAt != null) return null;
    return RecordsCompanion(deletedAt: Value(DateTime.now().toUtc()));
  });

  Future<void> restoreFromTrash(String id) => _updateIfChanged(id, (record) {
    if (record.deletedAt == null) return null;
    return const RecordsCompanion(deletedAt: Value(null));
  });

  Future<void> deletePermanently(String id) async {
    await _database.transaction(() async {
      await _requireRecord(id);
      await _dao.deleteRecord(id);
    });
  }

  Future<int> emptyTrash() {
    return _database.transaction(_dao.deleteTrashedRecords);
  }

  Future<Record> _requireRecord(String id) async {
    final record = await _dao.getRecordById(id);
    if (record == null) {
      throw EntityNotFoundException('Record', id);
    }
    return record;
  }

  Future<void> _updateIfChanged(
    String id,
    RecordsCompanion? Function(Record record) changes,
  ) async {
    await _database.transaction(() async {
      final record = await _requireRecord(id);
      final update = changes(record);
      if (update != null) {
        await _dao.updateRecord(id, update);
      }
    });
  }

  static void _validatePagination(int limit, int offset) {
    if (limit <= 0) {
      throw ArgumentError.value(
        limit,
        'limit',
        'Limit must be greater than 0.',
      );
    }
    if (offset < 0) {
      throw ArgumentError.value(offset, 'offset', 'Offset cannot be negative.');
    }
  }
}
