import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import type { Currency } from "@/lib/storage";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const SYMBOLS: Record<Currency, string> = {
  CNY: "¥",
  USD: "$",
  HKD: "HK$",
};

export function formatPlainNumber(value: number) {
  return value.toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatCurrency(value: number, currency: Currency = "CNY") {
  return `${SYMBOLS[currency]}${formatPlainNumber(value)}`;
}

export function formatSignedCurrency(value: number, currency: Currency = "CNY") {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${SYMBOLS[currency]}${formatPlainNumber(Math.abs(value))}`;
}

export function formatPercent(value: number | null) {
  if (value === null || Number.isNaN(value)) return "未计算";
  return `${(value * 100).toFixed(1)}%`;
}

export function formatDate(value: string) {
  if (!value) return "未填写";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(`${value}T00:00:00`));
}

export function todayInputValue() {
  return new Date().toISOString().slice(0, 10);
}
