import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { FaceService } from './face.service';

@Module({
  imports: [HttpModule],
  providers: [FaceService],
  exports: [FaceService],
})
export class FaceModule {}
