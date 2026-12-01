import 'package:drift/drift.dart';

@TableIndex.sql(
  "CREATE UNIQUE INDEX folders_source_identity "
  "ON folders (ifnull(parent_id, ''), source_name, is_system_seeded) "
  'WHERE source_name IS NOT NULL',
)
@TableIndex(name: 'folders_parent_idx', columns: {#parentId})
class Folders extends Table {
  TextColumn get id => text()();

  TextColumn get displayName => text().named('name')();

  TextColumn get sourceName => text().nullable()();

  BoolColumn get isBuiltIn =>
      boolean().named('is_system_seeded').withDefault(const Constant(false))();

  TextColumn get parentId => text().nullable().references(Folders, #id)();

  DateTimeColumn get createdAt => dateTime()();

  DateTimeColumn get updatedAt => dateTime()();

  DateTimeColumn get deletedAt => dateTime().nullable()();

  @override
  Set<Column<Object>> get primaryKey => {id};
}
