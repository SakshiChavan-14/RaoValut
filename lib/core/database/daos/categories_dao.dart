import 'package:drift/drift.dart';
import 'package:uuid/uuid.dart';

import '../app_database.dart';
import '../tables/categories.dart';
import '../tables/records.dart';

part 'categories_dao.g.dart';

@DriftAccessor(tables: [Categories, Records])
class CategoriesDao extends DatabaseAccessor<AppDatabase>
    with _$CategoriesDaoMixin {
  CategoriesDao(super.db);

  Future<List<Category>> getAllCategories({bool includeDeleted = false}) {
    final query = select(categories);
    if (!includeDeleted) {
      query.where((category) => category.deletedAt.isNull());
    }
    query.orderBy([(category) => OrderingTerm.asc(category.displayName)]);
    return query.get();
  }

  Future<List<Category>> getChildCategories(
    String parentCategoryId, {
    bool includeDeleted = false,
  }) {
    final query = select(categories)
      ..where((category) => category.parentCategoryId.equals(parentCategoryId));
    if (!includeDeleted) {
      query.where((category) => category.deletedAt.isNull());
    }
    query.orderBy([(category) => OrderingTerm.asc(category.displayName)]);
    return query.get();
  }

  Future<Category?> getCategoryById(String id, {bool includeDeleted = false}) {
    final query = select(categories)
      ..where((category) => category.id.equals(id));
    if (!includeDeleted) {
      query.where((category) => category.deletedAt.isNull());
    }
    return query.getSingleOrNull();
  }

  Future<String> createCategory({
    required String name,
    String? parentCategoryId,
  }) async {
    _validateName(name);
    final id = const Uuid().v4();
    final now = DateTime.now().toUtc();

    await transaction(() async {
      if (parentCategoryId != null) {
        final parent = await getCategoryById(parentCategoryId);
        if (parent == null) {
          throw ArgumentError.value(
            parentCategoryId,
            'parentCategoryId',
            'Parent category does not exist or is deleted.',
          );
        }
      }

      await into(categories).insert(
        CategoriesCompanion.insert(
          id: id,
          displayName: name.trim(),
          parentCategoryId: Value(parentCategoryId),
          createdAt: Value(now),
          updatedAt: Value(now),
        ),
      );
    });

    return id;
  }

  Future<int> renameCategory(String id, String name) {
    _validateName(name);
    return (update(categories)..where(
          (category) =>
              category.id.equals(id) &
              category.isBuiltIn.equals(false) &
              category.deletedAt.isNull(),
        ))
        .write(
          CategoriesCompanion(
            displayName: Value(name.trim()),
            updatedAt: Value(DateTime.now().toUtc()),
          ),
        );
  }

  Future<bool> hasChildCategories(String id) async {
    final children = await (select(
      categories,
    )..where((category) => category.parentCategoryId.equals(id))).get();
    return children.isNotEmpty;
  }

  Future<bool> hasRecords(String id) async {
    final matchingRecords =
        await (select(records)..where(
              (record) =>
                  record.categoryId.equals(id) |
                  record.subcategoryId.equals(id),
            ))
            .get();
    return matchingRecords.isNotEmpty;
  }

  Future<int> softDeleteCategory(String id, DateTime deletedAt) {
    return (update(categories)..where(
          (category) =>
              category.id.equals(id) &
              category.isBuiltIn.equals(false) &
              category.deletedAt.isNull(),
        ))
        .write(
          CategoriesCompanion(
            deletedAt: Value(deletedAt.toUtc()),
            updatedAt: Value(deletedAt.toUtc()),
          ),
        );
  }

  static void _validateName(String name) {
    if (name.trim().isEmpty) {
      throw ArgumentError.value(name, 'name', 'Category name cannot be empty.');
    }
  }
}
