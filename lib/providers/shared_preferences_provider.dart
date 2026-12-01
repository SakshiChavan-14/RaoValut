import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/services/shared_preferences_service.dart';

final sharedPreferencesServiceProvider = Provider<SharedPreferencesService>(
  (ref) => throw StateError(
    'SharedPreferencesService must be initialized in the application entry point.',
  ),
);
