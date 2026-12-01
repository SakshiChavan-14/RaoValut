import 'package:drift/drift.dart';

import '../app_database.dart';

MigrationStrategy createSchemaMigration(AppDatabase database) {
  return MigrationStrategy(
    onCreate: (migrator) => migrator.createAll(),
    onUpgrade: (migrator, from, to) async {
      if (from == 0) {
        await migrator.createAll();
        return;
      }

      for (var version = from; version < to; version++) {
        switch (version) {
          case 1:
            await _migrateFromOneToTwo(migrator, database);
            break;
          case 2:
            await _migrateFromTwoToThree(migrator, database);
            break;
          default:
            throw StateError(
              'No database migration exists from version $version '
              'to ${version + 1}.',
            );
        }
      }
    },
    beforeOpen: (_) async {
      await database.customStatement('PRAGMA foreign_keys = ON');
      final result = await database
          .customSelect('PRAGMA foreign_keys')
          .getSingle();
      if (result.read<int>('foreign_keys') != 1) {
        throw StateError(
          'SQLite foreign key enforcement could not be enabled.',
        );
      }
    },
  );
}

Future<void> _migrateFromOneToTwo(
  Migrator migrator,
  AppDatabase database,
) async {
  await migrator.addColumn(database.categories, database.categories.sourceName);
  await migrator.addColumn(database.categories, database.categories.isBuiltIn);
  await migrator.addColumn(database.categories, database.categories.deletedAt);
  await migrator.addColumn(database.folders, database.folders.sourceName);
  await migrator.addColumn(database.folders, database.folders.isBuiltIn);
  await migrator.addColumn(database.folders, database.folders.deletedAt);
  await database.customStatement(
    "CREATE UNIQUE INDEX categories_source_identity "
    "ON categories (ifnull(parent_category_id, ''), source_name, is_system_seeded) "
    'WHERE source_name IS NOT NULL',
  );
  await database.customStatement(
    "CREATE UNIQUE INDEX folders_source_identity "
    "ON folders (ifnull(parent_id, ''), source_name, is_system_seeded) "
    'WHERE source_name IS NOT NULL',
  );
}

Future<void> _migrateFromTwoToThree(
  Migrator migrator,
  AppDatabase database,
) async {
  await migrator.addColumn(database.categories, database.categories.createdAt);
  await migrator.addColumn(database.categories, database.categories.updatedAt);
  await database.customStatement(
    "UPDATE records SET record_type = 'incident' "
    "WHERE record_type = 'incidentReport'",
  );
  await database.customStatement(
    "UPDATE records SET record_type = 'reference' "
    "WHERE record_type = 'referenceRecord'",
  );
  for (final index in const [
    'CREATE INDEX IF NOT EXISTS categories_parent_idx '
        'ON categories (parent_category_id)',
    'CREATE INDEX IF NOT EXISTS folders_parent_idx ON folders (parent_id)',
    'CREATE INDEX IF NOT EXISTS records_category_idx ON records (category_id)',
    'CREATE INDEX IF NOT EXISTS records_subcategory_idx '
        'ON records (subcategory_id)',
    'CREATE INDEX IF NOT EXISTS records_folder_idx ON records (folder_id)',
    'CREATE INDEX IF NOT EXISTS records_created_at_idx ON records (created_at)',
    'CREATE INDEX IF NOT EXISTS records_archived_at_idx '
        'ON records (archived_at)',
    'CREATE INDEX IF NOT EXISTS records_deleted_at_idx ON records (trashed_at)',
    'CREATE INDEX IF NOT EXISTS record_attachments_record_idx '
        'ON record_attachments (record_id)',
  ]) {
    await database.customStatement(index);
  }
}
