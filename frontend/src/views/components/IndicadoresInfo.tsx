/** Bloco informativo fixo no pé do menu lateral de Indicadores (e no fim da página no mobile) */
export function IndicadoresInfo() {
  return (
    <div className="rounded-2xl bg-semispe-surface p-4 ring-1 ring-semispe-blue-dark/8">
      <p className="text-[11px] font-black uppercase tracking-wider text-semispe-teal">
        Fonte dos dados
      </p>
      <p className="mt-1 text-xs leading-relaxed text-semispe-blue-dark/75">
        Rede de sensores integrados ao Parque Tecnológico de São Luís (SEMISPE).
      </p>
    </div>
  );
}
