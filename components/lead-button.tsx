"use client";

import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { LeadDialog } from "@/components/lead-dialog";
import type { LeadContext } from "@/lib/lead-schema";

type LeadButtonProps = Pick<
  ButtonProps,
  "className" | "size" | "variant"
> & {
  label: string;
  showArrow?: boolean;
  context?: LeadContext;
};

export function LeadButton({
  className,
  context,
  label,
  showArrow = false,
  size,
  variant,
}: LeadButtonProps) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  return (
    <>
      <Button
        ref={buttonRef}
        type="button"
        className={className}
        size={size}
        variant={variant}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        {label}
        {showArrow ? (
          <ArrowRight data-icon="inline-end" aria-hidden="true" />
        ) : null}
      </Button>
      <LeadDialog
        open={open}
        onOpenChange={setOpen}
        context={context}
        returnFocusRef={buttonRef}
      />
    </>
  );
}
