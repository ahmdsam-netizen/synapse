import React, { useState, useEffect, useRef } from 'react';
import { ChatBubbleLeftRightIcon, CheckIcon } from '@heroicons/react/24/outline';
import { Modal } from '../shared/Modal';

interface NameSparkRoomModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (roomName: string) => void;
  isSubmitting?: boolean;
  actorName?: string;
  dropContent?: string;
}

export function NameSparkRoomModal({
  open,
  onClose,
  onConfirm,
  isSubmitting = false,
  actorName,
  dropContent,
}: NameSparkRoomModalProps) {
  const [roomName, setRoomName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      if (dropContent) {
        const trimmedSnippet = dropContent.slice(0, 28).trim();
        const defaultName = `Spark: ${trimmedSnippet}${dropContent.length > 28 ? '...' : ''}`;
        setRoomName(defaultName);
      } else {
        setRoomName('Spark: Collaboration');
      }

      // Auto-focus and select text for fast editing
      const timer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          inputRef.current.select();
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [open, dropContent]);

  const trimmed = roomName.trim();
  const isTooShort = trimmed.length > 0 && trimmed.length < 2;
  const isTooLong = trimmed.length > 100;
  const isValid = trimmed.length >= 2 && trimmed.length <= 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid || isSubmitting) return;
    onConfirm(trimmed);
  };

  return (
    <Modal open={open} onClose={onClose} size="md">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 border border-primary-200 text-primary-800">
            <ChatBubbleLeftRightIcon className="h-5 w-5 text-primary-700" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-semibold text-gray-900">Name Your SparkRoom</h3>
            <p className="mt-0.5 text-xs text-gray-500">
              A dedicated project workspace will be created to collaborate with{' '}
              <span className="font-semibold text-gray-700">{actorName || 'peer'}</span>.
            </p>
          </div>
        </div>

        {/* Drop Snippet Context */}
        {dropContent && (
          <div className="rounded-lg border border-gray-200 bg-gray-50/80 p-3">
            <span className="block text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Referenced Drop
            </span>
            <p className="text-xs text-gray-700 italic line-clamp-2">
              &quot;{dropContent}&quot;
            </p>
          </div>
        )}

        {/* Name Form */}
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          <div>
            <label htmlFor="sparkroom-name" className="block text-xs font-semibold text-gray-900 mb-1.5">
              SparkRoom Name <span className="text-red-500">*</span>
            </label>
            <input
              ref={inputRef}
              id="sparkroom-name"
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              maxLength={100}
              placeholder="e.g., Autonomous Drone Team"
              disabled={isSubmitting}
              className="block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-primary-600 focus:outline-none focus:ring-1 focus:ring-primary-600 disabled:opacity-50"
            />
            <div className="mt-1.5 flex items-center justify-between text-[11px]">
              {isTooShort ? (
                <span className="text-red-600">Name must be at least 2 characters.</span>
              ) : isTooLong ? (
                <span className="text-red-600">Name cannot exceed 100 characters.</span>
              ) : (
                <span className="text-gray-400">Keep it clear and recognizable for your team.</span>
              )}
              <span className="text-gray-400 font-mono">{trimmed.length}/100</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-gray-300 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValid || isSubmitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-primary-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <CheckIcon className="h-4 w-4" />
              <span>{isSubmitting ? 'Creating SparkRoom...' : 'Create SparkRoom & Chat'}</span>
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
