import 'dart:convert';

import 'package:drift/drift.dart';
import 'package:flutter/services.dart';

import '../../../core/database/app_database.dart';

class BuiltInFolderDefinition {
  const BuiltInFolderDefinition({
    required this.id,
    required this.sourceEntryId,
    required this.name,
    required this.parentEntryId,
  });

  final String id;
  final String sourceEntryId;
  final String name;
  final String? parentEntryId;
}

class BuiltInFolderExclusion {
  const BuiltInFolderExclusion({required this.entryId, required this.reason});

  final String entryId;
  final String reason;
}

class BuiltInFolderCatalogue {
  BuiltInFolderCatalogue._({required this.folders, required this.exclusions});

  static const assetPath = 'Refrences/rao_valut_taxonomy_manifest.json';
  static const _idPrefix = 'rao-valut-catalogue-v1-';
  static const _verifiedStatuses = {'verified', 'corrected'};
  static const _sourceOrder = [
    'hierarchy-001',
    'hierarchy-002',
    'hierarchy-003',
    'hierarchy-004',
    'hierarchy-005',
    'hierarchy-038',
    'section-b-010',
    'section-b-013',
    'section-b-016',
    'section-b-019',
    'section-b-022',
    'section-b-025',
    'section-b-028',
    'section-b-031',
    'section-b-037',
    'section-b-038',
    'section-b-041',
    'section-b-045',
    'section-b-052',
    'section-b-055',
    'section-b-059',
    'section-b-071',
  ];
  static final _orderByFolderId = {
    for (var index = 0; index < _sourceOrder.length; index++)
      '$_idPrefix${_sourceOrder[index]}': index,
  };

  final List<BuiltInFolderDefinition> folders;
  final List<BuiltInFolderExclusion> exclusions;

  static Future<BuiltInFolderCatalogue> load() async {
    final json = await rootBundle.loadString(assetPath);
    return parse(json);
  }

  static BuiltInFolderCatalogue parse(String json) {
    final manifest = _asMap(jsonDecode(json), 'manifest');
    final rawEntries = manifest['entries'];
    if (rawEntries is! List) {
      throw const FormatException('Taxonomy manifest entries must be a list.');
    }

    final entries = rawEntries
        .map((entry) => _asMap(entry, 'manifest entry'))
        .toList(growable: false);
    final entryById = <String, Map<String, dynamic>>{};
    for (final entry in entries) {
      final id = _requiredString(entry, 'id');
      if (entryById.containsKey(id)) {
        throw FormatException('Duplicate taxonomy entry ID: $id');
      }
      entryById[id] = entry;
    }

    final headings = entries
        .where((entry) => entry['entry_type'] == 'structural_heading')
        .toList(growable: false);
    final eligible = <String, Map<String, dynamic>>{};
    final exclusions = <BuiltInFolderExclusion>[];

    for (final entry in headings) {
      final id = _requiredString(entry, 'id');
      final status = _asMap(
        entry['original_scan_verification'],
        'original_scan_verification for $id',
      )['status'];
      final completeness = entry['entry_completeness'];
      final ambiguity = _asMap(
        entry['duplicate_or_ambiguity_status'],
        'duplicate_or_ambiguity_status for $id',
      );
      final requiresManualVerification =
          ambiguity['requires_manual_verification'] == true;

      if (!_verifiedStatuses.contains(status)) {
        exclusions.add(
          BuiltInFolderExclusion(
            entryId: id,
            reason: 'Source verification status is "$status".',
          ),
        );
      } else if (completeness != 'complete_for_represented_entry') {
        exclusions.add(
          BuiltInFolderExclusion(
            entryId: id,
            reason: 'Entry completeness is "$completeness".',
          ),
        );
      } else if (requiresManualVerification) {
        exclusions.add(
          BuiltInFolderExclusion(
            entryId: id,
            reason: 'The manifest requires manual verification.',
          ),
        );
      } else {
        eligible[id] = entry;
      }
    }

    bool hasConfirmedAncestors(
      Map<String, dynamic> entry,
      Set<String> visited,
    ) {
      final id = _requiredString(entry, 'id');
      if (!visited.add(id)) {
        throw FormatException('Cycle in taxonomy parent links at $id.');
      }
      final parentId = entry['parent_id'];
      if (parentId == null) return true;
      if (parentId is! String) {
        throw FormatException('Invalid parent ID for taxonomy entry $id.');
      }

      final parent = entryById[parentId];
      if (parent == null) {
        throw FormatException(
          'Missing parent $parentId for taxonomy entry $id.',
        );
      }
      if (parent['entry_type'] != 'structural_heading' ||
          !eligible.containsKey(parentId)) {
        return false;
      }
      if (entry['parent_label_as_printed'] != parent['exact_source_name']) {
        return false;
      }
      return hasConfirmedAncestors(parent, visited);
    }

    final folders = <BuiltInFolderDefinition>[];
    for (final entry in entries) {
      if (entry['entry_type'] != 'structural_heading') continue;
      final id = _requiredString(entry, 'id');
      if (!eligible.containsKey(id)) continue;
      if (!hasConfirmedAncestors(entry, <String>{})) {
        exclusions.add(
          BuiltInFolderExclusion(
            entryId: id,
            reason:
                'Its parent is not a confirmed structural heading or its '
                'parent label does not match the manifest relationship.',
          ),
        );
        continue;
      }

      final name = _requiredString(entry, 'exact_source_name');
      final parentId = entry['parent_id'] as String?;
      folders.add(
        BuiltInFolderDefinition(
          id: '$_idPrefix$id',
          sourceEntryId: id,
          name: name,
          parentEntryId: parentId,
        ),
      );
    }

    if (folders.length != _sourceOrder.length ||
        folders.indexed.any(
          (entry) => entry.$2.sourceEntryId != _sourceOrder[entry.$1],
        )) {
      throw const FormatException(
        'Verified folder eligibility or source order changed; update the '
        'stable built-in folder ordering before installation.',
      );
    }

    return BuiltInFolderCatalogue._(
      folders: List.unmodifiable(folders),
      exclusions: List.unmodifiable(exclusions),
    );
  }

  Future<void> install(AppDatabase database) async {
    await database.transaction(() async {
      final persistedIds = <String, String>{};
      for (final definition in folders) {
        final parentId = definition.parentEntryId == null
            ? null
            : persistedIds[definition.parentEntryId];
        if (definition.parentEntryId != null && parentId == null) {
          throw StateError(
            'Cannot install ${definition.sourceEntryId}: its verified parent '
            'was not installed.',
          );
        }

        final existingById =
            await (database.select(database.folders)
                  ..where((folder) => folder.id.equals(definition.id)))
                .getSingleOrNull();
        if (existingById != null) {
          if (!existingById.isBuiltIn ||
              existingById.sourceName != definition.name) {
            throw StateError(
              'Stable built-in folder ID ${definition.id} is already used by '
              'a different folder.',
            );
          }
          persistedIds[definition.sourceEntryId] = existingById.id;
          continue;
        }

        final existingBySource =
            await (database.select(database.folders)..where(
                  (folder) =>
                      folder.isBuiltIn.equals(true) &
                      folder.sourceName.equals(definition.name) &
                      folder.parentId.equalsNullable(parentId),
                ))
                .getSingleOrNull();
        if (existingBySource != null) {
          persistedIds[definition.sourceEntryId] = existingBySource.id;
          continue;
        }

        await database
            .into(database.folders)
            .insert(
              FoldersCompanion.insert(
                id: definition.id,
                displayName: definition.name,
                sourceName: Value(definition.name),
                isBuiltIn: const Value(true),
                parentId: Value(parentId),
                createdAt: DateTime.now().toUtc(),
                updatedAt: DateTime.now().toUtc(),
              ),
              mode: InsertMode.insertOrIgnore,
            );
        final inserted =
            await (database.select(database.folders)
                  ..where((folder) => folder.id.equals(definition.id)))
                .getSingleOrNull();
        if (inserted == null) {
          throw StateError(
            'Built-in folder ${definition.sourceEntryId} was not inserted.',
          );
        }
        persistedIds[definition.sourceEntryId] = inserted.id;
      }
    });
  }

  static int compare(Folder first, Folder second) {
    if (first.isBuiltIn != second.isBuiltIn) {
      return first.isBuiltIn ? -1 : 1;
    }
    if (first.isBuiltIn && second.isBuiltIn) {
      final firstOrder = _orderByFolderId[first.id];
      final secondOrder = _orderByFolderId[second.id];
      if (firstOrder != null && secondOrder != null) {
        return firstOrder.compareTo(secondOrder);
      }
    }
    return first.displayName.toLowerCase().compareTo(
      second.displayName.toLowerCase(),
    );
  }

  static Map<String, dynamic> _asMap(Object? value, String label) {
    if (value is Map<String, dynamic>) return value;
    throw FormatException('Expected $label to be a JSON object.');
  }

  static String _requiredString(Map<String, dynamic> entry, String key) {
    final value = entry[key];
    if (value is String && value.isNotEmpty) return value;
    throw FormatException('Taxonomy entry is missing a valid "$key".');
  }
}
