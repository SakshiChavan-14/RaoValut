import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import '../../core/constants/app_constants.dart';
import '../../providers/theme_mode_provider.dart';

class AppShell extends ConsumerWidget {
  const AppShell({required this.location, required this.child, super.key});

  final String location;
  final Widget child;

  static const _destinations = <_Destination>[
    _Destination('Home', '/', LucideIcons.notebookPen),
    _Destination('Folders', '/folders', LucideIcons.folder),
    _Destination('Categories', '/categories', LucideIcons.tags),
    _Destination('Search', '/search', LucideIcons.search),
    _Destination('Favourites', '/favourites', LucideIcons.heart),
    _Destination('Archive', '/archive', LucideIcons.archive),
    _Destination('Trash', '/trash', LucideIcons.trash2),
  ];

  static const _mobileDestinations = <_Destination>[
    _Destination('Home', '/', LucideIcons.notebookPen),
    _Destination('Search', '/search', LucideIcons.search),
    _Destination('Favourites', '/favourites', LucideIcons.heart),
  ];

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final isWide =
        Theme.of(context).platform == TargetPlatform.windows ||
        MediaQuery.sizeOf(context).width >= 840;
    final brightness = Theme.of(context).brightness;
    final selectedIndex = _indexFor(location, _destinations);
    final mobileIndex = _indexFor(location, _mobileDestinations);

    return Scaffold(
      appBar: AppBar(
        title: const Text(AppConstants.appName),
        actions: [
          IconButton(
            tooltip: brightness == Brightness.dark
                ? 'Switch to light theme'
                : 'Switch to dark theme',
            onPressed: () =>
                ref.read(themeModeProvider.notifier).toggle(brightness),
            icon: Icon(
              brightness == Brightness.dark
                  ? LucideIcons.sun
                  : LucideIcons.moon,
            ),
          ),
          const SizedBox(width: 8),
        ],
      ),
      drawer: isWide
          ? null
          : Drawer(
              child: SafeArea(
                child: NavigationDrawer(
                  selectedIndex: selectedIndex,
                  onDestinationSelected: (index) {
                    Navigator.of(context).pop();
                    context.go(_destinations[index].location);
                  },
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(28, 20, 16, 12),
                      child: Text(
                        'Navigate',
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                    ),
                    for (final destination in _destinations)
                      NavigationDrawerDestination(
                        icon: Icon(destination.icon),
                        label: Text(destination.label),
                      ),
                  ],
                ),
              ),
            ),
      body: Row(
        children: [
          if (isWide) ...[
            NavigationRail(
              extended: true,
              selectedIndex: selectedIndex,
              onDestinationSelected: (index) {
                context.go(_destinations[index].location);
              },
              destinations: [
                for (final destination in _destinations)
                  NavigationRailDestination(
                    icon: Icon(destination.icon),
                    label: Text(destination.label),
                  ),
              ],
            ),
            const VerticalDivider(width: 1),
          ],
          Expanded(child: child),
        ],
      ),
      bottomNavigationBar: isWide
          ? null
          : NavigationBar(
              selectedIndex: mobileIndex,
              onDestinationSelected: (index) {
                context.go(_mobileDestinations[index].location);
              },
              destinations: [
                for (final destination in _mobileDestinations)
                  NavigationDestination(
                    icon: Icon(destination.icon),
                    label: destination.label,
                  ),
              ],
            ),
    );
  }

  static int _indexFor(String location, List<_Destination> destinations) {
    final normalizedLocation = location.startsWith('/records') ? '/' : location;
    final index = destinations.indexWhere((destination) {
      return destination.location == normalizedLocation ||
          (destination.location != '/' &&
              normalizedLocation.startsWith('${destination.location}/'));
    });
    return index < 0 ? 0 : index;
  }
}

class _Destination {
  const _Destination(this.label, this.location, this.icon);

  final String label;
  final String location;
  final IconData icon;
}
