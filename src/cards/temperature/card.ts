import type { CardController } from "../../lib/lazy-card";
import { mountCard } from "../../lib/mount-card";
import type { TemperatureCardConfig } from "./config";
import TemperatureCard from "./TemperatureCard.svelte";

export const createCard = (
  host: HTMLElement,
  config?: TemperatureCardConfig,
): CardController<TemperatureCardConfig> =>
  mountCard(host, TemperatureCard, config, (card) => ({
    // All entity states, a new object on every change.
    states: card.setStates,
    // Formats states like everywhere else in Home Assistant.
    hassFormatters: card.setFormatters,
  }));
