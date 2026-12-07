import { useEffect, useRef, useState } from "react";
import { Calendar } from "lucide-react";
import { parseDate, shortDate } from "../lib/forms";

// The native date field follows the browser's language, so it cannot promise
// day/month/year. Values stay in ISO format outside this component.
export function DateInput({
  value,
  onChange,
  invalid,
  label,
}: {
  value: string;
  onChange: (iso: string) => void;
  invalid?: boolean;
  label?: string;
}) {
  const format = (iso: string) => (iso ? shortDate(iso) : "");
  const [text, setText] = useState(format(value));
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (parseDate(text) !== value) setText(format(value));
  }, [value]);
  const wrong = text.length >= 8 && !parseDate(text);
  return (
    <>
      <span className="date-input">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="dd/mm/aaaa"
          maxLength={10}
          aria-label={label}
          aria-invalid={invalid || wrong}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            onChange(parseDate(e.target.value));
          }}
          onBlur={() => parseDate(text) && setText(format(parseDate(text)))}
        />
        <button
          type="button"
          className="icon-button"
          aria-label="Abrir calendário"
          onClick={() => picker.current?.showPicker()}
        >
          <Calendar size={17} />
        </button>
        <input
          ref={picker}
          type="date"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
      {wrong && <small className="field-error">Data inválida.</small>}
    </>
  );
}
