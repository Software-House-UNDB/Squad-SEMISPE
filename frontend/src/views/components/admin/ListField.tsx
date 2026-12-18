import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { normalizeLabel } from '../../../models/space.model';
import { fieldClass, secondaryButtonClass } from '../ui/formStyles';

/**
 * Lista de textos editável (fotos, equipamentos, comodidades).
 * Sugestões viram atalhos de marcar; os demais itens aparecem como etiquetas removíveis.
 */
export function ListField({
  id,
  label,
  values,
  onChange,
  placeholder,
  hint,
  error,
  suggestions = [],
  looseMatch = false,
  disabled = false,
}: {
  id: string;
  label: string;
  values: readonly string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  suggestions?: readonly string[];
  /** Compara sem acentos/maiúsculas (comodidades); senão, só sem espaços nas bordas */
  looseMatch?: boolean;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState('');
  const [duplicate, setDuplicate] = useState(false);
  const key = (item: string) => (looseMatch ? normalizeLabel(item) : item.trim());
  const has = (item: string) => values.some((value) => key(value) === key(item));
  const isSuggestion = (item: string) => suggestions.some((suggestion) => key(suggestion) === key(item));
  const add = () => {
    const item = draft.trim();
    if (!item) return;
    if (has(item)) {
      setDuplicate(true);
      return;
    }
    onChange([...values, item]);
    setDraft('');
  };
  const toggle = (suggestion: string) =>
    onChange(
      has(suggestion)
        ? values.filter((value) => key(value) !== key(suggestion))
        : [...values, suggestion]
    );
  const custom = values.filter((value) => !isSuggestion(value));
  const messageId = duplicate ? `${id}-duplicado` : error ? `${id}-erro` : hint ? `${id}-dica` : undefined;
  return (
    <fieldset className="min-w-0" disabled={disabled}>
      <legend className="mb-1.5 text-xs font-bold">{label}</legend>
      {suggestions.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <label
              key={suggestion}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-semispe-surface px-3 py-1.5 text-xs font-bold ring-1 ring-semispe-blue-dark/10 has-[:checked]:bg-semispe-yellow-soft has-[:checked]:ring-semispe-blue-dark/30"
            >
              <input
                type="checkbox"
                className="h-3.5 w-3.5 accent-semispe-blue-dark"
                checked={has(suggestion)}
                onChange={() => toggle(suggestion)}
              />
              {suggestion}
            </label>
          ))}
        </div>
      )}
      {custom.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2" aria-label={`Itens de ${label}`}>
          {custom.map((value) => (
            <li
              key={value}
              className="inline-flex max-w-full items-center gap-1 rounded-full bg-white py-1 pl-3 pr-1 text-xs font-bold ring-1 ring-semispe-blue-dark/15"
            >
              <span className="min-w-0 break-all">{value}</span>
              <button
                type="button"
                aria-label={`Remover ${value}`}
                onClick={() => onChange(values.filter((item) => item !== value))}
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-semispe-surface"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          id={id}
          aria-label={`Adicionar a ${label}`}
          aria-invalid={duplicate || error ? true : undefined}
          aria-describedby={messageId}
          className={fieldClass}
          value={draft}
          placeholder={placeholder}
          onChange={(event) => {
            setDraft(event.target.value);
            setDuplicate(false);
          }}
          // O texto digitado e não adicionado entra na lista ao sair do campo,
          // inclusive ao clicar em salvar, para não ser descartado sem aviso.
          onBlur={add}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            add();
          }}
        />
        <button type="button" className={`${secondaryButtonClass} shrink-0 bg-white`} onClick={add}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Adicionar
        </button>
      </div>
      {duplicate ? (
        <p id={messageId} role="alert" className="mt-1 text-[11px] text-red-800">
          Este item já está na lista.
        </p>
      ) : error ? (
        <p id={messageId} role="alert" className="mt-1 text-[11px] text-red-800">
          {error}
        </p>
      ) : (
        hint && (
          <p id={messageId} className="mt-1 text-[11px] text-semispe-blue-dark/60">
            {hint}
          </p>
        )
      )}
    </fieldset>
  );
}
