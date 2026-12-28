import React from 'react';
import { useParams } from 'react-router-dom';

import { Loader2 } from 'lucide-react';

import { useBotToEdit } from '@/hooks/queries/useBots';

import BotEditForm from '@/components/bots/BotEditForm';
import { Button } from '@/components/ui/button';

const BotEditPage: React.FC = () => {
  const { botGroupId, botId } = useParams<{ botGroupId: string; botId?: string }>();

  const isEdit = !!botId && botId !== 'new';
  const numericBotGroupId = parseInt(botGroupId || '0', 10);
  const numericBotId = isEdit ? parseInt(botId, 10) : 0;

  const { data: bot, isError, refetch } = useBotToEdit(numericBotGroupId, numericBotId, isEdit);

  if (isEdit && !bot) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-4">
        {isError ? (
          <>
            <p className="text-destructive">This bot could not be loaded.</p>
            <Button type="button" variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </>
        ) : (
          <>
            <Loader2 className="text-primary h-8 w-8 animate-spin" />
            <p className="text-muted-foreground">Loading bot...</p>
          </>
        )}
      </div>
    );
  }

  return <BotEditForm key={numericBotId} botGroupId={numericBotGroupId} bot={bot} />;
};

export default BotEditPage;
