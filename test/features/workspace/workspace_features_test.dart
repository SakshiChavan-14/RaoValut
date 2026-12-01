import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:rao_valut/app/app.dart';
import 'package:rao_valut/app/router.dart';
import 'package:rao_valut/core/database/app_database.dart';
import 'package:rao_valut/core/database/tables/records.dart';
import 'package:rao_valut/core/services/shared_preferences_service.dart';
import 'package:rao_valut/features/records/data/records_repository.dart';
import 'package:rao_valut/providers/app_database_provider.dart';
import 'package:rao_valut/providers/shared_preferences_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  testWidgets(
    'creates and renames nested folders and safely deletes a populated folder',
    (tester) async {
      final database = await _pumpApp(tester);
      await _openDestination(tester, 'Folders');

      await tester.tap(find.byKey(const Key('create-folder-button')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('folder-name-field')),
        'Parent folder',
      );
      await tester.tap(find.byKey(const Key('save-folder-name-button')));
      await tester.pumpAndSettle();

      final parentId = (await database.foldersDao.getFolders()).single.id;
      final recordId = await database.recordsDao.createRecord(
        title: 'Keep this record',
        content: 'Preserved when the folder is deleted',
        recordType: RecordType.note,
        folderId: parentId,
      );

      await tester.tap(find.byKey(Key('folder-actions-$parentId')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('New subfolder'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('folder-name-field')),
        'Old child name',
      );
      await tester.tap(find.byKey(const Key('save-folder-name-button')));
      await tester.pumpAndSettle();

      final childId = (await database.foldersDao.getFolders(parentId: parentId))
          .single
          .id;
      await tester.tap(find.text('Parent folder').first);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(Key('folder-actions-$childId')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Rename'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('folder-name-field')),
        'Renamed child',
      );
      await tester.tap(find.byKey(const Key('save-folder-name-button')));
      await tester.pumpAndSettle();

      await tester.tap(find.byKey(Key('folder-actions-$parentId')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Delete').last);
      await tester.pumpAndSettle();
      expect(find.textContaining('1 record(s)'), findsOneWidget);
      await tester.tap(find.byKey(const Key('confirm-folder-delete-button')));
      await tester.pumpAndSettle();

      expect(
        (await database.recordsDao.getRecordById(recordId))!.folderId,
        isNull,
      );
      expect(
        (await database.foldersDao.getFolderById(childId))!.parentId,
        isNull,
      );
      expect(
        (await database.foldersDao.getFolderById(
          parentId,
          includeDeleted: true,
        ))!.deletedAt,
        isNotNull,
      );
      expect(find.text('Renamed child'), findsOneWidget);
    },
  );

  testWidgets('moves a record between folders and out to Unfiled', (
    tester,
  ) async {
    final database = AppDatabase(NativeDatabase.memory());
    final sourceId = await database.foldersDao.createFolder(name: 'Source');
    final destinationId = await database.foldersDao.createFolder(
      name: 'Destination',
    );
    final recordId = await database.recordsDao.createRecord(
      title: 'Move between folders',
      content: '',
      recordType: RecordType.reference,
      folderId: sourceId,
    );
    addTearDown(database.close);
    await _pumpAppWithDatabase(tester, database);
    await _openDestination(tester, 'Folders');

    await tester.tap(find.text('Source').first);
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(Key('move-record-$recordId')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('record-folder-destination')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Destination').last);
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('confirm-record-move-button')));
    await tester.pumpAndSettle();
    expect(
      (await database.recordsDao.getRecordById(recordId))!.folderId,
      destinationId,
    );

    await tester.tap(find.text('Destination').first);
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(Key('move-record-$recordId')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('record-folder-destination')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Unfiled').last);
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('confirm-record-move-button')));
    await tester.pumpAndSettle();
    expect(
      (await database.recordsDao.getRecordById(recordId))!.folderId,
      isNull,
    );
  });

  testWidgets(
    'creates nested categories and safely preserves assigned records',
    (tester) async {
      final database = await _pumpApp(tester);
      await _openDestination(tester, 'Categories');

      await tester.tap(find.byKey(const Key('create-category-button')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('category-name-field')),
        'Work',
      );
      await tester.tap(find.byKey(const Key('save-category-name-button')));
      await tester.pumpAndSettle();
      final parentId =
          (await database.categoriesDao.getAllCategories()).single.id;

      await tester.tap(find.byKey(Key('category-actions-$parentId')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Rename'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('category-name-field')),
        'Work categories',
      );
      await tester.tap(find.byKey(const Key('save-category-name-button')));
      await tester.pumpAndSettle();

      await tester.tap(find.byKey(Key('category-actions-$parentId')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('New subcategory'));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('category-name-field')),
        'Travel',
      );
      await tester.tap(find.byKey(const Key('save-category-name-button')));
      await tester.pumpAndSettle();

      final childId = (await database.categoriesDao.getChildCategories(
        parentId,
      )).single.id;
      appRouter.go('/');
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('add-record-button')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('record-title-field')),
        'Work trip',
      );
      await tester.tap(find.byKey(const Key('record-category-dropdown')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Work categories').last);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('record-subcategory-dropdown')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Travel').last);
      await tester.pumpAndSettle();
      await _saveRecord(tester);
      final recordId = (await database.recordsDao.getRecords()).single.id;

      await _openDestination(tester, 'Categories');
      await tester.tap(find.text('Work categories').first);
      await tester.pumpAndSettle();
      expect(find.text('Work trip'), findsOneWidget);

      await tester.tap(find.byKey(Key('category-actions-$parentId')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Delete').last);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('confirm-category-delete-button')));
      await tester.pumpAndSettle();

      final record = await database.recordsDao.getRecordById(recordId);
      expect(record!.categoryId, childId);
      expect(record.subcategoryId, isNull);
      expect(
        (await database.categoriesDao.getCategoryById(childId))!
            .parentCategoryId,
        isNull,
      );
    },
  );

  testWidgets('assigns and removes a category and subcategory in the form', (
    tester,
  ) async {
    final database = AppDatabase(NativeDatabase.memory());
    final categoryId = await database.categoriesDao.createCategory(
      name: 'Personal',
    );
    final subcategoryId = await database.categoriesDao.createCategory(
      name: 'Travel',
      parentCategoryId: categoryId,
    );
    addTearDown(database.close);
    await _pumpAppWithDatabase(tester, database);

    await tester.tap(find.byKey(const Key('add-record-button')));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('record-title-field')),
      'Travel note',
    );
    await tester.tap(find.byKey(const Key('record-category-dropdown')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Personal').last);
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('record-subcategory-dropdown')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Travel').last);
    await tester.pumpAndSettle();
    await _saveRecord(tester);

    final record = (await database.recordsDao.getRecords()).single;
    expect(record.categoryId, categoryId);
    expect(record.subcategoryId, subcategoryId);

    await tester.tap(find.text('Travel note'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('edit-record-button')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('record-category-dropdown')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('No category').last);
    await tester.pumpAndSettle();
    await _saveRecord(tester);

    final edited = await database.recordsDao.getRecordById(record.id);
    expect(edited!.categoryId, isNull);
    expect(edited.subcategoryId, isNull);
  });

  testWidgets('searches title and content, includes archive, excludes Trash', (
    tester,
  ) async {
    final database = AppDatabase(NativeDatabase.memory());
    final records = RecordsRepository(database);
    final titleMatch = await records.createRecord(
      title: 'needle in title',
      content: '',
      recordType: RecordType.note,
    );
    final contentMatch = await records.createRecord(
      title: 'Other record',
      content: 'needle in content',
      recordType: RecordType.reference,
    );
    final archivedMatch = await records.createRecord(
      title: 'Archived needle',
      content: '',
      recordType: RecordType.incident,
    );
    final trashedMatch = await records.createRecord(
      title: 'Trashed needle',
      content: '',
      recordType: RecordType.note,
    );
    await records.archiveRecord(archivedMatch);
    await records.moveToTrash(trashedMatch);
    addTearDown(database.close);
    await _pumpAppWithDatabase(tester, database);
    await tester.tap(find.text('Search').last);
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const Key('record-search-field')),
      'needle',
    );
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();

    expect(find.text('needle in title'), findsOneWidget);
    expect(find.text('Other record'), findsOneWidget);
    expect(find.text('Archived needle'), findsOneWidget);
    expect(find.text('Trashed needle'), findsNothing);
    expect(find.textContaining('· Archived'), findsOneWidget);
    expect(titleMatch, isNot(contentMatch));

    await tester.tap(find.byKey(const Key('clear-record-search-button')));
    await tester.pumpAndSettle();
    expect(find.text('Search your records'), findsOneWidget);

    await tester.enterText(
      find.byKey(const Key('record-search-field')),
      'no matching record',
    );
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();
    expect(find.text('No results'), findsOneWidget);
  });

  testWidgets('loads additional search result pages', (tester) async {
    final database = AppDatabase(NativeDatabase.memory());
    final records = RecordsRepository(database);
    for (var index = 0; index < 51; index++) {
      await records.createRecord(
        title: 'Paged result ${index.toString().padLeft(2, '0')}',
        content: 'pagination needle',
        recordType: RecordType.note,
      );
    }
    final allMatches = await records.searchRecords(
      'pagination needle',
      limit: 100,
    );
    final expectedLaterResult = allMatches[50].title;
    addTearDown(database.close);
    await _pumpAppWithDatabase(tester, database);
    await tester.tap(find.text('Search').last);
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('record-search-field')),
      'pagination needle',
    );
    await tester.pump(const Duration(milliseconds: 300));
    await tester.pumpAndSettle();

    expect(find.text(expectedLaterResult), findsNothing);
    final loadMoreButton = find.byKey(
      const Key('load-more-search-results-button'),
    );
    tester.widget<TextButton>(loadMoreButton).onPressed!();
    await tester.pumpAndSettle();
    expect(find.text(expectedLaterResult), findsOneWidget);
  });

  testWidgets('lists favourites and removes a record from favourites', (
    tester,
  ) async {
    final database = AppDatabase(NativeDatabase.memory());
    final records = RecordsRepository(database);
    final favouriteId = await records.createRecord(
      title: 'Favourite record',
      content: '',
      recordType: RecordType.note,
    );
    await records.markFavourite(favouriteId);
    await records.createRecord(
      title: 'Regular record',
      content: '',
      recordType: RecordType.reference,
    );
    addTearDown(database.close);
    await _pumpAppWithDatabase(tester, database);
    await tester.tap(find.text('Favourites').last);
    await tester.pumpAndSettle();

    expect(find.text('Favourite record'), findsOneWidget);
    expect(find.text('Regular record'), findsNothing);
    await tester.tap(find.byKey(Key('remove-favourite-$favouriteId')));
    await tester.pumpAndSettle();
    expect(
      (await database.recordsDao.getRecordById(favouriteId))!.isFavourite,
      isFalse,
    );
    expect(find.text('No favourite records yet.'), findsOneWidget);
  });

  testWidgets('lists Archive records and restores them', (tester) async {
    final database = AppDatabase(NativeDatabase.memory());
    final records = RecordsRepository(database);
    final archivedId = await records.createRecord(
      title: 'Archived record',
      content: '',
      recordType: RecordType.note,
    );
    await records.archiveRecord(archivedId);
    await records.createRecord(
      title: 'Active record',
      content: '',
      recordType: RecordType.note,
    );
    addTearDown(database.close);
    await _pumpAppWithDatabase(tester, database);
    await _openDestination(tester, 'Archive');

    expect(find.text('Archived record'), findsOneWidget);
    expect(find.text('Active record'), findsNothing);
    await tester.tap(find.byKey(Key('restore-archive-$archivedId')));
    await tester.pumpAndSettle();
    expect(
      (await database.recordsDao.getRecordById(archivedId))!.archivedAt,
      isNull,
    );
    expect(find.text('No archived records.'), findsOneWidget);
  });

  testWidgets(
    'restores Trash records and requires confirmation for permanent deletion and emptying',
    (tester) async {
      final database = AppDatabase(NativeDatabase.memory());
      final records = RecordsRepository(database);
      final restoredId = await records.createRecord(
        title: 'Restore from Trash',
        content: '',
        recordType: RecordType.note,
      );
      final deletedId = await records.createRecord(
        title: 'Permanently delete',
        content: '',
        recordType: RecordType.reference,
      );
      final emptiedId = await records.createRecord(
        title: 'Empty with confirmation',
        content: '',
        recordType: RecordType.note,
      );
      await records.moveToTrash(restoredId);
      await records.moveToTrash(deletedId);
      await records.moveToTrash(emptiedId);
      addTearDown(database.close);
      await _pumpAppWithDatabase(tester, database);
      await _openDestination(tester, 'Trash');

      await tester.tap(find.byKey(Key('restore-trash-$restoredId')));
      await tester.pumpAndSettle();
      expect(
        (await database.recordsDao.getRecordById(restoredId))!.deletedAt,
        isNull,
      );

      await tester.tap(find.byKey(Key('delete-permanently-$deletedId')));
      await tester.pumpAndSettle();
      expect(find.textContaining('This cannot be undone.'), findsOneWidget);
      await tester.tap(find.text('Cancel').last);
      await tester.pumpAndSettle();
      expect(await database.recordsDao.getRecordById(deletedId), isNotNull);

      await tester.tap(find.byKey(Key('delete-permanently-$deletedId')));
      await tester.pumpAndSettle();
      await tester.tap(
        find.byKey(const Key('confirm-permanent-delete-button')),
      );
      await tester.pumpAndSettle();
      expect(await database.recordsDao.getRecordById(deletedId), isNull);

      await tester.tap(find.byKey(const Key('empty-trash-button')));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('Permanently delete all 1 record(s)'),
        findsOneWidget,
      );
      await tester.tap(find.text('Cancel').last);
      await tester.pumpAndSettle();
      expect(await database.recordsDao.getRecordById(emptiedId), isNotNull);

      await tester.tap(find.byKey(const Key('empty-trash-button')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('confirm-empty-trash-button')));
      await tester.pumpAndSettle();
      expect(await database.recordsDao.getRecordById(emptiedId), isNull);
    },
  );
}

Future<AppDatabase> _pumpApp(WidgetTester tester) async {
  final database = AppDatabase(NativeDatabase.memory());
  addTearDown(database.close);
  await _pumpAppWithDatabase(tester, database);
  return database;
}

Future<void> _pumpAppWithDatabase(
  WidgetTester tester,
  AppDatabase database,
) async {
  SharedPreferences.setMockInitialValues({});
  tester.view.physicalSize = const Size(800, 1600);
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  appRouter.go('/');
  final preferences = SharedPreferencesService(
    await SharedPreferences.getInstance(),
  );
  await tester.pumpWidget(
    ProviderScope(
      overrides: [
        appDatabaseProvider.overrideWithValue(database),
        sharedPreferencesServiceProvider.overrideWithValue(preferences),
      ],
      child: const RaoValutApp(),
    ),
  );
  await tester.pumpAndSettle();
}

Future<void> _openDestination(WidgetTester tester, String destination) async {
  await tester.tap(find.byIcon(Icons.menu));
  await tester.pumpAndSettle();
  await tester.tap(find.text(destination).last);
  await tester.pumpAndSettle();
}

Future<void> _saveRecord(WidgetTester tester) async {
  await tester.scrollUntilVisible(
    find.byKey(const Key('save-record-button')),
    300,
    scrollable: find.byType(Scrollable).last,
  );
  await tester.tap(find.byKey(const Key('save-record-button')));
  await tester.pumpAndSettle();
}
