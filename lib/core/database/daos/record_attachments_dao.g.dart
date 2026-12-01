// GENERATED CODE - DO NOT MODIFY BY HAND

part of 'record_attachments_dao.dart';

// ignore_for_file: type=lint
mixin _$RecordAttachmentsDaoMixin on DatabaseAccessor<AppDatabase> {
  $CategoriesTable get categories => attachedDatabase.categories;
  $FoldersTable get folders => attachedDatabase.folders;
  $RecordsTable get records => attachedDatabase.records;
  $RecordAttachmentsTable get recordAttachments =>
      attachedDatabase.recordAttachments;
  RecordAttachmentsDaoManager get managers => RecordAttachmentsDaoManager(this);
}

class RecordAttachmentsDaoManager {
  final _$RecordAttachmentsDaoMixin _db;
  RecordAttachmentsDaoManager(this._db);
  $$CategoriesTableTableManager get categories =>
      $$CategoriesTableTableManager(_db.attachedDatabase, _db.categories);
  $$FoldersTableTableManager get folders =>
      $$FoldersTableTableManager(_db.attachedDatabase, _db.folders);
  $$RecordsTableTableManager get records =>
      $$RecordsTableTableManager(_db.attachedDatabase, _db.records);
  $$RecordAttachmentsTableTableManager get recordAttachments =>
      $$RecordAttachmentsTableTableManager(
        _db.attachedDatabase,
        _db.recordAttachments,
      );
}
