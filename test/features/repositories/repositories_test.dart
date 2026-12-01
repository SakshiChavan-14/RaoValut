import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rao_valut/core/database/app_database.dart';
import 'package:rao_valut/core/errors/repository_exceptions.dart';
import 'package:rao_valut/features/attachments/data/record_attachments_repository.dart';
import 'package:rao_valut/features/categories/data/categories_repository.dart';
import 'package:rao_valut/features/folders/data/folders_repository.dart';
import 'package:rao_valut/features/records/data/records_repository.dart';
import 'package:rao_valut/features/records/domain/record_update.dart';
import 'package:rao_valut/core/database/tables/records.dart';

void main() {
  late AppDatabase database;
  late RecordsRepository records;
  late CategoriesRepository categories;
  late FoldersRepository folders;
  late RecordAttachmentsRepository attachments;

  setUp(() {
    database = AppDatabase(NativeDatabase.memory());
    records = RecordsRepository(database);
    categories = CategoriesRepository(database);
    folders = FoldersRepository(database);
    attachments = RecordAttachmentsRepository(database);
  });

  tearDown(() async {
    await database.close();
  });

  test(
    'creates, retrieves, and updates records without changing creation data',
    () async {
      final incidentDateTime = DateTime.utc(2024, 2, 3, 4, 5);
      final id = await records.createRecord(
        title: 'Initial title',
        content: 'Initial content',
        recordType: RecordType.incident,
        incidentDateTime: incidentDateTime,
      );
      final created = await records.getRecordById(id);

      await Future<void>.delayed(const Duration(seconds: 1));
      await records.updateRecord(id, const RecordUpdate(title: 'Edited title'));
      final edited = await records.getRecordById(id);

      expect(created, isNotNull);
      expect(edited!.title, 'Edited title');
      expect(edited.createdAt, created!.createdAt);
      expect(edited.incidentDateTime, created.incidentDateTime);
      expect(edited.updatedAt.isAfter(created.updatedAt), isTrue);
    },
  );

  test('creates records for each supported record type with UUIDs', () async {
    for (final recordType in RecordType.values) {
      final id = await records.createRecord(
        title: recordType.name,
        content: '',
        recordType: recordType,
      );
      final record = await records.getRecordById(id);

      expect(
        RegExp(
          r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$',
        ).hasMatch(id),
        isTrue,
      );
      expect(record!.recordType, recordType);
    }
  });

  test('searches record titles and contents with pagination', () async {
    final titleMatch = await records.createRecord(
      title: 'Unique match in title',
      content: 'Nothing here',
      recordType: RecordType.reference,
    );
    final contentMatch = await records.createRecord(
      title: 'Another record',
      content: 'Unique match in content',
      recordType: RecordType.reference,
    );
    await records.createRecord(
      title: 'Unrelated',
      content: 'No match',
      recordType: RecordType.reference,
    );

    final matches = await records.searchRecords('Unique match');
    expect(matches.map((record) => record.id).toSet(), {
      titleMatch,
      contentMatch,
    });
    expect((await records.listRecords(limit: 1)).length, 1);
    expect(await records.searchRecords('%'), isEmpty);
    expect(() => records.listRecords(limit: 0), throwsArgumentError);
  });

  test('marks favourites and archives or unarchives records', () async {
    final id = await records.createRecord(
      title: 'Status test',
      content: '',
      recordType: RecordType.reference,
    );

    await records.markFavourite(id);
    expect((await records.getRecordById(id))!.isFavourite, isTrue);
    await records.unmarkFavourite(id);
    expect((await records.getRecordById(id))!.isFavourite, isFalse);

    await records.archiveRecord(id);
    expect((await records.getRecordById(id))!.archivedAt, isNotNull);
    expect(await records.listRecords(), isEmpty);
    expect((await records.listRecords(includeArchived: true)).length, 1);
    await records.unarchiveRecord(id);
    expect((await records.getRecordById(id))!.archivedAt, isNull);
  });

  test('trashes, restores, and permanently deletes records', () async {
    final id = await records.createRecord(
      title: 'Trash test',
      content: '',
      recordType: RecordType.reference,
    );

    await records.moveToTrash(id);
    expect((await records.getRecordById(id))!.deletedAt, isNotNull);
    expect(await records.listRecords(), isEmpty);
    expect((await records.listRecords(includeTrashed: true)).length, 1);

    await records.restoreFromTrash(id);
    expect((await records.getRecordById(id))!.deletedAt, isNull);
    await records.deletePermanently(id);
    expect(await records.getRecordById(id), isNull);
    await expectLater(
      records.deletePermanently(id),
      throwsA(isA<EntityNotFoundException>()),
    );
  });

  test('emptyTrash permanently removes only soft-deleted records', () async {
    final activeId = await records.createRecord(
      title: 'Active',
      content: '',
      recordType: RecordType.note,
    );
    final trashedId = await records.createRecord(
      title: 'Trashed',
      content: '',
      recordType: RecordType.note,
    );
    await records.moveToTrash(trashedId);

    expect(await records.emptyTrash(), 1);
    expect(await records.getRecordById(activeId), isNotNull);
    expect(await records.getRecordById(trashedId), isNull);
  });

  test(
    'keeps category hierarchy and safely soft-deletes user categories',
    () async {
      final parentId = await categories.createCategory(name: 'Parent');
      final childId = await categories.createCategory(
        name: 'Child',
        parentCategoryId: parentId,
      );

      final createdParent = await categories.getCategoryById(parentId);
      expect(createdParent!.createdAt, isNotNull);
      expect(createdParent.updatedAt, isNotNull);
      expect(
        (await categories.getChildCategories(parentId)).single.id,
        childId,
      );
      await categories.renameCategory(childId, 'Renamed child');
      expect(
        (await categories.getCategoryById(childId))!.displayName,
        'Renamed child',
      );
      await expectLater(
        categories.softDeleteCategory(parentId),
        throwsA(isA<InvalidOperationException>()),
      );

      await categories.softDeleteCategory(childId);
      expect(await categories.getCategoryById(childId), isNull);
      expect(
        (await categories.getCategoryById(
          childId,
          includeDeleted: true,
        ))!.deletedAt,
        isNotNull,
      );
    },
  );

  test('prevents deleting a category referenced by a record', () async {
    final categoryId = await categories.createCategory(name: 'Referenced');
    await records.createRecord(
      title: 'Categorized',
      content: '',
      recordType: RecordType.reference,
      categoryId: categoryId,
    );

    await expectLater(
      categories.softDeleteCategory(categoryId),
      throwsA(isA<InvalidOperationException>()),
    );
  });

  test('safely deletes a populated category and preserves valid parent-child assignments', () async {
    final parentId = await categories.createCategory(name: 'Parent');
    final targetId = await categories.createCategory(
      name: 'Target',
      parentCategoryId: parentId,
    );
    final childId = await categories.createCategory(
      name: 'Child',
      parentCategoryId: targetId,
    );
    final parentRecordId = await records.createRecord(
      title: 'Target and child',
      content: '',
      recordType: RecordType.note,
      categoryId: targetId,
      subcategoryId: childId,
    );
    final childRecordId = await records.createRecord(
      title: 'Target as subcategory',
      content: '',
      recordType: RecordType.note,
      categoryId: parentId,
      subcategoryId: targetId,
    );
    final directRecordId = await records.createRecord(
      title: 'Direct target',
      content: '',
      recordType: RecordType.note,
      categoryId: targetId,
    );

    await categories.deleteCategorySafely(targetId, moveRecordsToParent: true);

    final parentRecord = await records.getRecordById(parentRecordId);
    final childRecord = await records.getRecordById(childRecordId);
    final directRecord = await records.getRecordById(directRecordId);
    expect(parentRecord!.categoryId, parentId);
    expect(parentRecord.subcategoryId, childId);
    expect(childRecord!.categoryId, parentId);
    expect(childRecord.subcategoryId, isNull);
    expect(directRecord!.categoryId, parentId);
    expect(directRecord.subcategoryId, isNull);
    expect(
      (await categories.getCategoryById(childId))!.parentCategoryId,
      parentId,
    );
    expect(
      (await categories.getCategoryById(
        targetId,
        includeDeleted: true,
      ))!.deletedAt,
      isNotNull,
    );
  });

  test(
    'promotes assigned subcategories when deleting a root category',
    () async {
      final rootId = await categories.createCategory(name: 'Root');
      final childId = await categories.createCategory(
        name: 'Child',
        parentCategoryId: rootId,
      );
      final recordId = await records.createRecord(
        title: 'Categorized child',
        content: '',
        recordType: RecordType.note,
        categoryId: rootId,
        subcategoryId: childId,
      );

      await categories.deleteCategorySafely(rootId, moveRecordsToParent: true);

      final record = await records.getRecordById(recordId);
      expect(record!.categoryId, childId);
      expect(record.subcategoryId, isNull);
      expect(
        (await categories.getCategoryById(childId))!.parentCategoryId,
        isNull,
      );
    },
  );

  test(
    'creates, moves, and lists nested folders without moving their records',
    () async {
      final firstRootId = await folders.createFolder(name: 'First root');
      final secondRootId = await folders.createFolder(name: 'Second root');
      final childId = await folders.createFolder(
        name: 'Child',
        parentId: firstRootId,
      );
      final recordId = await records.createRecord(
        title: 'In child',
        content: '',
        recordType: RecordType.reference,
        folderId: childId,
      );

      await folders.renameFolder(childId, 'Renamed child');
      await folders.moveFolder(folderId: childId, parentId: secondRootId);

      final record = await records.getRecordById(recordId);
      final movedFolder = await folders.listFolders(parentId: secondRootId);
      expect(record!.folderId, childId);
      expect(movedFolder.single.displayName, 'Renamed child');
      expect((await folders.getFolderTree()).length, 2);

      await expectLater(
        folders.moveFolder(folderId: secondRootId, parentId: childId),
        throwsArgumentError,
      );
    },
  );

  test(
    'moves records between folders and restricts unsafe folder deletion',
    () async {
      final folderId = await folders.createFolder(name: 'Current');
      final destinationId = await folders.createFolder(name: 'Destination');
      final recordId = await records.createRecord(
        title: 'Move me',
        content: '',
        recordType: RecordType.reference,
        folderId: folderId,
      );
      await expectLater(
        folders.softDeleteFolder(folderId),
        throwsA(isA<InvalidOperationException>()),
      );
      await folders.moveRecordToFolder(
        recordId: recordId,
        folderId: destinationId,
      );
      expect((await records.getRecordById(recordId))!.folderId, destinationId);
      await folders.moveRecordToFolder(recordId: recordId, folderId: null);
      await folders.softDeleteFolder(folderId);
      expect((await folders.listFolders()).map((folder) => folder.id), {
        destinationId,
      });
    },
  );

  test(
    'deletes populated folders without losing records or subfolders',
    () async {
      final parentId = await folders.createFolder(name: 'Parent');
      final targetId = await folders.createFolder(
        name: 'Target',
        parentId: parentId,
      );
      final childId = await folders.createFolder(
        name: 'Child',
        parentId: targetId,
      );
      final recordId = await records.createRecord(
        title: 'In target',
        content: '',
        recordType: RecordType.note,
        folderId: targetId,
      );
      final trashedRecordId = await records.createRecord(
        title: 'Trashed in target',
        content: '',
        recordType: RecordType.note,
        folderId: targetId,
      );
      await records.moveToTrash(trashedRecordId);

      await folders.deleteFolderSafely(targetId, moveRecordsToParent: true);

      expect((await records.getRecordById(recordId))!.folderId, parentId);
      expect(
        (await records.getRecordById(trashedRecordId))!.folderId,
        parentId,
      );
      expect(
        (await folders.listFolders(parentId: parentId)).single.id,
        childId,
      );
      expect(
        (await folders.getChildFolders(parentId)).single.parentId,
        parentId,
      );
      expect(
        (await folders.listFolders()).any((folder) => folder.id == targetId),
        isFalse,
      );
    },
  );

  test('can unfile records while safely deleting a root folder', () async {
    final folderId = await folders.createFolder(name: 'To delete');
    final recordId = await records.createRecord(
      title: 'Unfile me',
      content: '',
      recordType: RecordType.note,
      folderId: folderId,
    );

    await folders.deleteFolderSafely(folderId, moveRecordsToParent: false);

    expect((await records.getRecordById(recordId))!.folderId, isNull);
  });

  test(
    'stores, lists, and removes attachment metadata without deleting files',
    () async {
      final recordId = await records.createRecord(
        title: 'Attachment record',
        content: '',
        recordType: RecordType.reference,
      );
      final attachmentId = await attachments.addAttachment(
        recordId: recordId,
        localPath: '/private/local/report.pdf',
        fileName: 'report.pdf',
        mimeType: 'application/pdf',
      );

      final attachment = (await attachments.listAttachments(recordId)).single;
      expect(attachment.id, attachmentId);
      expect(attachment.localPath, '/private/local/report.pdf');
      expect(attachment.fileName, 'report.pdf');
      expect(attachment.mimeType, 'application/pdf');

      final otherRecordId = await records.createRecord(
        title: 'Other record',
        content: '',
        recordType: RecordType.reference,
      );
      await expectLater(
        attachments.removeAttachment(
          recordId: otherRecordId,
          attachmentId: attachmentId,
        ),
        throwsA(isA<EntityNotFoundException>()),
      );
      expect((await attachments.listAttachments(recordId)).length, 1);

      await attachments.removeAttachment(
        recordId: recordId,
        attachmentId: attachmentId,
      );
      expect(await attachments.listAttachments(recordId), isEmpty);
      await expectLater(
        attachments.addAttachment(
          recordId: 'missing-record',
          localPath: '/private/local/file.pdf',
          fileName: 'file.pdf',
        ),
        throwsA(isA<EntityNotFoundException>()),
      );
    },
  );
}
