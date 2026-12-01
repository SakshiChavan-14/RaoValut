import '../../../core/database/app_database.dart';

class CategoryNode {
  const CategoryNode({required this.category, required this.children});

  final Category category;
  final List<CategoryNode> children;
}
