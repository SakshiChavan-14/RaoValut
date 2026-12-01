import 'package:drift/native.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:rao_valut/app/app.dart';
import 'package:rao_valut/core/database/app_database.dart';
import 'package:rao_valut/core/services/shared_preferences_service.dart';
import 'package:rao_valut/providers/app_database_provider.dart';
import 'package:rao_valut/providers/shared_preferences_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  Future<SharedPreferencesService> createPreferencesService() async {
    SharedPreferences.setMockInitialValues({});
    return SharedPreferencesService(await SharedPreferences.getInstance());
  }

  testWidgets('shows the notes empty state with mobile navigation', (
    tester,
  ) async {
    final preferencesService = await createPreferencesService();
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);

    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          appDatabaseProvider.overrideWithValue(database),
          sharedPreferencesServiceProvider.overrideWithValue(
            preferencesService,
          ),
        ],
        child: const RaoValutApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Rao Valut'), findsOneWidget);
    expect(find.text('No records yet'), findsOneWidget);
    expect(find.byType(NavigationBar), findsOneWidget);
  });

  testWidgets('shows the sidebar at desktop widths', (tester) async {
    tester.view.physicalSize = const Size(1200, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final preferencesService = await createPreferencesService();
    final database = AppDatabase(NativeDatabase.memory());
    addTearDown(database.close);
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          appDatabaseProvider.overrideWithValue(database),
          sharedPreferencesServiceProvider.overrideWithValue(
            preferencesService,
          ),
        ],
        child: const RaoValutApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(NavigationRail), findsOneWidget);
    expect(find.byType(NavigationBar), findsNothing);
  });
}
