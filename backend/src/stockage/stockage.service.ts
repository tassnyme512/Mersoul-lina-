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

export interface FichierLu {
  flux: Readable;
  typeContenu: string;
  taille?: number;
}

/**
 * Stockage des fichiers (photos des envois, plus tard signatures) dans un stockage compatible S3 :
 * RustFS en développement (docker-compose), n'importe quel fournisseur S3 en production.
 * Les fichiers ne sont jamais publics : ils passent toujours par l'API, qui vérifie les droits.
 */
@Injectable()
export class StockageService implements OnModuleInit {
  private readonly logger = new Logger(StockageService.name);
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

  /** Au démarrage : crée le « bucket » (le dossier racine du stockage) s'il n'existe pas encore. */
  async onModuleInit() {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
    } catch {
      try {
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
        this.logger.log(`Bucket « ${this.bucket} » créé.`);
      } catch (erreur) {
        // Le serveur démarre quand même : seules les photos seront indisponibles.
        this.logger.warn(
          `Stockage S3 injoignable (${(erreur as Error).message}). Les photos ne pourront pas être enregistrées.`,
        );
      }
    }
  }

  async enregistrer(cle: string, contenu: Buffer, typeContenu: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: cle,
        Body: contenu,
        ContentType: typeContenu,
      }),
    );
  }

  async lire(cle: string): Promise<FichierLu> {
    try {
      const reponse = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: cle }),
      );
      return {
        flux: reponse.Body as Readable,
        typeContenu: reponse.ContentType ?? 'application/octet-stream',
        taille: reponse.ContentLength,
      };
    } catch {
      throw new NotFoundException('Fichier introuvable dans le stockage.');
    }
  }
}
