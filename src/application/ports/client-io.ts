import type { Result } from '../../domain';

export interface ClientIoError {
  readonly code:
    | 'IMAGE_DECODE_FAILED'
    | 'IMAGE_NO_VISIBLE_COLORS'
    | 'FILE_DOWNLOAD_FAILED'
    | 'FILE_READ_FAILED';
  readonly message: string;
}

export interface ImageColorExtractorPort {
  extractAccentHex(file: Blob): Promise<Result<string, ClientIoError>>;
}

export interface FileTransferPort {
  downloadJsonFile(
    fileName: string,
    jsonContent: string,
  ): Result<void, ClientIoError>;
  readTextFile(file: Blob): Promise<Result<string, ClientIoError>>;
}
