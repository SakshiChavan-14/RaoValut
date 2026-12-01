import 'package:drift/drift.dart';
import 'package:uuid/uuid.dart';

import '../app_database.dart';
import '../tables/folders.dart';
import '../tables/records.dart';

part 'folders_dao.g.dart';

@DriftAccessor(tables: [Folders, Records])
class FoldersDao extends DatabaseAccessor<AppDatabase> with _$FoldersDaoMixin {
  FoldersDao(super.db);

  Future<Folder?> getFolderById(String id, {bool includeDeleted = false}) {
    final query = select(folders)..where((folder) => folder.id.equals(id));
    if (!includeDeleted) {
      query.where((folder) => folder.deletedAt.isNull());
    }
    return query.getSingleOrNull();
  }

  Future<List<Folder>> getFolders({
    String? parentId,
    bool rootsOnly = false,
    bool includeDeleted = false,
  }) {
    final query = select(folders);
    if (parentId != null) {
      query.where((folder) => folder.parentId.equals(parentId));
    } else if (rootsOnly) {
      query.where((folder) => folder.parentId.isNull());
    }
    if (!includeDeleted) {
      query.where((folder) => folder.deletedAt.isNull());
    }
    query.orderBy([(folder) => OrderingTerm.asc(folder.displayName)]);
    return query.get();
  }

  Future<List<Folder>> getChildFolders(
    String parentId, {
    bool includeDeleted = false,
  }) {
    return getFolders(parentId: parentId, includeDeleted: includeDeleted);
  }

  Future<String> createFolder({required String name, String? parentId}) async {
    _validateName(name);
    final id = const Uuid().v4();
    final now = DateTime.now().toUtc();

    await transaction(() async {
      await _validateParentChain(parentId, folderIdBeingMoved: null);
      await into(folders).insert(
        FoldersCompanion.insert(
          id: id,
          displayName: name.trim(),
          parentId: Value(parentId),
          createdAt: now,
          updatedAt: now,
        ),
      );
    });

    return id;
  }

  Future<int> renameFolder(String id, String name) {
    _validateName(name);
    return (update(folders)
          ..where((folder) => folder.id.equals(id) & folder.deletedAt.isNull()))
        .write(
          FoldersCompanion(
            displayName: Value(name.trim()),
            updatedAt: Value(DateTime.now().toUtc()),
          ),
        );
  }

  Future<void> moveFolder({
    required String folderId,
    required String? parentId,
  }) async {
    await transaction(() async {
      final folder = await getFolderById(folderId);
      if (folder == null) {
        throw ArgumentError.value(
          folderId,
          'folderId',
          'Folder does not exist or is deleted.',
        );
      }

      await _validateParentChain(parentId, folderIdBeingMoved: folderId);
      await (update(folders)..where((row) => row.id.equals(folderId))).write(
        FoldersCompanion(
          parentId: Value(parentId),
          updatedAt: Value(DateTime.now().toUtc()),
        ),
      );
    });
  }

  Future<bool> hasChildren(String id) async {
    final children = await (select(
      folders,
    )..where((folder) => folder.parentId.equals(id))).get();
    return children.isNotEmpty;
  }

  Future<bool> hasRecords(String id) async {
    final matchingRecords = await (select(
      records,
    )..where((record) => record.folderId.equals(id))).get();
    return matchingRecords.isNotEmpty;
  }

  Future<int> softDeleteFolder(String id, DateTime deletedAt) {
    return (update(folders)
          ..where((folder) => folder.id.equals(id) & folder.deletedAt.isNull()))
        .write(
          FoldersCompanion(
            deletedAt: Value(deletedAt.toUtc()),
            updatedAt: Value(deletedAt.toUtc()),
          ),
        );
  }

  Future<void> _validateParentChain(
    String? parentId, {
    required String? folderIdBeingMoved,
  }) async {
    final visited = <String>{};
    var currentId = parentId;

    while (currentId != null) {
      if (currentId == folderIdBeingMoved) {
        throw ArgumentError.value(
          parentId,
          'parentId',
          'A folder cannot be moved into itself or one of its descendants.',
        );
      }
      if (!visited.add(currentId)) {
        throw StateError('The existing folder hierarchy contains a cycle.');
      }

      final parent = await getFolderById(currentId);
      if (parent == null) {
        throw ArgumentError.value(
          parentId,
          'parentId',
          'Parent folder does not exist or is deleted.',
        );
      }
      currentId = parent.parentId;
    }
  }

  static void _validateName(String name) {
    if (name.trim().isEmpty) {
      throw ArgumentError.value(name, 'name', 'Folder name cannot be empty.');
    }
  }
}
