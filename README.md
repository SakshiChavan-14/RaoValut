# Rao Valut

Rao Valut is a local-first personal notes application for Android and Windows.
Version `0.1.0` establishes the app shell and project structure; note creation
and persistence are not implemented yet.

## Development

Install the stable Flutter SDK, then run:

```sh
flutter pub get
dart format .
flutter analyze
flutter test
```

The Android project uses the application ID `com.raovault.rao_valut`. Build or
run it with an Android SDK and device/emulator configured. The Windows target
requires Windows and Visual Studio with the Desktop development with C++
workload.

## Architecture

- `lib/app/` contains the router and shared light/dark theme.
- `lib/core/` contains application constants and infrastructure services.
- `lib/features/` contains feature-first UI and future feature module boundaries.
- `lib/providers/` contains Riverpod providers and application state.
- `lib/shared/` contains reusable application widgets.

SharedPreferences is accessed through `SharedPreferencesService`, keeping
storage access out of UI widgets and allowing a future database-backed
implementation to replace it. The app uses no cloud backend or authentication.

## Built-in folders

On first launch, Rao Valut installs a curated catalogue of 22 verified
structural folder headings from the reviewed Standing Order 11 source. The
catalogue preserves the approved source names, hierarchy, and ordering; entries
that are incomplete, ambiguous, or require manual verification are excluded.
Only the selected structural headings are installed. The historical taxonomy
manifest and its other entries are not imported as operational data. Installing
the catalogue does not overwrite user folders, records, or record assignments.
