import React from 'react';

import { AlertCircle } from 'lucide-react';

import { Button } from '@/components/ui/button';

interface BotUnavailableProps {
  title: string;
  reason: string;
  onRetry?: () => void;
}

const BotUnavailable: React.FC<BotUnavailableProps> = ({ title, reason, onRetry }) => (
  <div
    role="alert"
    className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center"
  >
    <AlertCircle className="text-muted-foreground h-12 w-12" />
    <h2 className="text-foreground text-xl font-semibold">{title}</h2>
    <p className="text-muted-foreground max-w-md">{reason}</p>
    {onRetry && (
      <Button type="button" variant="outline" onClick={onRetry}>
        Try again
      </Button>
    )}
  </div>
);

export default BotUnavailable;
