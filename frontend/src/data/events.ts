import type { EventHighlight, ParkEvent } from "../models/event.model";
import { BRAND_ACCENTS } from "../models/brand.model";
import photoJornadaInova from "../assets/photos/eventos/jornada-inova-sao-luis-plateia.webp";
import photoForum from "../assets/photos/eventos/forum-cidades-digitais-plateia.webp";
import photoLancamento from "../assets/photos/eventos/inauguracao-parque-painel.webp";
import photoGameJam from "../assets/photos/eventos/global-game-jam-2026-participantes.webp";
import photoHackathon from "../assets/photos/eventos/hackathon-do-mercado-equipes.webp";

// Eventos realizados, do mais recente ao mais antigo, com as fotos enviadas pela
// SEMISPE (datas tiradas das próprias fotos e dos banners dos eventos)
export const DEFAULT_EVENT_HIGHLIGHTS: EventHighlight[] = [
  {
    id: "evento-jornada-inova",
    title: "Jornada Inova São Luís",
    date: "19/09/2026",
    category: "Capacitação",
    accent: BRAND_ACCENTS.verde,
    image: photoJornadaInova,
    imageAlt: "Plateia acompanha uma palestra da Jornada Inova São Luís",
  },
  {
    id: "evento-forum-cidades",
    title: "Fórum de Cidades Digitais e Inteligentes",
    date: "20/08/2026",
    category: "Fórum",
    accent: BRAND_ACCENTS.azul,
    image: photoForum,
    imageAlt: "Plateia do Fórum de Cidades Digitais e Inteligentes",
  },
  {
    id: "evento-lancamento",
    title: "Lançamento do Parque Tecnológico",
    date: "17/03/2026",
    category: "Lançamento",
    accent: BRAND_ACCENTS.amarelo,
    image: photoLancamento,
    imageAlt:
      "Painel de convidados no palco do lançamento do Parque Tecnológico de São Luís",
  },
  {
    id: "evento-global-game-jam",
    title: "Global Game Jam 2026",
    date: "30/01 a 01/02/2026",
    category: "Game Jam",
    accent: BRAND_ACCENTS.verdePetroleo,
    image: photoGameJam,
    imageAlt:
      "Participantes da Global Game Jam 2026 reunidos no Parque Tecnológico",
  },
  {
    id: "evento-hackathon-mercado",
    title: "Hackathon do Mercado",
    date: "20 e 21/01/2026",
    category: "Hackathon",
    accent: BRAND_ACCENTS.verdeOliva,
    image: photoHackathon,
    imageAlt:
      "Equipes programam em seus notebooks durante o Hackathon do Mercado",
  },
];

const details: Record<
  string,
  Pick<ParkEvent, "startsOn" | "endsOn" | "description">
> = {
  "evento-jornada-inova": {
    startsOn: "2026-09-19",
    endsOn: "2026-09-19",
    description:
      "Capacitação e troca de conhecimentos na Jornada Inova São Luís, um dos encontros que movimentam o ecossistema de inovação do Parque.",
  },
  "evento-forum-cidades": {
    startsOn: "2026-08-20",
    endsOn: "2026-08-20",
    description:
      "Um encontro dedicado às cidades digitais e inteligentes, aproximando pessoas e iniciativas ligadas à inovação e à transformação das cidades.",
  },
  "evento-lancamento": {
    startsOn: "2026-03-17",
    endsOn: "2026-03-17",
    description:
      "Registro do lançamento do Parque Tecnológico de São Luís, reunindo convidados e parceiros para apresentar esse espaço de conexão do ecossistema de inovação.",
  },
  "evento-global-game-jam": {
    startsOn: "2026-01-30",
    endsOn: "2026-02-01",
    description:
      "Participantes reunidos para uma jornada de criação de jogos na Global Game Jam 2026. Confira o registro desse encontro no Parque Tecnológico.",
  },
  "evento-hackathon-mercado": {
    startsOn: "2026-01-20",
    endsOn: "2026-01-21",
    description:
      "Equipes reunidas para colaborar, programar e desenvolver ideias no Hackathon do Mercado, parte da trajetória de eventos do Parque.",
  },
};

/** Acervo já publicado na home. Não há programação, palestrantes ou inscrições cadastrados. */
export const EVENT_CATALOG: readonly ParkEvent[] = DEFAULT_EVENT_HIGHLIGHTS.map(
  (event) => ({
    ...event,
    ...details[event.id],
    location: "Parque Tecnológico de São Luís · Trapiche Santo Ângelo",
    program: [],
    speakers: [],
  }),
);
