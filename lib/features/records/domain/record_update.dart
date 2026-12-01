import '../../../core/database/tables/records.dart';

class FieldPatch<T> {
  const FieldPatch.unchanged() : isSet = false, value = null;

  const FieldPatch.set(this.value) : isSet = true;

  const FieldPatch.clear() : isSet = true, value = null;

  final bool isSet;
  final T? value;
}

class RecordUpdate {
  const RecordUpdate({
    this.title,
    this.content,
    this.recordType,
    this.categoryId = const FieldPatch<String>.unchanged(),
    this.subcategoryId = const FieldPatch<String>.unchanged(),
    this.folderId = const FieldPatch<String>.unchanged(),
    this.incidentDateTime = const FieldPatch<DateTime>.unchanged(),
  });

  final String? title;
  final String? content;
  final RecordType? recordType;
  final FieldPatch<String> categoryId;
  final FieldPatch<String> subcategoryId;
  final FieldPatch<String> folderId;
  final FieldPatch<DateTime> incidentDateTime;

  bool get hasChanges =>
      title != null ||
      content != null ||
      recordType != null ||
      categoryId.isSet ||
      subcategoryId.isSet ||
      folderId.isSet ||
      incidentDateTime.isSet;
}
