import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app/app.dart';
import 'core/database/app_database.dart';
import 'features/folders/data/built_in_folder_catalogue.dart';
import 'core/services/shared_preferences_service.dart';
import 'providers/app_database_provider.dart';
import 'providers/shared_preferences_provider.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final preferences = await SharedPreferences.getInstance();
  final database = AppDatabase();
  final folderCatalogue = await BuiltInFolderCatalogue.load();
  await folderCatalogue.install(database);

  runApp(
    ProviderScope(
      overrides: [
        appDatabaseProvider.overrideWith((ref) {
          ref.onDispose(database.close);
          return database;
        }),
        sharedPreferencesServiceProvider.overrideWithValue(
          SharedPreferencesService(preferences),
        ),
      ],
      child: const RaoValutApp(),
    ),
  );
}
