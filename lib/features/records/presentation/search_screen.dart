import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../../core/database/app_database.dart';
import 'record_list_tile.dart';
import 'search_providers.dart';

class SearchScreen extends ConsumerStatefulWidget {
  const SearchScreen({super.key});

  @override
  ConsumerState<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends ConsumerState<SearchScreen> {
  final _controller = TextEditingController();
  Timer? _debounce;
  String _query = '';
  int _offset = 0;
  List<Record> _loadedRecords = const [];

  @override
  void dispose() {
    _debounce?.cancel();
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final request = (query: _query, offset: _offset);
    final results = ref.watch(searchResultsProvider(request));
    return Center(
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 960),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(24, 24, 24, 40),
          children: [
            Text('Search', style: Theme.of(context).textTheme.headlineMedium),
            const SizedBox(height: 20),
            TextField(
              key: const Key('record-search-field'),
              controller: _controller,
              autofocus: true,
              textInputAction: TextInputAction.search,
              decoration: InputDecoration(
                labelText: 'Search records',
                hintText: 'Search titles and content',
                prefixIcon: const Icon(LucideIcons.search),
                suffixIcon: _query.isEmpty
                    ? null
                    : IconButton(
                        key: const Key('clear-record-search-button'),
                        tooltip: 'Clear search',
                        onPressed: () {
                          _debounce?.cancel();
                          _controller.clear();
                          _setQuery('');
                        },
                        icon: const Icon(LucideIcons.x),
                      ),
                border: const OutlineInputBorder(),
              ),
              onChanged: (value) {
                _debounce?.cancel();
                _debounce = Timer(const Duration(milliseconds: 250), () {
                  if (mounted) _setQuery(value.trim());
                });
              },
              onSubmitted: (value) {
                _debounce?.cancel();
                _setQuery(value.trim());
              },
            ),
            const SizedBox(height: 20),
            if (_query.isEmpty)
              const _SearchMessage(
                icon: LucideIcons.search,
                title: 'Search your records',
                message: 'Enter a title or a word from the record content.',
              )
            else
              results.when(
                loading: () => const Center(
                  child: CircularProgressIndicator(
                    semanticsLabel: 'Searching records',
                  ),
                ),
                error: (error, stackTrace) => _SearchMessage(
                  icon: LucideIcons.triangleAlert,
                  title: 'Search failed',
                  message: error.toString(),
                  action: TextButton(
                    onPressed: () =>
                        ref.invalidate(searchResultsProvider(request)),
                    child: const Text('Try again'),
                  ),
                ),
                data: (page) => _buildResults(context, ref, page, request),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildResults(
    BuildContext context,
    WidgetRef ref,
    List<Record> page,
    SearchRequest request,
  ) {
    final items = request.offset == 0 ? page : [..._loadedRecords, ...page];
    if (items.isEmpty) {
      return const _SearchMessage(
        icon: LucideIcons.fileSearch,
        title: 'No results',
        message: 'No records matched your search.',
      );
    }

    return Column(
      children: [
        for (final record in items)
          RecordListTile(
            record: record,
            statusLabel: record.archivedAt == null ? null : 'Archived',
            onTap: () async {
              await context.push<void>('/records/${record.id}');
              if (context.mounted) {
                ref.invalidate(searchResultsProvider(request));
              }
            },
          ),
        if (page.length == searchPageSize)
          TextButton.icon(
            key: const Key('load-more-search-results-button'),
            onPressed: () {
              setState(() {
                _loadedRecords = items;
                _offset += searchPageSize;
              });
            },
            icon: const Icon(LucideIcons.chevronsDown),
            label: const Text('Load more results'),
          ),
      ],
    );
  }

  void _setQuery(String query) {
    setState(() {
      _query = query;
      _offset = 0;
      _loadedRecords = const [];
    });
  }
}

class _SearchMessage extends StatelessWidget {
  const _SearchMessage({
    required this.icon,
    required this.title,
    required this.message,
    this.action,
  });

  final IconData icon;
  final String title;
  final String message;
  final Widget? action;

  @override
  Widget build(BuildContext context) => Card(
    child: Padding(
      padding: const EdgeInsets.all(28),
      child: Column(
        children: [
          Icon(icon, size: 32, color: Theme.of(context).colorScheme.primary),
          const SizedBox(height: 12),
          Text(title, style: Theme.of(context).textTheme.titleLarge),
          const SizedBox(height: 8),
          Text(message, textAlign: TextAlign.center),
          if (action != null) ...[const SizedBox(height: 12), action!],
        ],
      ),
    ),
  );
}
