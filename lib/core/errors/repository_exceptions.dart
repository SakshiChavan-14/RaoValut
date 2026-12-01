sealed class RepositoryException implements Exception {
  const RepositoryException(this.message);

  final String message;

  @override
  String toString() => '$runtimeType: $message';
}

final class EntityNotFoundException extends RepositoryException {
  const EntityNotFoundException(this.entity, this.id)
    : super('$entity with ID "$id" was not found.');

  final String entity;
  final String id;
}

final class InvalidOperationException extends RepositoryException {
  const InvalidOperationException(super.message);
}
