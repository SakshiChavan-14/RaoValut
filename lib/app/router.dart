import 'package:go_router/go_router.dart';

import '../features/categories/presentation/categories_screen.dart';
import '../features/folders/presentation/folders_screen.dart';
import '../features/notes/presentation/notes_home_screen.dart';
import '../features/records/presentation/record_details_screen.dart';
import '../features/records/presentation/record_collections_screen.dart';
import '../features/records/presentation/record_form_screen.dart';
import '../features/records/presentation/search_screen.dart';
import '../shared/widgets/app_shell.dart';

final GoRouter appRouter = GoRouter(
  initialLocation: '/',
  routes: [
    ShellRoute(
      builder: (context, state, child) {
        return AppShell(location: state.uri.path, child: child);
      },
      routes: [
        GoRoute(
          path: '/',
          name: 'notes',
          builder: (context, state) => const NotesHomeScreen(),
        ),
        GoRoute(
          path: '/records/new',
          name: 'record-create',
          builder: (context, state) => const RecordFormScreen(),
        ),
        GoRoute(
          path: '/records/:id/edit',
          name: 'record-edit',
          builder: (context, state) =>
              RecordFormScreen(recordId: state.pathParameters['id']),
        ),
        GoRoute(
          path: '/records/:id',
          name: 'record-details',
          builder: (context, state) =>
              RecordDetailsScreen(recordId: state.pathParameters['id']!),
        ),
        GoRoute(
          path: '/search',
          name: 'search',
          builder: (context, state) => const SearchScreen(),
        ),
        GoRoute(
          path: '/folders',
          name: 'folders',
          builder: (context, state) => const FoldersScreen(),
        ),
        GoRoute(
          path: '/categories',
          name: 'categories',
          builder: (context, state) => const CategoriesScreen(),
        ),
        GoRoute(
          path: '/favourites',
          name: 'favourites',
          builder: (context, state) => const RecordCollectionsScreen(
            collection: RecordCollection.favourites,
          ),
        ),
        GoRoute(
          path: '/archive',
          name: 'archive',
          builder: (context, state) => const RecordCollectionsScreen(
            collection: RecordCollection.archive,
          ),
        ),
        GoRoute(
          path: '/trash',
          name: 'trash',
          builder: (context, state) =>
              const RecordCollectionsScreen(collection: RecordCollection.trash),
        ),
      ],
    ),
  ],
);
