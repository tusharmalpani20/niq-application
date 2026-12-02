import { useState } from "react";
import { X } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";

export function AssessmentTextList({ id, label, entries, onChange, readOnly, error }: {
  id: string; label: string; entries: string[]; onChange: (entries: string[] | null) => void; readOnly: boolean; error?: string;
}) {
  const [text, setText] = useState("");
  const item = text.trim();
  const canAdd = item.length > 0 && entries.length < 100 && !entries.some(value => value.trim().toLowerCase() === item.toLowerCase());
  function add() {
    if (!canAdd || readOnly) return;
    onChange([...entries, item]);
    setText("");
  }
  return <div className="min-w-0 space-y-2">
    <label htmlFor={id} className="block text-base font-medium">{label}</label>
    {entries.length > 0 && <ul className="flex flex-wrap gap-2" aria-label={label}>
      {entries.map((value, index) => <li key={index} className="flex max-w-full items-center gap-1 rounded-full border bg-primary/5 pl-3">
        <span className="break-words">{value}</span>
        {!readOnly && <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${value}`} onPress={() => {
          const remaining = entries.filter((_, position) => position !== index);
          onChange(remaining.length ? remaining : null);
        }}><X className="size-4" /></Button>}
      </li>)}
    </ul>}
    {!readOnly && <><div className="flex items-center gap-2">
      <Input id={id} value={text} maxLength={100} placeholder="Enter one food at a time" aria-invalid={Boolean(error)} aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        onChange={event => setText(event.target.value)} onKeyDown={event => {
          if (event.key === "Enter" && !event.nativeEvent.isComposing) { event.preventDefault(); add(); }
        }} />
      <Button type="button" variant="outline" isDisabled={!canAdd} onPress={add}>Add</Button>
    </div><p id={`${id}-hint`} className="text-sm text-muted-foreground">Press Enter or choose Add after each food.</p></>}
    {error && <p id={`${id}-error`} className="text-sm text-destructive" role="alert">{error}</p>}
  </div>;
}
