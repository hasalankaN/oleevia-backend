import { BadRequestException, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Storage } from '@google-cloud/storage';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { AllowedMime, detectMimeFromBuffer } from './file-validation.util';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

export interface UploadOptions {
  /** Sub-folder inside the bucket, e.g. `products`, `slips` */
  folder?: string;
  /** Allowed MIME types for this upload (validated against magic bytes) */
  allowed?: AllowedMime[];
}

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);
  private storage: Storage;
  private bucketName: string = '';
  private publicBaseUrl: string = '';

  constructor(private configService: ConfigService) {
    const credString = this.configService.get<string>('FILE_UPLOADER_SERVICE_ACCOUNT');
    this.bucketName = this.configService.get<string>('GCS_BUCKET') || '';
    // Optional: public bucket / CDN base URL, e.g. https://storage.googleapis.com/my-bucket
    this.publicBaseUrl = (this.configService.get<string>('GCS_PUBLIC_BASE_URL') || '').replace(/\/+$/, '');

    if (!credString) {
      this.logger.warn('FILE_UPLOADER_SERVICE_ACCOUNT not configured');
      return;
    }
    if (!this.bucketName) {
      this.logger.warn('GCS_BUCKET not configured');
    }

    try {
      const credentials = JSON.parse(credString);
      this.storage = new Storage({ credentials, projectId: credentials.project_id });
      this.logger.log('Google Cloud Storage client initialized');
    } catch (err) {
      this.logger.error('Failed to initialize GCS client', err as any);
      throw err;
    }
  }

  get isConfigured(): boolean {
    return !!this.storage && !!this.bucketName;
  }

  /**
   * Validate the file (size, declared MIME, magic bytes) and upload it to GCS.
   * Returns the object name and a URL that can be stored in the database.
   */
  async uploadFile(
    file: Express.Multer.File,
    options: UploadOptions = {},
  ): Promise<{ filename: string; url: string }> {
    if (file.size > MAX_UPLOAD_BYTES) {
      throw new BadRequestException('File exceeds the 5MB limit');
    }

    const allowed: AllowedMime[] = options.allowed ?? ['image/jpeg', 'image/png', 'image/webp'];
    const detected = detectMimeFromBuffer(file.buffer);
    if (!detected || !allowed.includes(detected)) {
      throw new BadRequestException(`Unsupported file type. Allowed: ${allowed.join(', ')}`);
    }
    if (file.mimetype !== detected && !(file.mimetype === 'image/jpg' && detected === 'image/jpeg')) {
      throw new BadRequestException('File content does not match its declared type');
    }

    if (!this.storage || !this.bucketName) {
      throw new ServiceUnavailableException('File storage is not configured');
    }

    const ext = detected === 'image/jpeg' ? '.jpg' : detected === 'image/png' ? '.png' : detected === 'image/webp' ? '.webp' : '.pdf';
    const prefix = options.folder ? `${options.folder.replace(/^\/+|\/+$/g, '')}/` : '';
    // Never trust the original name for the object path; keep it only as a suffix hint.
    const safeBase = (extname(file.originalname) ? file.originalname.slice(0, -extname(file.originalname).length) : file.originalname)
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 40);
    const filename = `${prefix}${Date.now()}_${randomUUID().slice(0, 8)}${safeBase ? '_' + safeBase : ''}${ext}`;

    const bucket = this.storage.bucket(this.bucketName);
    const fileRef = bucket.file(filename);

    await fileRef.save(file.buffer, {
      metadata: { contentType: detected },
      resumable: false,
    });

    // Public bucket / CDN: permanent URL. Otherwise a signed read URL (max 7 days).
    if (this.publicBaseUrl) {
      return { filename, url: `${this.publicBaseUrl}/${filename}` };
    }
    const { url } = await this.generateSignedUrl(filename, 7 * 24 * 60 * 60);
    return { filename, url };
  }

  async generateSignedUrl(filename: string, expiresInSeconds = 24 * 60 * 60): Promise<{ url: string }> {
    if (!this.storage) throw new Error('GCS client not configured');
    if (!this.bucketName) throw new Error('GCS_BUCKET not configured');

    const file = this.storage.bucket(this.bucketName).file(filename);
    const expiresAt = Date.now() + expiresInSeconds * 1000;
    const [url] = await file.getSignedUrl({ action: 'read', expires: expiresAt });
    return { url };
  }

  /** Extract the object name from a URL that points into our bucket (or null). */
  private objectNameFromUrl(url: string): string | null {
    try {
      const u = new URL(url);
      if (this.publicBaseUrl && url.startsWith(this.publicBaseUrl + '/')) {
        return decodeURIComponent(url.slice(this.publicBaseUrl.length + 1).split('?')[0]);
      }
      if (u.hostname === 'storage.googleapis.com') {
        const prefix = `/${this.bucketName}/`;
        if (u.pathname.startsWith(prefix)) return decodeURIComponent(u.pathname.slice(prefix.length));
      }
      if (u.hostname === `${this.bucketName}.storage.googleapis.com`) {
        return decodeURIComponent(u.pathname.slice(1));
      }
    } catch {
      /* not a URL */
    }
    return null;
  }

  /** True when the URL was produced by this service (prevents arbitrary external URLs in orders). */
  isOwnedUrl(url: string): boolean {
    if (!this.isConfigured) return true; // storage not configured (local dev): nothing to compare against
    return this.objectNameFromUrl(url) !== null;
  }

  /**
   * Signed URLs expire. For private objects (e.g. bank slips) return a freshly signed URL
   * so admins can always open them. Public/CDN URLs and foreign URLs are returned unchanged.
   */
  async refreshUrl(url: string | null | undefined): Promise<string | null> {
    if (!url) return null;
    if (!this.isConfigured || this.publicBaseUrl) return url;
    const name = this.objectNameFromUrl(url);
    if (!name) return url;
    try {
      const { url: fresh } = await this.generateSignedUrl(name, 60 * 60);
      return fresh;
    } catch (err) {
      this.logger.warn(`Could not refresh signed URL: ${(err as Error).message}`);
      return url;
    }
  }
}
