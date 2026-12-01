import 'package:drift/drift.dart';
import 'package:uuid/uuid.dart';

import '../app_database.dart';
import '../tables/record_attachments.dart';

part 'record_attachments_dao.g.dart';

@DriftAccessor(tables: [RecordAttachments])
class RecordAttachmentsDao extends DatabaseAccessor<AppDatabase>
    with _$RecordAttachmentsDaoMixin {
  RecordAttachmentsDao(super.db);

  Future<String> createAttachment({
    required String recordId,
    required String localPath,
    required String fileName,
    String? mimeType,
  }) async {
    if (localPath.trim().isEmpty) {
      throw ArgumentError.value(
        localPath,
        'localPath',
        'Attachment path cannot be empty.',
      );
    }
    if (fileName.trim().isEmpty) {
      throw ArgumentError.value(
        fileName,
        'fileName',
        'Attachment file name cannot be empty.',
      );
    }

    final id = const Uuid().v4();
    await into(recordAttachments).insert(
      RecordAttachmentsCompanion.insert(
        id: id,
        recordId: recordId,
        localPath: localPath,
        fileName: fileName,
        mimeType: Value(mimeType),
        createdAt: DateTime.now().toUtc(),
      ),
    );
    return id;
  }

  Future<List<RecordAttachment>> getAttachmentsForRecord(String recordId) {
    return (select(recordAttachments)
          ..where((attachment) => attachment.recordId.equals(recordId))
          ..orderBy([(attachment) => OrderingTerm.asc(attachment.createdAt)]))
        .get();
  }

  Future<int> deleteAttachment({
    required String attachmentId,
    required String recordId,
  }) {
    return (delete(recordAttachments)..where(
          (attachment) =>
              attachment.id.equals(attachmentId) &
              attachment.recordId.equals(recordId),
        ))
        .go();
  }
}
