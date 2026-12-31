import { METHOD } from '@/constants/requests';

import { baseRequest } from '@/utils/baseRequest';

export interface BotFile {
  id: number;
  user: number;
  name: string;
  file: string;
  fileType: string;
  size: number;
  tags: string[];
  jobId: string;
  status: number; // 0: processing, 1: processed, 2: failed (DARE values)
  vectorDbSource: number;
  errorMessage: string | null;
  wordCount?: number;
  uploadedAt: string;
}

export interface BotFileUploadRequest {
  file: File;
  chunkSize: number;
  overlapSize: number;
}

export interface BotFileListResponse {
  files: BotFile[];
  count: number;
}

class BotFileService {
  /**
   * Get all files associated with a bot
   */
  async getBotFiles(_botGroupId: number, botId: number): Promise<BotFileListResponse> {
    return baseRequest<BotFileListResponse>({
      url: `files/bots/${botId}/`,
      method: METHOD.GET,
    });
  }

  /**
   * Upload one file to a bot via DARE backend
   */
  async uploadBotFile(
    botId: number,
    { file, chunkSize, overlapSize }: BotFileUploadRequest
  ): Promise<BotFileListResponse> {
    const formData = new FormData();
    formData.append('files', file);
    formData.append('names', file.name);
    formData.append('chunk_size', String(chunkSize));
    formData.append('overlap_size', String(overlapSize));

    return baseRequest<BotFileListResponse>({
      url: `files/bots/${botId}/`,
      method: METHOD.POST,
      data: formData,
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
  }

  /**
   * Remove a file from a bot
   */
  async removeBotFile(
    _botGroupId: number,
    botId: number,
    fileId: number,
    deleteFromDare = false
  ): Promise<void> {
    const params = deleteFromDare ? '?delete_from_dare=true' : '';

    return baseRequest<void>({
      url: `files/bots/${botId}/${fileId}/${params}`,
      method: METHOD.DELETE,
    });
  }

  /**
   * Download the original file
   */
  async downloadBotFile(botId: number, fileId: number): Promise<Blob> {
    const { blob } = await baseRequest({
      url: `files/bots/${botId}/${fileId}/download/`,
      responseType: 'blob',
    });
    return blob;
  }
}

export const botFileService = new BotFileService();
