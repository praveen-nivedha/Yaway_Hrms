import {
  Injectable,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';

type FaceServiceErrorResponse = {
  detail?: string;
};

@Injectable()
export class FaceService {
  private readonly faceServiceUrl: string;

  constructor(
    private http: HttpService,
    private config: ConfigService,
  ) {
    this.faceServiceUrl = this.config.get<string>(
      'FACE_SERVICE_URL',
      'http://localhost:8000',
    );
  }

  async register(employeeId: string, imageBase64: string): Promise<string> {
    try {
      const res = await firstValueFrom(
        this.http.post<{ encoding: string }>(
          `${this.faceServiceUrl}/face/register`,
          {
            employeeId,
            imageBase64,
          },
        ),
      );
      return res.data.encoding;
    } catch (err: unknown) {
      const error = err as AxiosError<FaceServiceErrorResponse>;
      if (error.response?.status === 400 || error.response?.status === 422) {
        throw new BadRequestException(
          error.response.data?.detail ?? 'No face detected',
        );
      }
      throw new ServiceUnavailableException('Face service unavailable');
    }
  }

  async verify(
    imageBase64: string,
    storedEncoding: string,
  ): Promise<{ matched: boolean; confidence: number }> {
    try {
      const res = await firstValueFrom(
        this.http.post<{ matched: boolean; confidence: number }>(
          `${this.faceServiceUrl}/face/verify`,
          {
            imageBase64,
            storedEncoding,
          },
        ),
      );
      return res.data;
    } catch (err: unknown) {
      const error = err as AxiosError<FaceServiceErrorResponse>;
      if (error.response?.status === 400 || error.response?.status === 422) {
        throw new BadRequestException(
          error.response.data?.detail ?? 'No face detected in frame',
        );
      }
      throw new ServiceUnavailableException('Face service unavailable');
    }
  }
}
