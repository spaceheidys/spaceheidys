import { useEffect, useState } from "react";
import { Minus, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSectionContent } from "@/hooks/useSectionContent";
import {
  NAV_FONT_MAX,
  NAV_FONT_MIN,
  NAV_FONT_SIZE_KEY,
  NAV_JP_FONT_SIZE_KEY,
  navFontSize,
  navJapaneseFontSize,
} from "@/lib/navTypography";

type StepperProps = {
  id: string;
  label: string;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
};

function Stepper({ id, label, value, disabled, onChange }: StepperProps) {
  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="w-40 text-xs text-muted-foreground">
        {label}
      </label>
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          aria-label={`Decrease ${label.toLowerCase()}`}
          disabled={disabled || value <= NAV_FONT_MIN}
          onClick={() => onChange(navFontSize(value - 1))}
        >
          <Minus />
        </Button>
        <input
          id={id}
          aria-label={label}
          type="number"
          min={NAV_FONT_MIN}
          max={NAV_FONT_MAX}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(navFontSize(event.target.value))}
          className="h-10 w-16 border border-border bg-background text-center text-sm text-foreground"
        />
        <Button
          variant="outline"
          size="icon"
          aria-label={`Increase ${label.toLowerCase()}`}
          disabled={disabled || value >= NAV_FONT_MAX}
          onClick={() => onChange(navFontSize(value + 1))}
        >
          <Plus />
        </Button>
      </div>
      <span className="text-xs text-muted-foreground">px</span>
    </div>
  );
}

export default function NavFontSizeControl() {
  const { get, update, loading } = useSectionContent();
  const savedName = navFontSize(get(NAV_FONT_SIZE_KEY));
  const savedJp = navJapaneseFontSize(get(NAV_JP_FONT_SIZE_KEY), savedName);

  const [name, setName] = useState(savedName);
  const [jp, setJp] = useState(savedJp);
  const [jpTouched, setJpTouched] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setName(savedName);
    setJp(savedJp);
    setJpTouched(false);
  }, [savedName, savedJp]);

  const dirty = name !== savedName || (jpTouched && jp !== savedJp);

  async function save() {
    setSaving(true);
    try {
      if (name !== savedName) await update(NAV_FONT_SIZE_KEY, String(name));
      if (jpTouched && jp !== savedJp) await update(NAV_JP_FONT_SIZE_KEY, String(jp));
      toast.success("Button font sizes saved");
    } catch {
      toast.error("Could not save button font sizes");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mb-5 flex flex-wrap items-center gap-x-6 gap-y-3">
      <Stepper
        id="nav-name-font-size"
        label="Name font size"
        value={name}
        disabled={loading || saving}
        onChange={setName}
      />
      <Stepper
        id="nav-jp-font-size"
        label="Japanese name font size"
        value={jp}
        disabled={loading || saving}
        onChange={(value) => {
          setJp(value);
          setJpTouched(true);
        }}
      />
      <Button
        variant="outline"
        size="icon"
        aria-label="Save button font sizes"
        title="Save font sizes"
        disabled={loading || saving || !dirty}
        onClick={save}
      >
        <Save />
      </Button>
    </div>
  );
}
