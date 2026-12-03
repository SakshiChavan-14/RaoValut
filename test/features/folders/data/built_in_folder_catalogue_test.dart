import 'package:drift/native.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rao_valut/core/database/app_database.dart';
import 'package:rao_valut/core/database/tables/records.dart';
import 'package:rao_valut/features/folders/data/built_in_folder_catalogue.dart';
import 'package:rao_valut/features/folders/data/folders_repository.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  late AppDatabase database;
  late BuiltInFolderCatalogue catalogue;
  late FoldersRepository folders;

  setUp(() async {
    database = AppDatabase(NativeDatabase.memory());
    catalogue = await BuiltInFolderCatalogue.load();
    folders = FoldersRepository(database);
  });

  tearDown(() async {
    await database.close();
  });

  test('selects only confirmed structural headings with confirmed parents', () {
    expect(catalogue.folders, hasLength(22));
    expect(
      catalogue.exclusions.map((entry) => entry.entryId),
      containsAll([
        'section-b-046',
        'section-b-047',
        'section-b-048',
        'section-b-049',
        'section-b-050',
        'section-b-051',
        'section-b-061',
        'section-b-062',
        'section-b-063',
        'section-b-064',
        'section-b-066',
        'section-b-067',
        'section-b-068',
        'section-b-069',
      ]),
    );
    expect(catalogue.exclusions, hasLength(14));
    final exclusionsById = {
      for (final entry in catalogue.exclusions) entry.entryId: entry.reason,
    };
    for (final id in [
      'section-b-046',
      'section-b-047',
      'section-b-048',
      'section-b-049',
      'section-b-050',
      'section-b-051',
      'section-b-063',
      'section-b-064',
    ]) {
      expect(exclusionsById[id], contains('summary_incomplete'));
    }
    for (final id in [
      'section-b-061',
      'section-b-062',
      'section-b-066',
      'section-b-067',
      'section-b-068',
      'section-b-069',
    ]) {
      expect(exclusionsById[id], contains('parent'));
    }
    expect(
      catalogue.folders.map((folder) => folder.sourceEntryId),
      isNot(contains('section-b-034')),
    );
    expect(
      catalogue.folders.map((folder) => folder.sourceEntryId),
      isNot(contains('section-b-035')),
    );
    expect(
      catalogue.folders.map((folder) => folder.sourceEntryId),
      isNot(contains('section-b-065')),
    );
  });

  test(
    'installs exact names, source order, and parent-child relationships',
    () async {
      expect(catalogue.folders.map((folder) => folder.sourceEntryId), [
        'hierarchy-001',
        'hierarchy-002',
        'hierarchy-003',
        'hierarchy-004',
        'hierarchy-005',
        'hierarchy-038',
        'section-b-010',
        'section-b-013',
        'section-b-016',
        'section-b-019',
        'section-b-022',
        'section-b-025',
        'section-b-028',
        'section-b-031',
        'section-b-037',
        'section-b-038',
        'section-b-041',
        'section-b-045',
        'section-b-052',
        'section-b-055',
        'section-b-059',
        'section-b-071',
      ]);
      await catalogue.install(database);

      final roots = await folders.listFolders(rootsOnly: true);
      expect(roots.map((folder) => folder.displayName), ['STANDING ORDER 11']);

      final root = roots.single;
      final topLevel = await folders.listFolders(parentId: root.id);
      expect(topLevel.map((folder) => folder.displayName), [
        'ORGANISATIONS',
        'DIRECTIVES',
        'III) OTHER IMPORTANT ASPECTS',
        'IV) OTHER IMPORTANT RECORDS',
      ]);

      final organisations = topLevel.first;
      final organisationChildren = await folders.listFolders(
        parentId: organisations.id,
      );
      expect(organisationChildren.map((folder) => folder.displayName), [
        'I) SOCIAL AFFAIRS',
        'II. CURRENT AFFAIRS',
        '1. LEFT WING ORGANISATION:',
        'TERROR ORGANISATIONS',
      ]);

      final socialAffairs = organisationChildren.first;
      final communal = (await folders.listFolders(parentId: socialAffairs.id))
          .single;
      final communities = await folders.listFolders(parentId: communal.id);
      expect(communities.map((folder) => folder.displayName), [
        'A.HINDU ORGANISATIONS',
        'B. MUSLIM ORGANISATIONS',
        'C. CHRISTIAN ORGANISATIONS :',
        'D. DALIT ORGANISATIONS :',
        'E.LINGUISTIC ORGANISATIONS :',
        'F. FARMERS ORGANISATIONS :',
        'G. LABOUR ORGANISATIONS',
        'H. SERVICE ORGANISATIONS:',
        'I. STUDENT ORGANISATIONS :',
        'J. TEACHERS ORGANISATIONS',
      ]);

      final definitionBySourceId = {
        for (final definition in catalogue.folders)
          definition.sourceEntryId: definition,
      };
      for (final definition in catalogue.folders) {
        final folder = await database.foldersDao.getFolderById(definition.id);
        expect(folder, isNotNull);
        expect(folder!.displayName, definition.name);
        expect(folder.sourceName, definition.name);
        expect(folder.isBuiltIn, isTrue);
        final parentSourceId = definition.parentEntryId;
        expect(
          folder.parentId,
          parentSourceId == null
              ? isNull
              : definitionBySourceId[parentSourceId]!.id,
        );
      }

      final seededCount = await (database.select(
        database.folders,
      )..where((folder) => folder.isBuiltIn.equals(true))).get();
      expect(seededCount, hasLength(22));
    },
  );

  test(
    'repeated installation does not duplicate or overwrite folders',
    () async {
      final personalId = await folders.createFolder(name: 'Personal folder');
      final sameNameId = await folders.createFolder(name: 'ORGANISATIONS');

      await catalogue.install(database);
      final renamed = catalogue.folders.firstWhere(
        (folder) => folder.sourceEntryId == 'hierarchy-001',
      );
      await folders.renameFolder(renamed.id, 'My renamed catalogue');
      await catalogue.install(database);

      final allFolders = await folders.listFolders();
      expect(allFolders.where((folder) => folder.isBuiltIn), hasLength(22));
      expect(
        allFolders.where((folder) => folder.id == personalId),
        hasLength(1),
      );
      expect(
        allFolders.where((folder) => folder.id == sameNameId),
        hasLength(1),
      );

      final persisted = await database.foldersDao.getFolderById(renamed.id);
      expect(persisted!.displayName, 'My renamed catalogue');
      expect(persisted.sourceName, 'STANDING ORDER 11');
      expect(persisted.isBuiltIn, isTrue);
    },
  );

  test(
    'installation preserves existing records and folder assignments',
    () async {
      final userFolderId = await folders.createFolder(name: 'Existing folder');
      final recordId = await database.recordsDao.createRecord(
        title: 'Existing record',
        content: 'Keep this record unchanged.',
        recordType: RecordType.reference,
        folderId: userFolderId,
      );

      await catalogue.install(database);

      final record = await database.recordsDao.getRecordById(recordId);
      expect(record!.folderId, userFolderId);
      expect(record.title, 'Existing record');
      expect(record.content, 'Keep this record unchanged.');
      expect(
        (await database.foldersDao.getFolderById(userFolderId))!.isBuiltIn,
        isFalse,
      );
    },
  );

  test('built-in folders can be renamed and safely deleted', () async {
    await catalogue.install(database);
    final targetDefinition = catalogue.folders.firstWhere(
      (folder) => folder.sourceEntryId == 'section-b-037',
    );
    final target = await database.foldersDao.getFolderById(targetDefinition.id);
    final recordId = await database.recordsDao.createRecord(
      title: 'Current affairs record',
      content: 'Preserved on folder deletion.',
      recordType: RecordType.note,
      folderId: target!.id,
    );

    await folders.renameFolder(target.id, 'Renamed current affairs');
    final renamed = await database.foldersDao.getFolderById(target.id);
    expect(renamed!.displayName, 'Renamed current affairs');
    expect(renamed.sourceName, targetDefinition.name);

    await folders.deleteFolderSafely(target.id, moveRecordsToParent: true);
    final deleted = await database.foldersDao.getFolderById(
      target.id,
      includeDeleted: true,
    );
    final child = (await folders.listFolders(parentId: target.parentId!))
        .singleWhere(
          (folder) => folder.id == 'rao-valut-catalogue-v1-section-b-038',
        );
    final record = await database.recordsDao.getRecordById(recordId);

    expect(deleted!.deletedAt, isNotNull);
    expect(child.parentId, target.parentId);
    expect(record!.folderId, target.parentId);
    expect(record.content, 'Preserved on folder deletion.');

    await catalogue.install(database);
    expect(await database.foldersDao.getFolderById(target.id), isNull);
    expect(
      (await database.recordsDao.getRecordById(recordId))!.folderId,
      target.parentId,
    );
  });
}
