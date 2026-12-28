import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';

import { BotFile, BotFileUploadRequest, botFileService } from '@/services/botFiles.service';

import { FileStatus } from '@/utils/fileStatus';
import { saveBlob } from '@/utils/saveBlob';
import { toast } from '@/utils/toast';

export const useBotFiles = (
  botGroupId: number,
  botId: number,
  options?: { enablePolling?: boolean }
) => {
  const { enablePolling = false } = options || {};

  const query = useQuery({
    queryKey: ['bot-files', botGroupId, botId],
    queryFn: async () => {
      const result = await botFileService.getBotFiles(botGroupId, botId);
      return result;
    },
    refetchInterval: enablePolling
      ? query => {
          if (!query.state.data) {
            return 5000;
          }

          if (!query.state.data || !query.state.data.files) {
            return 5000;
          }

          const hasProcessingFiles = query.state.data.files.some(
            (file: BotFile) => file.status === FileStatus.PROCESSING
          );

          if (hasProcessingFiles) {
            return 5000; // Poll every 5 seconds when files are processing
          } else {
            return false; // Stop polling when no files are processing
          }
        }
      : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
    staleTime: enablePolling ? 0 : 30000, // No caching when polling
  });

  return {
    ...query,
    hasProcessingFiles:
      query.data?.files?.some((file: BotFile) => file.status === FileStatus.PROCESSING) || false,
  };
};

interface BotFileUpload extends BotFileUploadRequest {
  botGroupId: number;
  botId: number;
}

const uploadBotFileKey = ['upload-bot-file'];

// The backend rewrites the bot's file list on every upload, so uploads take turns. TanStack's
// mutation `scope` would do this too, but it stops while the browser tab is in the background.
let lastUpload: Promise<unknown> = Promise.resolve();

const uploadInTurn = ({ botId, ...uploadData }: BotFileUpload) => {
  const upload = lastUpload.then(() => botFileService.uploadBotFile(botId, uploadData));
  lastUpload = upload.catch(() => undefined);
  return upload;
};

export const useUploadBotFile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: uploadBotFileKey,
    mutationFn: uploadInTurn,
    onSuccess: (_, { botGroupId, botId }) => {
      queryClient.invalidateQueries({ queryKey: ['bot-files', botGroupId, botId] });
    },
    onError: (error, { file }) =>
      toast.error(`"${file.name}" could not be uploaded. ${error.message}`),
  });
};

/** The bot's files still uploading or waiting, also after leaving the page and returning. */
export const useUploadingBotFiles = (botId: number): File[] =>
  useMutationState({
    filters: {
      mutationKey: uploadBotFileKey,
      status: 'pending',
      predicate: ({ state }) => (state.variables as BotFileUpload).botId === botId,
    },
    select: ({ state }) => (state.variables as BotFileUpload).file,
  });

export const useRemoveBotFile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      botGroupId,
      botId,
      fileId,
      deleteFromDare = false,
    }: {
      botGroupId: number;
      botId: number;
      fileId: number;
      deleteFromDare?: boolean;
    }) => {
      return botFileService.removeBotFile(botGroupId, botId, fileId, deleteFromDare);
    },
    onSuccess: (_, variables) => {
      // Invalidate bot files query to refresh the list
      queryClient.invalidateQueries({
        queryKey: ['bot-files', variables.botGroupId, variables.botId],
      });
    },
  });
};

export const useDownloadBotFile = () =>
  useMutation({
    mutationFn: ({ botId, file }: { botId: number; file: BotFile }) =>
      botFileService.downloadBotFile(botId, file.id),
    onSuccess: (blob, { file }) => saveBlob(blob, file.name),
    onError: () => toast.error('The file could not be downloaded. Please try again.'),
  });
