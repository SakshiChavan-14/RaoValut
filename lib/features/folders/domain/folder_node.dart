import '../../../core/database/app_database.dart';

class FolderNode {
  const FolderNode({required this.folder, required this.children});

  final Folder folder;
  final List<FolderNode> children;
}
