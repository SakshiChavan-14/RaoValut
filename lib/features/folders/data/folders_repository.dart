import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/folders_dao.dart';
import '../../../core/database/daos/records_dao.dart';
import '../../../core/errors/repository_exceptions.dart';
import '../domain/folder_node.dart';
import 'built_in_folder_catalogue.dart';

class FoldersRepository {
  FoldersRepository(this._database)
    : _foldersDao = _database.foldersDao,
      _recordsDao = _database.recordsDao;

  final AppDatabase _database;
  final FoldersDao _foldersDao;
  final RecordsDao _recordsDao;

  Future<List<Folder>> listFolders({
    String? parentId,
    bool rootsOnly = false,
  }) async {
    final folders = await _foldersDao.getFolders(
      parentId: parentId,
      rootsOnly: rootsOnly,
    );
    folders.sort(BuiltInFolderCatalogue.compare);
    return folders;
  }

  Future<List<Folder>> getChildFolders(String parentId) async {
    await _requireFolder(parentId);
    return _foldersDao.getChildFolders(parentId);
  }

  Future<List<FolderNode>> getFolderTree() async {
    final folders = await _foldersDao.getFolders();
    folders.sort(BuiltInFolderCatalogue.compare);
    final indexed = {for (final folder in folders) folder.id: folder};
    final childrenByParent = <String?, List<Folder>>{};
    for (final folder in folders) {
      childrenByParent.putIfAbsent(folder.parentId, () => []).add(folder);
    }

    final visited = <String>{};
    FolderNode buildNode(Folder folder, Set<String> ancestors) {
      if (!ancestors.add(folder.id)) {
        throw const InvalidOperationException(
          'The stored folder hierarchy contains a cycle.',
        );
      }
      visited.add(folder.id);
      final children = childrenByParent[folder.id] ?? const <Folder>[];
      final nodes = children
          .map((child) => buildNode(child, {...ancestors}))
          .toList(growable: false);
      return FolderNode(folder: folder, children: List.unmodifiable(nodes));
    }

    final roots = folders
        .where(
          (folder) =>
              folder.parentId == null || !indexed.containsKey(folder.parentId),
        )
        .map((folder) => buildNode(folder, <String>{}))
        .toList(growable: false);
    if (visited.length != folders.length) {
      throw const InvalidOperationException(
        'The stored folder hierarchy contains an unreachable cycle.',
      );
    }
    return roots;
  }

  Future<String> createFolder({required String name, String? parentId}) {
    return _foldersDao.createFolder(name: name, parentId: parentId);
  }

  Future<void> renameFolder(String id, String name) async {
    await _database.transaction(() async {
      await _requireFolder(id);
      final changed = await _foldersDao.renameFolder(id, name);
      if (changed == 0) {
        throw EntityNotFoundException('Folder', id);
      }
    });
  }

  Future<void> moveFolder({
    required String folderId,
    required String? parentId,
  }) async {
    await _foldersDao.moveFolder(folderId: folderId, parentId: parentId);
  }

  Future<void> moveRecordToFolder({
    required String recordId,
    required String? folderId,
  }) async {
    await _database.transaction(() async {
      final record = await _recordsDao.getRecordById(recordId);
      if (record == null) {
        throw EntityNotFoundException('Record', recordId);
      }
      if (folderId != null &&
          await _foldersDao.getFolderById(folderId) == null) {
        throw EntityNotFoundException('Folder', folderId);
      }

      await _recordsDao.updateRecord(
        recordId,
        RecordsCompanion(folderId: Value(folderId)),
      );
    });
  }

  Future<void> softDeleteFolder(String id) async {
    await _database.transaction(() async {
      await _requireFolder(id);
      if (await _foldersDao.hasChildren(id)) {
        throw const InvalidOperationException(
          'A folder with subfolders cannot be deleted.',
        );
      }
      if (await _foldersDao.hasRecords(id)) {
        throw const InvalidOperationException(
          'A folder containing records cannot be deleted.',
        );
      }

      final deleted = await _foldersDao.softDeleteFolder(
        id,
        DateTime.now().toUtc(),
      );
      if (deleted == 0) {
        throw EntityNotFoundException('Folder', id);
      }
    });
  }

  Future<void> deleteFolderSafely(
    String id, {
    required bool moveRecordsToParent,
  }) async {
    await _database.transaction(() async {
      final folder = await _requireFolder(id);
      final destinationId = moveRecordsToParent ? folder.parentId : null;
      if (destinationId != null) await _requireFolder(destinationId);

      final now = DateTime.now().toUtc();
      final records = await (_database.select(
        _database.records,
      )..where((record) => record.folderId.equals(id))).get();
      for (final record in records) {
        await _recordsDao.updateRecord(
          record.id,
          RecordsCompanion(folderId: Value(destinationId)),
        );
      }

      final children =
          await (_database.select(_database.folders)..where(
                (child) => child.parentId.equals(id) & child.deletedAt.isNull(),
              ))
              .get();
      for (final child in children) {
        await (_database.update(
          _database.folders,
        )..where((row) => row.id.equals(child.id))).write(
          FoldersCompanion(
            parentId: Value(folder.parentId),
            updatedAt: Value(now),
          ),
        );
      }

      final deleted = await _foldersDao.softDeleteFolder(id, now);
      if (deleted == 0) throw EntityNotFoundException('Folder', id);
    });
  }

  Future<Folder> _requireFolder(String id) async {
    final folder = await _foldersDao.getFolderById(id, includeDeleted: true);
    if (folder == null) {
      throw EntityNotFoundException('Folder', id);
    }
    if (folder.deletedAt != null) {
      throw InvalidOperationException('Folder "$id" is already deleted.');
    }
    return folder;
  }
}
