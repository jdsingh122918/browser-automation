'use client';

import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';

interface SessionDetailClientProps {
  sessionId: string;
  sessionName: string;
}

export function SessionDetailClient({ sessionId, sessionName }: SessionDetailClientProps) {
  const router = useRouter();

  const handleDelete = async () => {
    if (!confirm(`Are you sure you want to delete "${sessionName}"? This will also delete all associated scripts and executions.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/sessions/${sessionId}`, {
        method: 'DELETE',
      });

      if (response.ok) {
        router.push('/sessions');
      } else {
        alert('Failed to delete session');
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
      alert('Failed to delete session');
    }
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleDelete}
      className="text-red-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}
