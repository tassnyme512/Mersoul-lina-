import { Readable } from 'node:stream';
import { Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CreateBucketCommand,
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';

export interface ReadFile {
  stream: Readable;
  contentType: string;
  size?: number;
}

/**
 * File storage (photos of the items, signatures) in S3-compatible storage:
 * RustFS in development (docker-compose), any S3 provider in production.
 * Files are never public: they always go through the API, which checks access rights.
 */
@Injectable()
export class StorageService implements OnModuleInit {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(config: ConfigService) {
    this.bucket = config.get<string>('S3_BUCKET', 'mersoullina');
    this.client = new S3Client({
      endpoint: config.get<string>('S3_ENDPOINT', 'http://localhost:9000'),
      region: 'us-east-1',
      forcePathStyle: true, // Obligatoire pour RustFS / MinIO : http://hote/bucket/cle
      credentials: {
        accessKeyId: config.get<string>('S3_ACCESS_KEY', ''),
        secretAccessKey: config.get<string>('S3_SECRET_KEY', ''),
      },
    });
  }

  /** At startup: creates the "bucket" (the storage root folder) if it does not exist yet. */
  async onModuleInit() {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Bucket "${this.bucket}" created.`);
      } catch (error) {
        // The server still starts: only the photos will be unavailable.
        this.logger.warn(
          `S3 storage unreachable (${(error as Error).message}). Photos cannot be saved.`,
        );
      }
    }
  }

  async save(key: string, content: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: content,
        ContentType: contentType,
      }),
    );
  }

  async read(key: string): Promise<ReadFile> {
    try {
      const response = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key }),
      );
      return {
        stream: response.Body as Readable,
        contentType: response.ContentType ?? 'application/octet-stream',
        size: response.ContentLength,
      };
    } catch {
      throw new NotFoundException('Fichier introuvable dans le stockage.');
    }
  }
}
