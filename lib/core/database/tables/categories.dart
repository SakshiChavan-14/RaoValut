import 'package:drift/drift.dart';

@TableIndex.sql(
  "CREATE UNIQUE INDEX categories_source_identity "
  "ON categories (ifnull(parent_category_id, ''), source_name, is_system_seeded) "
  'WHERE source_name IS NOT NULL',
)
@TableIndex(name: 'categories_parent_idx', columns: {#parentCategoryId})
class Categories extends Table {
  TextColumn get id => text()();

  TextColumn get displayName => text().named('name')();

  TextColumn get sourceName => text().nullable()();

  BoolColumn get isBuiltIn =>
      boolean().named('is_system_seeded').withDefault(const Constant(false))();

  TextColumn get parentCategoryId =>
      text().nullable().references(Categories, #id)();

  DateTimeColumn get createdAt =>
      dateTime().withDefault(Constant(DateTime.utc(1970)))();

  DateTimeColumn get updatedAt =>
      dateTime().withDefault(Constant(DateTime.utc(1970)))();

  DateTimeColumn get deletedAt => dateTime().nullable()();

  @override
  Set<Column<Object>> get primaryKey => {id};
}
