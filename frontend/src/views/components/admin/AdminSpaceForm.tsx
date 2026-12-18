import { Controller, useForm, type FieldError, type Merge } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from '../../../utils/cn';
import { DEFAULT_SPACE_AMENITIES } from '../../../models/space.model';
import {
  spaceFormSchema,
  toSpaceInput,
  type AdminSpace,
  type SpaceFormData,
  type SpaceInput,
} from '../../../models/admin-space.model';
import { fieldClass, primaryButtonClass, secondaryButtonClass } from '../ui/formStyles';
import { ListField } from './ListField';

const AMENITY_SUGGESTIONS = DEFAULT_SPACE_AMENITIES.map((amenity) => amenity.label);

/** Primeira mensagem de erro de uma lista: da lista inteira ou de um dos itens */
function listError(error: Merge<FieldError, (FieldError | undefined)[]> | undefined): string | undefined {
  if (!error) return undefined;
  if (error.message) return error.message;
  return Array.isArray(error) ? error.find((item) => item?.message)?.message : undefined;
}

function Text({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1.5 block text-xs font-bold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-erro`} role="alert" className="mt-1 text-[11px] text-red-800">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-dica`} className="mt-1 text-[11px] text-semispe-blue-dark/60">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** Cadastro (initial = null) ou edição de um espaço */
export function AdminSpaceForm({
  initial,
  busy,
  onSubmit,
  onCancel,
}: {
  initial: AdminSpace | null;
  busy: boolean;
  onSubmit: (input: SpaceInput) => Promise<boolean>;
  onCancel: () => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<SpaceFormData>({
    resolver: zodResolver(spaceFormSchema),
    defaultValues: {
      name: initial?.name ?? '',
      description: initial?.description ?? '',
      location: initial?.location ?? '',
      capacity: initial?.capacity ?? (undefined as unknown as number),
      photoUrls: initial?.photoUrls ?? [],
      equipment: initial?.equipment ?? [],
      amenities: initial?.amenities ?? [],
    },
  });
  const described = (id: string, error?: unknown, hint?: boolean) =>
    error ? `${id}-erro` : hint ? `${id}-dica` : undefined;
  return (
    <form
      noValidate
      onSubmit={handleSubmit((form) => onSubmit(toSpaceInput(form)))}
      className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-semispe-blue-dark/10 sm:p-8"
      aria-labelledby="space-form-title"
    >
      <h2 id="space-form-title" className="text-xl font-black">
        {initial ? `Editar ${initial.name}` : 'Novo espaço'}
      </h2>
      <fieldset disabled={busy} className="mt-6 grid gap-5 sm:grid-cols-2">
        <Text id="space-name" label="Nome" error={errors.name?.message}>
          <input
            id="space-name"
            {...register('name')}
            maxLength={150}
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={described('space-name', errors.name)}
            className={cn(fieldClass, errors.name && 'ring-red-700/50')}
          />
        </Text>
        <Text id="space-capacity" label="Capacidade (pessoas)" error={errors.capacity?.message}>
          <input
            id="space-capacity"
            type="number"
            inputMode="numeric"
            min={1}
            step={1}
            {...register('capacity', { valueAsNumber: true })}
            aria-invalid={errors.capacity ? true : undefined}
            aria-describedby={described('space-capacity', errors.capacity)}
            className={cn(fieldClass, errors.capacity && 'ring-red-700/50')}
          />
        </Text>
        <div className="sm:col-span-2">
          <Text
            id="space-location"
            label="Localização"
            error={errors.location?.message}
            hint="Opcional. Onde o espaço fica no Parque, por exemplo: Bloco A, 2º andar."
          >
            <input
              id="space-location"
              {...register('location')}
              maxLength={150}
              aria-invalid={errors.location ? true : undefined}
              aria-describedby={described('space-location', errors.location, true)}
              className={cn(fieldClass, errors.location && 'ring-red-700/50')}
            />
          </Text>
        </div>
        <div className="sm:col-span-2">
          <Text id="space-description" label="Descrição" error={errors.description?.message} hint="Opcional.">
            <textarea
              id="space-description"
              rows={3}
              maxLength={5000}
              {...register('description')}
              aria-invalid={errors.description ? true : undefined}
              aria-describedby={described('space-description', errors.description, true)}
              className={cn(fieldClass, 'resize-y', errors.description && 'ring-red-700/50')}
            />
          </Text>
        </div>
        <div className="sm:col-span-2">
          <Controller
            control={control}
            name="amenities"
            render={({ field }) => (
              <ListField
                id="space-amenities"
                label="Comodidades"
                values={field.value}
                onChange={field.onChange}
                suggestions={AMENITY_SUGGESTIONS}
                looseMatch
                placeholder="Outra comodidade, ex.: Copa"
                hint="Marque as comodidades padrão ou adicione outras. São apenas informativas."
                error={listError(errors.amenities)}
              />
            )}
          />
        </div>
        <div className="sm:col-span-2">
          <Controller
            control={control}
            name="equipment"
            render={({ field }) => (
              <ListField
                id="space-equipment"
                label="Equipamentos"
                values={field.value}
                onChange={field.onChange}
                placeholder="Ex.: Projetor"
                hint="Podem ser solicitados pelas pessoas na reserva."
                error={listError(errors.equipment)}
              />
            )}
          />
        </div>
        <div className="sm:col-span-2">
          <Controller
            control={control}
            name="photoUrls"
            render={({ field }) => (
              <ListField
                id="space-photos"
                label="Fotos"
                values={field.value}
                onChange={field.onChange}
                placeholder="https://"
                hint="Links das imagens, começando com http:// ou https://."
                error={listError(errors.photoUrls)}
              />
            )}
          />
        </div>
      </fieldset>
      <div className="mt-8 flex flex-wrap justify-end gap-3">
        <button type="button" className={secondaryButtonClass} onClick={onCancel} disabled={busy}>
          Cancelar
        </button>
        <button type="submit" className={primaryButtonClass} disabled={busy}>
          {busy ? 'Salvando…' : initial ? 'Salvar alterações' : 'Cadastrar espaço'}
        </button>
      </div>
    </form>
  );
}
