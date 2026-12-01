import type { CardController } from "../../lib/lazy-card";
import { mountCard } from "../../lib/mount-card";
import CheeseCard from "./CheeseCard.svelte";
import type { CheeseCardConfig } from "./config";

export const createCard = (host: HTMLElement, config?: CheeseCardConfig): CardController<CheeseCardConfig> =>
  mountCard(host, CheeseCard, config);
