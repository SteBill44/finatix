import { Fragment } from "react";
import { cn } from "@/lib/utils";

const BRAND_NAME = "Finatix";

interface BrandNameProps {
  className?: string;
  /** Used by the logo's light variant; ordinary text follows the foreground token. */
  finClassName?: string;
}

/** The Finatix wordmark colours, without changing the surrounding type style. */
export function BrandName({ className, finClassName }: BrandNameProps) {
  return (
    <span className={className}>
      <span className={cn("text-foreground", finClassName)}>Fin</span>
      <span className="text-primary">atix</span>
    </span>
  );
}

/** Render plain copy while giving every Finatix mention the wordmark colours. */
export function BrandText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(Finatix)/g).map((part, index) =>
        part === BRAND_NAME ? (
          <BrandName key={index} />
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}
