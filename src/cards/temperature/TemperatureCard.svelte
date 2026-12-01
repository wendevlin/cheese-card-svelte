<script lang="ts">
  import { Badge, type BadgeVariant } from "$lib/components/ui/badge";
  import * as Card from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { CardStrings } from "../../lib/card-strings.svelte";
  import { DEFAULT_CHEESE } from "../../lib/cheeses";
  import type { HassFormatters, HassStates } from "../../lib/hass";
  import { format } from "../../lib/localize";
  import type { TemperatureCardConfig } from "./config";
  import { scalePosition, storageRange, type Verdict, verdictOf } from "./temperature";

  // Set from outside, see card.ts and mount-card.ts. Raw: the states are a
  // big object that is replaced, never changed.
  let config = $state.raw<TemperatureCardConfig>({ type: "custom:cheese-temperature-card" });
  let language = $state<string>();
  let states = $state.raw<HassStates>();
  let formatters = $state.raw<HassFormatters>();

  export const setConfig = (value: TemperatureCardConfig): void => {
    config = value;
  };
  export const setLanguage = (value: string): void => {
    language = value;
  };
  export const setStates = (value: HassStates): void => {
    states = value;
  };
  export const setFormatters = (value: HassFormatters): void => {
    formatters = value;
  };

  const strings = new CardStrings("temperature", () => language);

  const VARIANTS: Record<Verdict, BadgeVariant> = {
    too_cold: "info",
    just_right: "success",
    too_warm: "warning",
  };
  const MARKERS: Record<Verdict, string> = {
    too_cold: "bg-info",
    just_right: "bg-success",
    too_warm: "bg-warning",
  };

  const cheese = $derived(config.cheese ?? DEFAULT_CHEESE);
  const stateObj = $derived(config.entity ? states?.[config.entity] : undefined);
  const unit = $derived(stateObj?.attributes.unit_of_measurement);
  const range = $derived(storageRange(cheese, unit));
  const temperature = $derived(stateObj ? Number.parseFloat(stateObj.state) : Number.NaN);
  const available = $derived(Number.isFinite(temperature));
  const verdict = $derived(available ? verdictOf(temperature, range) : undefined);

  // "9.5" and "°C", formatted like everywhere else in Home Assistant.
  const reading = $derived.by(() => {
    if (!stateObj || !available) {
      return undefined;
    }
    const parts = formatters?.formatEntityStateToParts(stateObj) ?? [
      { type: "value", value: stateObj.state },
      { type: "unit", value: unit ?? "" },
    ];
    return {
      value: parts
        .filter((part) => part.type !== "unit")
        .map((part) => part.value)
        .join("")
        .trim(),
      unit: parts.find((part) => part.type === "unit")?.value ?? "",
    };
  });

  const withUnit = (value: number): string => `${value.toLocaleString(language)} ${unit ?? "°C"}`;
</script>

<Card.Root size="sm">
  {#if !strings.current || (config.entity && !states)}
    <!-- Keeps the layout of the loaded card while it loads. -->
    <Card.Header>
      <Skeleton class="h-5 w-32" />
      <Skeleton class="h-4 w-24" />
    </Card.Header>
    <Card.Content class="flex flex-col gap-3">
      <Skeleton class="h-10 w-28" />
      <Skeleton class="h-2 w-full" />
    </Card.Content>
  {:else if !config.entity || !stateObj}
    <Card.Content class="flex items-center gap-3">
      <span class="text-3xl leading-none" aria-hidden="true">🧀</span>
      <p class="text-muted-foreground">
        {config.entity
          ? format(strings.current.entity_not_found, { entity: config.entity })
          : strings.current.no_entity}
      </p>
    </Card.Content>
  {:else}
    <Card.Header>
      <Card.Title class="flex items-center gap-2">
        <span aria-hidden="true">🧀</span>
        {strings.current[cheese]}
      </Card.Title>
      <Card.Description>{stateObj.attributes.friendly_name ?? stateObj.entity_id}</Card.Description>
      <Card.Action>
        {#if verdict}
          <Badge variant={VARIANTS[verdict]}>{strings.current[verdict]}</Badge>
        {:else}
          <Badge variant="outline">{strings.current.unavailable}</Badge>
        {/if}
      </Card.Action>
    </Card.Header>
    <Card.Content class="flex flex-col gap-3">
      <p class="text-4xl font-medium tabular-nums">
        {#if reading}
          <!-- Value and unit read left to right in every language. -->
          <span dir="ltr"
            >{reading.value}<span class="text-muted-foreground ms-1 text-xl">{reading.unit}</span></span
          >
        {:else}
          –
        {/if}
      </p>
      <!-- The text says the same, so the scale is only for the eye. -->
      <div class="bg-muted relative h-2 rounded-full" aria-hidden="true">
        <div class="bg-success/40 absolute inset-y-0 inset-x-[33.333%] rounded-full"></div>
        {#if verdict}
          <div
            class="border-card absolute top-1/2 size-4 -translate-y-1/2 rounded-full border-2 transition-[inset-inline-start] {MARKERS[
              verdict
            ]}"
            style:inset-inline-start="calc((100% - 1rem) * {scalePosition(temperature, range) / 100})"
          ></div>
        {/if}
      </div>
      <p class="text-muted-foreground text-xs">
        {format(strings.current.storage_range, { min: withUnit(range[0]), max: withUnit(range[1]) })}
      </p>
    </Card.Content>
  {/if}
</Card.Root>
