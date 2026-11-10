"use client";

import { useId, useState } from "react";
import { TriangleAlertIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogMedia,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: React.ReactNode;
  confirmLabel: string;
  tone?: "default" | "destructive";
  /** When set, the user must type this text exactly before confirming (high-impact actions). */
  confirmText?: string;
  isPending?: boolean;
  /** Return a promise to keep the dialog open (with a spinner) until it settles. A rejection keeps it open. */
  onConfirm: () => unknown;
  children?: React.ReactNode;
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  // Remount the body on every open so the typed confirmation starts empty.
  return (
    <AlertDialog open={props.open} onOpenChange={(open) => !props.isPending && props.onOpenChange(open)}>
      {props.open && <ConfirmDialogBody {...props} />}
    </AlertDialog>
  );
}

function ConfirmDialogBody({
  onOpenChange,
  title,
  description,
  confirmLabel,
  tone = "default",
  confirmText,
  isPending,
  onConfirm,
  children,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState("");
  const inputId = useId();
  const destructive = tone === "destructive";
  const blocked = Boolean(confirmText) && typed.trim() !== confirmText;

  async function handleConfirm() {
    try {
      await onConfirm();
      onOpenChange(false);
    } catch {
      // The caller reports the error (toast); keep the dialog open so the user can retry.
    }
  }

  return (
    <AlertDialogContent>
      <AlertDialogHeader>
        {destructive && (
          <AlertDialogMedia className="bg-destructive/10 text-destructive">
            <TriangleAlertIcon />
          </AlertDialogMedia>
        )}
        <AlertDialogTitle>{title}</AlertDialogTitle>
        <AlertDialogDescription asChild>
          <div>{description}</div>
        </AlertDialogDescription>
      </AlertDialogHeader>

      {children}

      {confirmText && (
        <div className="grid gap-2">
          <Label htmlFor={inputId} className="text-muted-foreground">
            Type <span className="font-semibold text-foreground">{confirmText}</span> to confirm
          </Label>
          <Input
            id={inputId}
            autoComplete="off"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            disabled={isPending}
          />
        </div>
      )}

      <AlertDialogFooter>
        <AlertDialogCancel disabled={isPending}>Cancel</AlertDialogCancel>
        <Button
          variant={destructive ? "destructive" : "default"}
          className={cn(destructive && "bg-destructive text-white hover:bg-destructive/90 dark:bg-destructive/80")}
          disabled={blocked || isPending}
          onClick={handleConfirm}
        >
          {isPending && <Spinner data-icon="inline-start" />}
          {confirmLabel}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  );
}
