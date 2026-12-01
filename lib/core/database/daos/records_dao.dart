import 'package:drift/drift.dart';
import 'package:uuid/uuid.dart';

import '../app_database.dart';
import '../tables/categories.dart';
import '../tables/folders.dart';
import '../tables/records.dart';

part 'records_dao.g.dart';

@DriftAccessor(tables: [Records, Categories, Folders])
class RecordsDao extends DatabaseAccessor<AppDatabase> with _$RecordsDaoMixin {
  RecordsDao(super.db);

  Future<String> createRecord({
    required String title,
    required String content,
    required RecordType recordType,
    String? categoryId,
    String? subcategoryId,
    String? folderId,
    DateTime? incidentDateTime,
    bool isFavourite = false,
  }) async {
    final id = const Uuid().v4();
    final now = DateTime.now().toUtc();

    await transaction(() async {
      await validateReferences(
        categoryId: categoryId,
        subcategoryId: subcategoryId,
        folderId: folderId,
      );
      await into(records).insert(
        RecordsCompanion.insert(
          id: id,
          title: title,
          content: content,
          recordType: recordType,
          categoryId: Value(categoryId),
          subcategoryId: Value(subcategoryId),
          folderId: Value(folderId),
          incidentDateTime: Value(incidentDateTime?.toUtc()),
          createdAt: now,
          updatedAt: now,
          isFavourite: Value(isFavourite),
        ),
      );
    });

    return id;
  }

  Future<Record?> getRecordById(String id) {
    return (select(
      records,
    )..where((record) => record.id.equals(id))).getSingleOrNull();
  }

  Future<List<Record>> getRecords({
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
    final query = select(records);
    query.where((record) {
      Expression<bool> filter = const Constant(true);
      if (!includeArchived) {
        filter = filter & record.archivedAt.isNull();
      }
      if (!includeTrashed) {
        filter = filter & record.deletedAt.isNull();
      }
      if (categoryId != null) {
        filter = filter & record.categoryId.equals(categoryId);
      }
      if (folderId != null) {
        filter = filter & record.folderId.equals(folderId);
      }
      if (unfiledOnly) {
        filter = filter & record.folderId.isNull();
      }
      if (recordType != null) {
        filter = filter & record.recordType.equals(recordType.name);
      }
      if (isFavourite != null) {
        filter = filter & record.isFavourite.equals(isFavourite);
      }
      return filter;
    });
    query
      ..orderBy([
        (record) => OrderingTerm.desc(record.createdAt),
        (record) => OrderingTerm.asc(record.id),
      ])
      ..limit(limit, offset: offset);
    return query.get();
  }

  Future<List<Record>> getRecordsForCategory({
    required String categoryId,
    int limit = 50,
    int offset = 0,
    bool includeArchived = false,
    bool includeTrashed = false,
  }) {
    final query = select(records);
    query.where((record) {
      Expression<bool> filter =
          record.categoryId.equals(categoryId) |
          record.subcategoryId.equals(categoryId);
      if (!includeArchived) {
        filter = filter & record.archivedAt.isNull();
      }
      if (!includeTrashed) {
        filter = filter & record.deletedAt.isNull();
      }
      return filter;
    });
    query
      ..orderBy([
        (record) => OrderingTerm.desc(record.createdAt),
        (record) => OrderingTerm.asc(record.id),
      ])
      ..limit(limit, offset: offset);
    return query.get();
  }

  Future<List<Record>> getFavouriteRecords({int limit = 100, int offset = 0}) {
    final query = select(records)
      ..where(
        (record) =>
            record.isFavourite.equals(true) &
            record.archivedAt.isNull() &
            record.deletedAt.isNull(),
      )
      ..orderBy([
        (record) => OrderingTerm.desc(record.createdAt),
        (record) => OrderingTerm.asc(record.id),
      ])
      ..limit(limit, offset: offset);
    return query.get();
  }

  Future<List<Record>> getArchivedRecords({int limit = 100, int offset = 0}) {
    final query = select(records)
      ..where(
        (record) => record.archivedAt.isNotNull() & record.deletedAt.isNull(),
      )
      ..orderBy([
        (record) => OrderingTerm.desc(record.createdAt),
        (record) => OrderingTerm.asc(record.id),
      ])
      ..limit(limit, offset: offset);
    return query.get();
  }

  Future<List<Record>> getTrashedRecords({int limit = 100, int offset = 0}) {
    final query = select(records)
      ..where((record) => record.deletedAt.isNotNull())
      ..orderBy([
        (record) => OrderingTerm.desc(record.createdAt),
        (record) => OrderingTerm.asc(record.id),
      ])
      ..limit(limit, offset: offset);
    return query.get();
  }

  Future<List<Record>> searchRecords(
    String searchTerm, {
    int limit = 50,
    int offset = 0,
    bool includeArchived = false,
    bool includeTrashed = false,
  }) {
    final normalizedTerm = searchTerm.trim();
    if (normalizedTerm.isEmpty) {
      return Future.value(const []);
    }

    final escapedTerm = normalizedTerm
        .replaceAll(r'\', r'\\')
        .replaceAll('%', r'\%')
        .replaceAll('_', r'\_');
    final pattern = '%$escapedTerm%';
    final query = select(records);
    query.where((record) {
      Expression<bool> filter =
          record.title.like(pattern, escapeChar: r'\') |
          record.content.like(pattern, escapeChar: r'\');
      if (!includeArchived) {
        filter = filter & record.archivedAt.isNull();
      }
      if (!includeTrashed) {
        filter = filter & record.deletedAt.isNull();
      }
      return filter;
    });
    query
      ..orderBy([
        (record) => OrderingTerm.desc(record.createdAt),
        (record) => OrderingTerm.asc(record.id),
      ])
      ..limit(limit, offset: offset);
    return query.get();
  }

  Future<void> validateReferences({
    required String? categoryId,
    required String? subcategoryId,
    required String? folderId,
  }) async {
    Category? category;
    if (categoryId != null) {
      category =
          await (select(categories)..where(
                (row) => row.id.equals(categoryId) & row.deletedAt.isNull(),
              ))
              .getSingleOrNull();
      if (category == null) {
        throw ArgumentError.value(
          categoryId,
          'categoryId',
          'Category does not exist or is deleted.',
        );
      }
    }

    if (subcategoryId != null) {
      if (category == null) {
        throw ArgumentError(
          'A subcategory cannot be assigned without a category.',
        );
      }
      final subcategory =
          await (select(categories)..where(
                (row) =>
                    row.id.equals(subcategoryId) &
                    row.parentCategoryId.equals(categoryId!) &
                    row.deletedAt.isNull(),
              ))
              .getSingleOrNull();
      if (subcategory == null) {
        throw ArgumentError.value(
          subcategoryId,
          'subcategoryId',
          'The selected subcategory must be active and belong to the selected category.',
        );
      }
    }

    if (folderId != null &&
        await (select(folders)..where(
                  (row) => row.id.equals(folderId) & row.deletedAt.isNull(),
                ))
                .getSingleOrNull() ==
            null) {
      throw ArgumentError.value(
        folderId,
        'folderId',
        'Folder does not exist or is deleted.',
      );
    }
  }

  Future<int> updateRecord(String id, RecordsCompanion changes) {
    final safeChanges = RecordsCompanion(
      title: changes.title,
      content: changes.content,
      recordType: changes.recordType,
      categoryId: changes.categoryId,
      subcategoryId: changes.subcategoryId,
      folderId: changes.folderId,
      incidentDateTime: changes.incidentDateTime,
      isFavourite: changes.isFavourite,
      archivedAt: changes.archivedAt,
      deletedAt: changes.deletedAt,
      updatedAt: Value(DateTime.now().toUtc()),
    );
    return (update(
      records,
    )..where((record) => record.id.equals(id))).write(safeChanges);
  }

  Future<int> deleteRecord(String id) {
    return (delete(records)..where((record) => record.id.equals(id))).go();
  }

  Future<int> deleteTrashedRecords() {
    return (delete(
      records,
    )..where((record) => record.deletedAt.isNotNull())).go();
  }
}
