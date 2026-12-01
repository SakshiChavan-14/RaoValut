import 'package:drift/drift.dart';

import 'categories.dart';
import 'folders.dart';

enum RecordType { note, reference, incident }

@TableIndex(name: 'records_category_idx', columns: {#categoryId})
@TableIndex(name: 'records_subcategory_idx', columns: {#subcategoryId})
@TableIndex(name: 'records_folder_idx', columns: {#folderId})
@TableIndex(name: 'records_created_at_idx', columns: {#createdAt})
@TableIndex(name: 'records_archived_at_idx', columns: {#archivedAt})
@TableIndex(name: 'records_deleted_at_idx', columns: {#deletedAt})
class Records extends Table {
  TextColumn get id => text()();

  TextColumn get title => text()();

  TextColumn get content => text()();

  TextColumn get recordType => textEnum<RecordType>()();

  @ReferenceName('recordCategory')
  TextColumn get categoryId => text().nullable().references(Categories, #id)();

  @ReferenceName('recordSubcategory')
  TextColumn get subcategoryId =>
      text().nullable().references(Categories, #id)();

  TextColumn get folderId => text().nullable().references(Folders, #id)();

  DateTimeColumn get incidentDateTime =>
      dateTime().named('incident_at').nullable()();

  DateTimeColumn get createdAt => dateTime()();

  DateTimeColumn get updatedAt => dateTime()();

  BoolColumn get isFavourite => boolean().withDefault(const Constant(false))();

  DateTimeColumn get archivedAt => dateTime().nullable()();

  DateTimeColumn get deletedAt => dateTime().named('trashed_at').nullable()();

  @override
  Set<Column<Object>> get primaryKey => {id};
}
