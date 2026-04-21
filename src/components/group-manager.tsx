'use client';

import { useState } from 'react';
import { X, Plus, FolderOpen } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useAppStore } from '@/lib/store';

interface GroupManagerProps {
  trigger: React.ReactElement;
}

export function GroupManager({ trigger }: GroupManagerProps) {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');

  const shelfGroups = useAppStore((state) => state.shelfGroups);
  const createGroup = useAppStore((state) => state.createGroup);
  const deleteGroup = useAppStore((state) => state.deleteGroup);
  const shelf = useAppStore((state) => state.shelf);

  const handleCreate = () => {
    const name = newName.trim();
    if (!name) return;
    if (shelfGroups.includes(name)) {
      setNewName('');
      return;
    }
    createGroup(name);
    setNewName('');
  };

  const getGroupCount = (group: string) => {
    return shelf.filter((s) => s.group === group).length;
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={trigger} />
      <DialogContent className="sm:max-w-sm bg-popover border-border">
        <DialogHeader>
          <DialogTitle className="text-sm font-medium flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-muted-foreground" />
            分组管理
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 pt-2">
          {/* Existing groups */}
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {shelfGroups.map((group) => {
              const count = getGroupCount(group);
              const isDefault = group === '默认';
              return (
                <div
                  key={group}
                  className="flex items-center justify-between px-2 py-1.5 rounded-md bg-muted/50"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm text-foreground truncate">
                      {group}
                    </span>
                    <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded-full shrink-0">
                      {count} 本
                    </span>
                  </div>
                  {!isDefault && (
                    <button
                      onClick={() => deleteGroup(group)}
                      className="p-1 rounded-md hover:bg-destructive/10 hover:text-destructive text-muted-foreground transition-colors shrink-0"
                      aria-label={`删除分组 ${group}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add new group */}
          <div className="flex items-center gap-2 pt-2 border-t border-border/40">
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
              }}
              placeholder="输入新分组名称"
              className="h-8 text-sm bg-background border-border/60"
            />
            <button
              onClick={handleCreate}
              disabled={!newName.trim()}
              className="p-2 rounded-md bg-primary text-primary-foreground disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 transition-opacity shrink-0"
              aria-label="添加分组"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
