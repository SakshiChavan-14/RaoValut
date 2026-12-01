import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rao_valut/core/database/app_database.dart';
import 'package:rao_valut/core/database/tables/records.dart';

void main() {
  late AppDatabase database;

  setUp(() {
    database = AppDatabase(NativeDatabase.memory());
  });

  tearDown(() async {
    await database.close();
  });

  test(
    'enables foreign keys and prevents deleting referenced folders',
    () async {
      final pragma = await database
          .customSelect('PRAGMA foreign_keys')
          .getSingle();
      expect(pragma.read<int>('foreign_keys'), 1);

      final folderId = await database.foldersDao.createFolder(name: 'Folder');
      await database.recordsDao.createRecord(
        title: 'Record',
        content: 'Content',
        recordType: RecordType.reference,
        folderId: folderId,
      );

      await expectLater(
        (database.delete(
          database.folders,
        )..where((folder) => folder.id.equals(folderId))).go(),
        throwsA(isA<Exception>()),
      );
      expect(
        await (database.select(
          database.folders,
        )..where((folder) => folder.id.equals(folderId))).getSingleOrNull(),
        isNotNull,
      );
    },
  );

  test('initializes the current schema version', () async {
    final version = await database
        .customSelect('PRAGMA user_version')
        .getSingle();

    expect(database.schemaVersion, 3);
    expect(version.read<int>('user_version'), 3);
  });

  test('creates indexes for common relationship and status lookups', () async {
    final recordsIndexes = await database
        .customSelect("PRAGMA index_list('records')")
        .get();
    final attachmentIndexes = await database
        .customSelect("PRAGMA index_list('record_attachments')")
        .get();

    expect(
      recordsIndexes.map((row) => row.read<String>('name')),
      containsAll([
        'records_category_idx',
        'records_subcategory_idx',
        'records_folder_idx',
        'records_created_at_idx',
        'records_archived_at_idx',
        'records_deleted_at_idx',
      ]),
    );
    expect(
      attachmentIndexes.map((row) => row.read<String>('name')),
      contains('record_attachments_record_idx'),
    );
  });

  test('rejects records with invalid foreign-key references', () async {
    await expectLater(
      database.recordsDao.createRecord(
        title: 'Invalid folder',
        content: '',
        recordType: RecordType.note,
        folderId: 'missing-folder',
      ),
      throwsArgumentError,
    );
    await expectLater(
      database.recordsDao.createRecord(
        title: 'Invalid category',
        content: '',
        recordType: RecordType.note,
        categoryId: 'missing-category',
      ),
      throwsArgumentError,
    );
  });

  test('rejects moving a folder beneath one of its descendants', () async {
    final parentId = await database.foldersDao.createFolder(name: 'Parent');
    final childId = await database.foldersDao.createFolder(
      name: 'Child',
      parentId: parentId,
    );

    await expectLater(
      database.foldersDao.moveFolder(folderId: parentId, parentId: childId),
      throwsArgumentError,
    );

    final parent = await (database.select(
      database.folders,
    )..where((folder) => folder.id.equals(parentId))).getSingle();
    expect(parent.parentId, isNull);
  });

  test(
    'stores attachment paths and removes attachments with their record',
    () async {
      final recordId = await database.recordsDao.createRecord(
        title: 'Record',
        content: 'Content',
        recordType: RecordType.reference,
      );
      await database
          .into(database.recordAttachments)
          .insert(
            RecordAttachmentsCompanion.insert(
              id: 'attachment-id',
              recordId: recordId,
              localPath: '/local/files/reference.pdf',
              fileName: 'reference.pdf',
              createdAt: DateTime.now().toUtc(),
            ),
          );

      final attachment = await database
          .select(database.recordAttachments)
          .getSingle();
      expect(attachment.localPath, '/local/files/reference.pdf');

      await (database.delete(
        database.records,
      )..where((record) => record.id.equals(recordId))).go();
      expect(await database.select(database.recordAttachments).get(), isEmpty);
    },
  );

  test('requires a selected subcategory to belong to its category', () async {
    final categoryId = await database.categoriesDao.createCategory(
      name: 'Category',
    );
    final otherCategoryId = await database.categoriesDao.createCategory(
      name: 'Other category',
    );
    final subcategoryId = await database.categoriesDao.createCategory(
      name: 'Subcategory',
      parentCategoryId: otherCategoryId,
    );

    await expectLater(
      database.recordsDao.createRecord(
        title: 'Record',
        content: 'Content',
        recordType: RecordType.incident,
        categoryId: categoryId,
        subcategoryId: subcategoryId,
      ),
      throwsArgumentError,
    );
  });
}
