import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/database/app_database.dart';
import '../../../providers/repositories_provider.dart';
import '../domain/category_node.dart';

final categoryTreeProvider = FutureProvider<List<CategoryNode>>((ref) async {
  final categories = await ref
      .watch(categoriesRepositoryProvider)
      .getAllCategories();
  final indexed = {for (final category in categories) category.id: category};
  final childrenByParent = <String?, List<Category>>{};
  for (final category in categories) {
    childrenByParent
        .putIfAbsent(category.parentCategoryId, () => [])
        .add(category);
  }

  final visited = <String>{};
  CategoryNode buildNode(Category category, Set<String> ancestors) {
    if (!ancestors.add(category.id)) {
      throw StateError('The stored category hierarchy contains a cycle.');
    }
    visited.add(category.id);
    final children = childrenByParent[category.id] ?? const [];
    return CategoryNode(
      category: category,
      children: [
        for (final child in children) buildNode(child, {...ancestors}),
      ],
    );
  }

  final roots = categories
      .where(
        (category) =>
            category.parentCategoryId == null ||
            !indexed.containsKey(category.parentCategoryId),
      )
      .map((category) => buildNode(category, <String>{}))
      .toList(growable: false);
  if (visited.length != categories.length) {
    throw StateError('The stored category hierarchy contains a cycle.');
  }
  return roots;
});

final categoryRecordsProvider = FutureProvider.family<List<Record>, String>((
  ref,
  categoryId,
) {
  return ref
      .watch(recordsRepositoryProvider)
      .listRecordsForCategory(
        categoryId: categoryId,
        limit: 1000,
        includeArchived: true,
      );
});
