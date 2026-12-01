import { defineCheeseCard } from "./cards/cheese";
import { defineTemperatureCard } from "./cards/temperature";

// The entry point only registers the cards. Their implementations, editors and
// translations are separate chunks, loaded when a dashboard or editor needs them.
defineCheeseCard();
defineTemperatureCard();

console.info(
  `%c CHEESE-CARD %c ${__CARD_VERSION__} `,
  "color: #3d2c00; background: #ffc83d; font-weight: 700;",
  "color: #3d2c00; background: white; font-weight: 700;",
);
