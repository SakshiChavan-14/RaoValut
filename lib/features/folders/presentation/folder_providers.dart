import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/database/app_database.dart';
import '../../../providers/repositories_provider.dart';
import '../domain/folder_node.dart';

final folderTreeProvider = FutureProvider<List<FolderNode>>((ref) {
  return ref.watch(foldersRepositoryProvider).getFolderTree();
});

final folderRecordsProvider = FutureProvider.family<List<Record>, String?>((
  ref,
  folderId,
) {
  final repository = ref.watch(recordsRepositoryProvider);
  if (folderId == null) {
    return repository.listRecords(
      limit: 1000,
      includeArchived: true,
      unfiledOnly: true,
    );
  }
  return repository.listRecords(
    folderId: folderId,
    limit: 1000,
    includeArchived: true,
  );
});
