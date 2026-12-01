import { Eye, EyeOff } from "lucide-react";

import { formatCurrency } from "@/lib/utils";

type SummaryCardProps = {
  totalAssets: number;
  hidden: boolean;
  onToggle: () => void;
};

export function SummaryCard({ totalAssets, hidden, onToggle }: SummaryCardProps) {
  return (
    <div
      className="profile-total"
      aria-label={hidden ? "总资产已隐藏" : `总资产${formatCurrency(totalAssets)}`}
    >
      <div className="profile-total-heading">
        <span>总资产</span>
        <button
          type="button"
          aria-label={hidden ? "显示总资产" : "隐藏总资产"}
          aria-pressed={hidden}
          onClick={onToggle}
        >
          {hidden ? <EyeOff /> : <Eye />}
        </button>
      </div>
      <strong>{hidden ? "¥••••••" : formatCurrency(totalAssets)}</strong>
      <small>全部账户已按当前汇率折算为人民币</small>
    </div>
  );
}
