import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rao_valut/core/database/app_database.dart';
import 'package:rao_valut/core/database/tables/records.dart';

void main() {
  test('migrates the version 1 schema without losing folder data', () async {
    final database = AppDatabase(
      NativeDatabase.memory(
        setup: (sqlite) {
          sqlite.execute(
            'CREATE TABLE categories ('
            'id TEXT NOT NULL, name TEXT NOT NULL, '
            'parent_category_id TEXT REFERENCES categories (id), '
            'PRIMARY KEY (id))',
          );
          sqlite.execute(
            'CREATE TABLE folders ('
            'id TEXT NOT NULL, name TEXT NOT NULL, '
            'parent_id TEXT REFERENCES folders (id), '
            'created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, '
            'PRIMARY KEY (id))',
          );
          sqlite.execute(
            'INSERT INTO categories (id, name) '
            "VALUES ('legacy-category', 'Legacy category')",
          );
          sqlite.execute(
            'CREATE TABLE records ('
            'id TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL, '
            'record_type TEXT NOT NULL, '
            'category_id TEXT REFERENCES categories (id), '
            'subcategory_id TEXT REFERENCES categories (id), '
            'folder_id TEXT REFERENCES folders (id), incident_at INTEGER, '
            'created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, '
            'is_favourite INTEGER NOT NULL DEFAULT 0, archived_at INTEGER, '
            'trashed_at INTEGER, PRIMARY KEY (id))',
          );
          sqlite.execute(
            'INSERT INTO records (id, title, content, record_type, category_id, '
            'created_at, updated_at, is_favourite) '
            "VALUES ('legacy-record', 'Legacy record', '', "
            "'referenceRecord', 'legacy-category', 100, 200, 0)",
          );
          sqlite.execute(
            'CREATE TABLE record_attachments ('
            'id TEXT NOT NULL, record_id TEXT NOT NULL '
            'REFERENCES records (id) ON DELETE CASCADE, '
            'file_path TEXT NOT NULL, file_name TEXT NOT NULL, '
            'mime_type TEXT, created_at INTEGER NOT NULL, PRIMARY KEY (id))',
          );
          sqlite.execute(
            "INSERT INTO folders (id, name, created_at, updated_at) "
            "VALUES ('legacy-folder', 'Legacy folder', 100, 200)",
          );
          sqlite.execute('PRAGMA user_version = 1');
        },
      ),
    );
    addTearDown(database.close);

    final folder = await database.foldersDao.getFolderById('legacy-folder');
    final category = await database.categoriesDao.getCategoryById(
      'legacy-category',
    );
    final record = await database.recordsDao.getRecordById('legacy-record');
    final version = await database
        .customSelect('PRAGMA user_version')
        .getSingle();

    expect(version.read<int>('user_version'), 3);
    expect(folder!.displayName, 'Legacy folder');
    expect(folder.isBuiltIn, isFalse);
    expect(folder.deletedAt, isNull);
    expect(category!.displayName, 'Legacy category');
    expect(category.isBuiltIn, isFalse);
    expect(category.createdAt.isAtSameMomentAs(DateTime.utc(1970)), isTrue);
    expect(category.updatedAt.isAtSameMomentAs(DateTime.utc(1970)), isTrue);
    expect(record!.recordType, RecordType.reference);
  });
}
