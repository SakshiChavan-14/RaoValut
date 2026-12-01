import 'package:drift/drift.dart';

import 'records.dart';

@TableIndex(name: 'record_attachments_record_idx', columns: {#recordId})
class RecordAttachments extends Table {
  TextColumn get id => text()();

  TextColumn get recordId =>
      text().references(Records, #id, onDelete: KeyAction.cascade)();

  TextColumn get localPath => text().named('file_path')();

  TextColumn get fileName => text()();

  TextColumn get mimeType => text().nullable()();

  DateTimeColumn get createdAt => dateTime()();

  @override
  Set<Column<Object>> get primaryKey => {id};
}
