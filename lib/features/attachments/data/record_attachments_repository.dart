import '../../../core/database/app_database.dart';
import '../../../core/database/daos/record_attachments_dao.dart';
import '../../../core/database/daos/records_dao.dart';
import '../../../core/errors/repository_exceptions.dart';

class RecordAttachmentsRepository {
  RecordAttachmentsRepository(this._database)
    : _attachmentsDao = _database.recordAttachmentsDao,
      _recordsDao = _database.recordsDao;

  final AppDatabase _database;
  final RecordAttachmentsDao _attachmentsDao;
  final RecordsDao _recordsDao;

  Future<String> addAttachment({
    required String recordId,
    required String localPath,
    required String fileName,
    String? mimeType,
  }) async {
    return _database.transaction(() async {
      if (await _recordsDao.getRecordById(recordId) == null) {
        throw EntityNotFoundException('Record', recordId);
      }

      return _attachmentsDao.createAttachment(
        recordId: recordId,
        localPath: localPath,
        fileName: fileName,
        mimeType: mimeType,
      );
    });
  }

  Future<List<RecordAttachment>> listAttachments(String recordId) async {
    return _database.transaction(() async {
      if (await _recordsDao.getRecordById(recordId) == null) {
        throw EntityNotFoundException('Record', recordId);
      }
      return _attachmentsDao.getAttachmentsForRecord(recordId);
    });
  }

  Future<void> removeAttachment({
    required String recordId,
    required String attachmentId,
  }) async {
    final deleted = await _attachmentsDao.deleteAttachment(
      attachmentId: attachmentId,
      recordId: recordId,
    );
    if (deleted == 0) {
      throw EntityNotFoundException('Attachment', attachmentId);
    }
  }
}
