"use client";
import { useI18n } from "@/i18n/LocaleProvider";

import * as React from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { clsx } from "clsx";
import { X } from "lucide-react";
const button = cva("adm-button", {
  variants: {
    variant: {
      default: "",
      secondary: "adm-button-secondary",
      destructive: "adm-button-destructive",
      ghost: "adm-button-ghost",
    },
  },
  defaultVariants: { variant: "default" },
});
export function Button({
  className,
  variant,
  asChild,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "default" | "secondary" | "destructive" | "ghost";
  asChild?: boolean;
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={clsx(button({ variant }), className)} {...props} />;
}
export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={clsx("adm-input", props.className)} />;
}
export function Textarea(
  props: React.TextareaHTMLAttributes<HTMLTextAreaElement>,
) {
  return <textarea {...props} className={clsx("adm-input", props.className)} />;
}
export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={clsx("adm-input", props.className)} />;
}
export function Card({
  children,
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={clsx("adm-card", className)} {...props}>
      {children}
    </div>
  );
}
export function Badge({
  children,
  tone = "neutral",
}: {
  children: React.ReactNode;
  tone?: "neutral" | "green" | "red" | "amber";
}) {
  return <span className={`adm-badge adm-${tone}`}>{children}</span>;
}
export function Table({ children }: { children: React.ReactNode }) {
  return (
    <div className="adm-table-wrap">
      <table className="adm-table">{children}</table>
    </div>
  );
}
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const returnFocus = React.useRef<HTMLElement | null>(null);
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="adm-dialog-overlay" />
        <RadixDialog.Content
          className="adm-dialog"
          onOpenAutoFocus={() => {
            returnFocus.current = document.activeElement as HTMLElement;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            requestAnimationFrame(() => {
              if (returnFocus.current?.isConnected) returnFocus.current.focus();
            });
          }}
        >
          <div className="adm-dialog-heading">
            <div>
              <RadixDialog.Title>{t(title)}</RadixDialog.Title>
              <RadixDialog.Description>
                {t(description || "Review the details before saving.")}
              </RadixDialog.Description>
            </div>
            <RadixDialog.Close asChild>
              <Button variant="ghost" aria-label={t("Close dialog")}>
                <X size={18} />
              </Button>
            </RadixDialog.Close>
          </div>
          {children}
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}
