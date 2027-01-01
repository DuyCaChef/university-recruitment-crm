import { Module } from '@nestjs/common';
import { ApplicationCvSnapshotService } from './services/application-cv-snapshot.service';

// Điều chỉnh đường dẫn import PrismaModule / StorageModule nếu project của bạn chưa gắn @Global()
@Module({
  providers: [ApplicationCvSnapshotService],
  exports: [ApplicationCvSnapshotService],
})
export class ApplicationModule {}
