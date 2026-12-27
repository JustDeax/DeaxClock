import { err, ok, type Result } from '../../domain';
import type { ClientIoError, FileTransferPort } from '../../application';

export class BrowserFileTransferAdapter implements FileTransferPort {
  public downloadJsonFile(
    fileName: string,
    jsonContent: string,
  ): Result<void, ClientIoError> {
    if (typeof document === 'undefined' || typeof URL === 'undefined') {
      return err({
        code: 'FILE_DOWNLOAD_FAILED',
        message: 'Browser file download is unavailable in this environment.',
      });
    }

    let objectUrl: string | null = null;
    try {
      const blob = new Blob([jsonContent], {
        type: 'application/json;charset=utf-8',
      });
      objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = fileName;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(objectUrl);
      return ok(undefined);
    } catch (error: unknown) {
      if (objectUrl !== null) {
        URL.revokeObjectURL(objectUrl);
      }
      return err({
        code: 'FILE_DOWNLOAD_FAILED',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to trigger JSON file download.',
      });
    }
  }

  public async readTextFile(file: Blob): Promise<Result<string, ClientIoError>> {
    try {
      const text = await file.text();
      return ok(text);
    } catch (error: unknown) {
      return err({
        code: 'FILE_READ_FAILED',
        message:
          error instanceof Error
            ? error.message
            : 'Failed to read uploaded file contents.',
      });
    }
  }
}
