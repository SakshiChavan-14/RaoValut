import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../features/attachments/data/record_attachments_repository.dart';
import '../features/categories/data/categories_repository.dart';
import '../features/folders/data/folders_repository.dart';
import '../features/records/data/records_repository.dart';
import 'app_database_provider.dart';

final recordsRepositoryProvider = Provider<RecordsRepository>(
  (ref) => RecordsRepository(ref.watch(appDatabaseProvider)),
);

final categoriesRepositoryProvider = Provider<CategoriesRepository>(
  (ref) => CategoriesRepository(ref.watch(appDatabaseProvider)),
);

final foldersRepositoryProvider = Provider<FoldersRepository>(
  (ref) => FoldersRepository(ref.watch(appDatabaseProvider)),
);

final recordAttachmentsRepositoryProvider =
    Provider<RecordAttachmentsRepository>(
      (ref) => RecordAttachmentsRepository(ref.watch(appDatabaseProvider)),
    );
