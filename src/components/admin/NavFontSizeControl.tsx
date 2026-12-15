import { useEffect, useState } from "react";
import { Minus, Plus, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useSectionContent } from "@/hooks/useSectionContent";
import { NAV_FONT_MAX, NAV_FONT_MIN, NAV_FONT_SIZE_KEY, navFontSize } from "@/lib/navTypography";

export default function NavFontSizeControl() {
  const { get, update, loading } = useSectionContent();
  const saved = navFontSize(get(NAV_FONT_SIZE_KEY));
  const [size, setSize] = useState(saved);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setSize(saved); }, [saved]);

  async function save() {
    setSaving(true);
    try {
      await update(NAV_FONT_SIZE_KEY, String(size));
      toast.success("Button font size saved");
    } catch { toast.error("Could not save button font size"); }
    finally { setSaving(false); }
  }

  return <div className="mb-5 flex flex-wrap items-center gap-3">
    <label htmlFor="nav-font-size" className="text-xs text-muted-foreground">Font size</label>
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" aria-label="Decrease button font size" disabled={loading || saving || size <= NAV_FONT_MIN} onClick={() => setSize(value => navFontSize(value - 1))}><Minus /></Button>
      <input id="nav-font-size" aria-label="Button font size" type="number" min={NAV_FONT_MIN} max={NAV_FONT_MAX} value={size} disabled={loading || saving} onChange={event => setSize(navFontSize(event.target.value))} className="h-10 w-16 border border-border bg-background text-center text-sm text-foreground" />
      <Button variant="outline" size="icon" aria-label="Increase button font size" disabled={loading || saving || size >= NAV_FONT_MAX} onClick={() => setSize(value => navFontSize(value + 1))}><Plus /></Button>
    </div>
    <span className="text-xs text-muted-foreground">px</span>
    <Button variant="outline" size="icon" aria-label="Save button font size" title="Save font size" disabled={loading || saving || size === saved} onClick={save}><Save /></Button>
  </div>;
}