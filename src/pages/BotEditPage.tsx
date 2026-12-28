import React from 'react';
import { useParams } from 'react-router-dom';

import { Loader2 } from 'lucide-react';

import { useBot } from '@/hooks/queries/useBots';

import BotEditForm from '@/components/bots/BotEditForm';

const BotEditPage: React.FC = () => {
  const { botGroupId, botId } = useParams<{ botGroupId: string; botId?: string }>();

  const isEdit = !!botId && botId !== 'new';
  const numericBotGroupId = parseInt(botGroupId || '0', 10);
  const numericBotId = isEdit ? parseInt(botId, 10) : 0;

  const {
    data: bot,
    isFetching,
    isFetchedAfterMount,
  } = useBot(numericBotGroupId, numericBotId, isEdit);

  // The form reads the bot once, so it waits for the latest copy, not a cached one.
  if (isFetching && !isFetchedAfterMount) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="text-primary h-8 w-8 animate-spin" />
          <p className="text-muted-foreground">Loading bot...</p>
        </div>
      </div>
    );
  }

  if (isEdit && !bot) {
    return (
      <p className="text-destructive py-8 text-center">
        This bot could not be loaded. Please refresh the page.
      </p>
    );
  }

  return <BotEditForm key={numericBotId} botGroupId={numericBotGroupId} bot={bot} />;
};

export default BotEditPage;
