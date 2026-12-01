import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/database/app_database.dart';
import '../../../providers/repositories_provider.dart';

const searchPageSize = 50;

typedef SearchRequest = ({String query, int offset});

final searchResultsProvider =
    FutureProvider.family<List<Record>, SearchRequest>((ref, request) {
      if (request.query.trim().isEmpty) return Future.value(const []);
      return ref
          .watch(recordsRepositoryProvider)
          .searchRecords(
            request.query,
            limit: searchPageSize,
            offset: request.offset,
            includeArchived: true,
          );
    });
