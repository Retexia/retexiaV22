"use client";

import { Button, buttonClasses, Card, Input } from "@retexia/ui";
import { Copy, ExternalLink } from "lucide-react";
import { toast } from "sonner";

/** "Your shop page": the seller's business and products on one public page, to share with customers. */
export function ShopLink({ url }: { url: string }) {
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="type-h3 text-ink">Your shop page</h2>
        <p className="type-body text-ink-muted">Your business and products on one page. Share this link with your customers.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Input readOnly value={url} aria-label="Shop page link" className="w-full min-w-0 font-mono sm:w-auto sm:flex-1" onFocus={(e) => e.currentTarget.select()} />
        <Button
          type="button"
          variant="secondary"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              toast.success("Link copied");
            } catch {
              toast.error("Couldn't copy. Select the link and copy it.");
            }
          }}
        >
          <Copy aria-hidden size={16} strokeWidth={1.75} className="mr-1.5" />
          Copy
        </Button>
        <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "secondary" })}>
          <ExternalLink aria-hidden size={16} strokeWidth={1.75} className="mr-1.5" />
          Open
        </a>
      </div>
    </Card>
  );
}
