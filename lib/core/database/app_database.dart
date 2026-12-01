import 'package:drift/drift.dart';
import 'package:drift_flutter/drift_flutter.dart';

import 'daos/categories_dao.dart';
import 'daos/folders_dao.dart';
import 'daos/record_attachments_dao.dart';
import 'daos/records_dao.dart';
import 'migrations/schema_migrations.dart';
import 'tables/categories.dart';
import 'tables/folders.dart';
import 'tables/record_attachments.dart';
import 'tables/records.dart';

part 'app_database.g.dart';

@DriftDatabase(
  tables: [Categories, Folders, Records, RecordAttachments],
  daos: [RecordsDao, CategoriesDao, FoldersDao, RecordAttachmentsDao],
)
class AppDatabase extends _$AppDatabase {
  AppDatabase([QueryExecutor? executor])
    : super(executor ?? driftDatabase(name: 'rao_valut'));

  @override
  int get schemaVersion => 3;

  @override
  MigrationStrategy get migration => createSchemaMigration(this);
}
