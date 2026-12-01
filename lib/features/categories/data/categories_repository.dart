import 'package:drift/drift.dart';

import '../../../core/database/app_database.dart';
import '../../../core/database/daos/categories_dao.dart';
import '../../../core/errors/repository_exceptions.dart';

class CategoriesRepository {
  CategoriesRepository(this._database) : _dao = _database.categoriesDao;

  final AppDatabase _database;
  final CategoriesDao _dao;

  Future<List<Category>> getAllCategories({bool includeDeleted = false}) {
    return _dao.getAllCategories(includeDeleted: includeDeleted);
  }

  Future<List<Category>> getChildCategories(
    String parentCategoryId, {
    bool includeDeleted = false,
  }) async {
    final parent = await _dao.getCategoryById(
      parentCategoryId,
      includeDeleted: includeDeleted,
    );
    if (parent == null) {
      throw EntityNotFoundException('Category', parentCategoryId);
    }
    return _dao.getChildCategories(
      parentCategoryId,
      includeDeleted: includeDeleted,
    );
  }

  Future<Category?> getCategoryById(String id, {bool includeDeleted = false}) {
    return _dao.getCategoryById(id, includeDeleted: includeDeleted);
  }

  Future<String> createCategory({
    required String name,
    String? parentCategoryId,
  }) {
    return _dao.createCategory(name: name, parentCategoryId: parentCategoryId);
  }

  Future<void> renameCategory(String id, String name) async {
    await _database.transaction(() async {
      final category = await _requireCategory(id);
      if (category.isBuiltIn) {
        throw const InvalidOperationException(
          'System categories cannot be renamed.',
        );
      }

      final updated = await _dao.renameCategory(id, name);
      if (updated == 0) {
        throw EntityNotFoundException('Category', id);
      }
    });
  }

  Future<void> softDeleteCategory(String id) async {
    await _database.transaction(() async {
      final category = await _requireCategory(id);
      if (category.isBuiltIn) {
        throw const InvalidOperationException(
          'System categories cannot be deleted.',
        );
      }
      if (await _dao.hasChildCategories(id)) {
        throw const InvalidOperationException(
          'A category with child categories cannot be deleted.',
        );
      }
      if (await _dao.hasRecords(id)) {
        throw const InvalidOperationException(
          'A category referenced by records cannot be deleted.',
        );
      }

      final deleted = await _dao.softDeleteCategory(id, DateTime.now().toUtc());
      if (deleted == 0) {
        throw EntityNotFoundException('Category', id);
      }
    });
  }

  Future<void> deleteCategorySafely(
    String id, {
    required bool moveRecordsToParent,
  }) async {
    await _database.transaction(() async {
      final category = await _requireCategory(id);
      if (category.isBuiltIn) {
        throw const InvalidOperationException(
          'System categories cannot be deleted.',
        );
      }

      final nextCategoryId = moveRecordsToParent
          ? category.parentCategoryId
          : null;
      if (nextCategoryId != null) {
        final parent = await _requireCategory(nextCategoryId);
        if (parent.deletedAt != null) {
          throw InvalidOperationException(
            'Parent category "$nextCategoryId" is deleted.',
          );
        }
      }

      final now = DateTime.now().toUtc();
      final children =
          await (_database.select(_database.categories)..where(
                (child) =>
                    child.parentCategoryId.equals(id) &
                    child.deletedAt.isNull(),
              ))
              .get();
      final childIds = children.map((child) => child.id).toSet();
      final records =
          await (_database.select(_database.records)..where(
                (record) =>
                    record.categoryId.equals(id) |
                    record.subcategoryId.equals(id),
              ))
              .get();

      for (final record in records) {
        final categoryWasDeleted = record.categoryId == id;
        var updatedCategoryId = record.categoryId;
        var updatedSubcategoryId = record.subcategoryId;
        if (categoryWasDeleted) {
          if (!moveRecordsToParent) {
            updatedCategoryId = null;
            updatedSubcategoryId = null;
          } else if (nextCategoryId != null) {
            updatedCategoryId = nextCategoryId;
            if (updatedSubcategoryId == null ||
                !childIds.contains(updatedSubcategoryId)) {
              updatedSubcategoryId = null;
            }
          } else if (updatedSubcategoryId != null &&
              childIds.contains(updatedSubcategoryId)) {
            updatedCategoryId = updatedSubcategoryId;
            updatedSubcategoryId = null;
          } else {
            updatedCategoryId = null;
            updatedSubcategoryId = null;
          }
        } else if (updatedSubcategoryId == id) {
          updatedSubcategoryId = null;
        }
        await (_database.update(
          _database.records,
        )..where((row) => row.id.equals(record.id))).write(
          RecordsCompanion(
            categoryId: Value(updatedCategoryId),
            subcategoryId: Value(updatedSubcategoryId),
            updatedAt: Value(now),
          ),
        );
      }

      for (final child in children) {
        await (_database.update(
          _database.categories,
        )..where((row) => row.id.equals(child.id))).write(
          CategoriesCompanion(
            parentCategoryId: Value(category.parentCategoryId),
            updatedAt: Value(now),
          ),
        );
      }

      final deleted = await _dao.softDeleteCategory(id, now);
      if (deleted == 0) throw EntityNotFoundException('Category', id);
    });
  }

  Future<Category> _requireCategory(String id) async {
    final category = await _dao.getCategoryById(id, includeDeleted: true);
    if (category == null) {
      throw EntityNotFoundException('Category', id);
    }
    if (category.deletedAt != null) {
      throw InvalidOperationException('Category "$id" is already deleted.');
    }
    return category;
  }
}
