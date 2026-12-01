import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type EditTitleDialogProps = {
  open: boolean;
  title: string;
  description: string;
  initialValue: string;
  onOpenChange: (open: boolean) => void;
  onSave: (value: string) => void;
};

export function EditTitleDialog({
  open,
  title,
  description,
  initialValue,
  onOpenChange,
  onSave,
}: EditTitleDialogProps) {
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    if (open) {
      setValue(initialValue);
    }
  }, [open, initialValue]);

  const trimmed = value.trim();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <div className="mt-6 space-y-4">
          <Input
            autoFocus
            value={value}
            onChange={(event) => setValue(event.target.value)}
            placeholder="输入新的标题名称"
            className="h-14 text-lg"
          />
          <div className="grid grid-cols-2 gap-3">
            <Button variant="outline" size="lg" onClick={() => onOpenChange(false)}>
              取消
            </Button>
            <Button
              size="lg"
              disabled={!trimmed}
              onClick={() => {
                if (!trimmed) {
                  return;
                }
                onSave(trimmed);
                onOpenChange(false);
              }}
            >
              保存
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
