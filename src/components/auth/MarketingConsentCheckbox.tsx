import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { MARKETING_CONSENT_WORDING } from "@/lib/marketingConsent";

interface MarketingConsentCheckboxProps {
  id?: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
}

const MarketingConsentCheckbox = ({
  id = "marketing-emails",
  checked,
  onCheckedChange,
  disabled = false,
}: MarketingConsentCheckboxProps) => {
  return (
    <div className="flex items-start gap-3 rounded-md border border-border p-3">
      <Checkbox
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(value) => onCheckedChange(value === true)}
        className="mt-0.5"
      />
      <div className="space-y-1">
        <Label htmlFor={id} className="text-sm font-normal leading-snug cursor-pointer break-words">
          {MARKETING_CONSENT_WORDING}
        </Label>
        <p className="text-xs text-muted-foreground break-words">
          Optional. Leave this unticked if you do not want marketing emails from Finatix.
        </p>
      </div>
    </div>
  );
};

export default MarketingConsentCheckbox;
