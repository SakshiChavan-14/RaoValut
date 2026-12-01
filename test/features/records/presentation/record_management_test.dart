import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:rao_valut/app/app.dart';
import 'package:rao_valut/app/router.dart';
import 'package:rao_valut/core/database/app_database.dart';
import 'package:rao_valut/core/database/tables/records.dart';
import 'package:rao_valut/core/services/shared_preferences_service.dart';
import 'package:rao_valut/providers/app_database_provider.dart';
import 'package:rao_valut/providers/shared_preferences_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  Future<AppDatabase> pumpApp(WidgetTester tester) async {
    SharedPreferences.setMockInitialValues({});
    tester.view.physicalSize = const Size(800, 1600);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final preferences = SharedPreferencesService(
      await SharedPreferences.getInstance(),
    );
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);

    appRouter.go('/');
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
    return database;
  }

  Future<void> openCreateScreen(WidgetTester tester) async {
    await tester.tap(find.byKey(const Key('add-record-button')));
    await tester.pumpAndSettle();
    expect(find.text('Create Record'), findsOneWidget);
  }

  Future<void> selectRecordType(WidgetTester tester, String label) async {
    await tester.tap(find.byKey(const Key('record-type-dropdown')));
    await tester.pumpAndSettle();
    await tester.tap(find.text(label).last);
    await tester.pumpAndSettle();
  }

  Future<void> chooseIncidentDateTime(WidgetTester tester) async {
    await tester.tap(find.byKey(const Key('incident-date-time-button')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('OK').last);
    await tester.pumpAndSettle();
    await tester.tap(find.text('OK').last);
    await tester.pumpAndSettle();
  }

  Future<void> saveRecord(WidgetTester tester) async {
    await tester.scrollUntilVisible(
      find.byKey(const Key('save-record-button')),
      300,
      scrollable: find.byType(Scrollable).last,
    );
    await tester.tap(find.byKey(const Key('save-record-button')));
    await tester.pumpAndSettle();
  }

  testWidgets('creates note, reference, and incident records', (tester) async {
    final database = await pumpApp(tester);
    final types = [
      (RecordType.note, 'Note', false),
      (RecordType.reference, 'Reference', false),
      (RecordType.incident, 'Incident Report', true),
    ];

    for (final (type, label, hasIncidentDate) in types) {
      await openCreateScreen(tester);
      await tester.enterText(
        find.byKey(const Key('record-title-field')),
        '$label record',
      );
      if (type != RecordType.note) {
        await selectRecordType(tester, label);
      }
      if (hasIncidentDate) await chooseIncidentDateTime(tester);
      await saveRecord(tester);
    }

    final records = await database.recordsDao.getRecords();
    expect(records.map((record) => record.recordType).toSet(), {
      RecordType.note,
      RecordType.reference,
      RecordType.incident,
    });
    expect(
      records
          .singleWhere((record) => record.recordType == RecordType.incident)
          .incidentDateTime,
      isNotNull,
    );
    expect(
      records
          .where((record) => record.recordType != RecordType.incident)
          .every((record) => record.incidentDateTime == null),
      isTrue,
    );
  });

  testWidgets('requires a title before saving', (tester) async {
    final database = await pumpApp(tester);
    await openCreateScreen(tester);

    await saveRecord(tester);

    expect(find.text('Enter a title.'), findsOneWidget);
    expect(await database.recordsDao.getRecords(), isEmpty);
  });

  testWidgets(
    'shows record details, edits fields, preserves createdAt, and toggles favourite',
    (tester) async {
      final database = AppDatabase(NativeDatabase.memory());
      final categoryId = await database.categoriesDao.createCategory(
        name: 'Personal',
      );
      final folderId = await database.foldersDao.createFolder(name: 'Journal');
      final id = await database.recordsDao.createRecord(
        title: 'Before edit',
        content: 'Full record content',
        recordType: RecordType.note,
        categoryId: categoryId,
        folderId: folderId,
      );
      final createdAt = (await database.recordsDao.getRecordById(id))!
          .createdAt;
      addTearDown(database.close);

      await _pumpAppWithDatabase(tester, database);
      await tester.tap(find.text('Before edit'));
      await tester.pumpAndSettle();

      expect(find.text('Full record content'), findsOneWidget);
      expect(find.text('Note'), findsOneWidget);
      expect(find.text('Personal'), findsOneWidget);
      expect(find.text('Journal'), findsOneWidget);
      expect(find.text('Created'), findsOneWidget);
      expect(find.text('Last updated'), findsOneWidget);

      await tester.tap(find.byKey(const Key('edit-record-button')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('record-title-field')),
        'After edit',
      );
      await saveRecord(tester);

      expect(find.text('After edit'), findsOneWidget);
      await tester.tap(find.byKey(const Key('toggle-favourite-button')));
      await tester.pumpAndSettle();

      final updated = await database.recordsDao.getRecordById(id);
      expect(updated!.title, 'After edit');
      expect(updated.createdAt, createdAt);
      expect(updated.isFavourite, isTrue);
    },
  );

  testWidgets('archives a record from its details screen', (tester) async {
    final database = AppDatabase(NativeDatabase.memory());
    final id = await database.recordsDao.createRecord(
      title: 'Archive me',
      content: '',
      recordType: RecordType.reference,
    );
    addTearDown(database.close);
    await _pumpAppWithDatabase(tester, database);

    await tester.tap(find.text('Archive me'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('archive-record-button')));
    await tester.pumpAndSettle();

    final record = await database.recordsDao.getRecordById(id);
    expect(record!.archivedAt, isNotNull);
    expect(find.text('Archive me'), findsNothing);
  });

  testWidgets('requires confirmation before moving a record to Trash', (
    tester,
  ) async {
    final database = AppDatabase(NativeDatabase.memory());
    final id = await database.recordsDao.createRecord(
      title: 'Trash me',
      content: '',
      recordType: RecordType.note,
    );
    addTearDown(database.close);
    await _pumpAppWithDatabase(tester, database);

    await tester.tap(find.text('Trash me'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('trash-record-button')));
    await tester.pumpAndSettle();
    expect(find.text('Move record to Trash?'), findsOneWidget);

    await tester.tap(find.byKey(const Key('cancel-trash-button')));
    await tester.pumpAndSettle();
    expect((await database.recordsDao.getRecordById(id))!.deletedAt, isNull);

    await tester.tap(find.byKey(const Key('trash-record-button')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('confirm-trash-button')));
    await tester.pumpAndSettle();

    expect((await database.recordsDao.getRecordById(id))!.deletedAt, isNotNull);
    expect(find.text('Trash me'), findsNothing);
  });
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
