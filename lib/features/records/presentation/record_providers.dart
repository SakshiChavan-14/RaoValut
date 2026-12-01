import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/database/app_database.dart';
import '../../../providers/repositories_provider.dart';

final recentRecordsProvider = FutureProvider<List<Record>>((ref) {
  return ref.watch(recordsRepositoryProvider).listRecords(limit: 100);
});

final recordDetailsProvider = FutureProvider.family<RecordDetails?, String>((
  ref,
  id,
) async {
  final records = ref.watch(recordsRepositoryProvider);
  final record = await records.getRecordById(id);
  if (record == null) return null;

  final categories = ref.watch(categoriesRepositoryProvider);
  final folders = ref.watch(foldersRepositoryProvider);
  final category = record.categoryId == null
      ? null
      : await categories.getCategoryById(record.categoryId!);
  final allFolders = await folders.listFolders();
  Folder? folder;
  for (final item in allFolders) {
    if (item.id == record.folderId) {
      folder = item;
      break;
    }
  }

  return RecordDetails(
    record: record,
    categoryName: category?.displayName,
    folderName: folder?.displayName,
  );
});

class RecordDetails {
  const RecordDetails({
    required this.record,
    this.categoryName,
    this.folderName,
  });

  final Record record;
  final String? categoryName;
  final String? folderName;
}
