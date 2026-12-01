import { Share2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type InstallAppDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function InstallAppDialog({
  open,
  onOpenChange,
}: InstallAppDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>添加到主屏幕</DialogTitle>
          <DialogDescription>
            iPhone 上请使用 Safari 的分享菜单手动安装。安装后会以全屏 App 形式打开。
          </DialogDescription>
        </DialogHeader>

        <div className="mt-6 space-y-4">
          <div className="rounded-[1.5rem] border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-white/6 p-2 text-white/75">
                <Share2 className="h-4 w-4" />
              </span>
              <p className="text-sm leading-6 text-white/85">
                点击 Safari 底部或顶部的分享按钮，然后选择“添加到主屏幕”。
              </p>
            </div>
          </div>

          <Button size="lg" onClick={() => onOpenChange(false)}>
            我知道了
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
