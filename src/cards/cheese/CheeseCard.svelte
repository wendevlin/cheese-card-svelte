<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { CardStrings, STRINGS_LOAD_ERROR } from "../../lib/card-strings.svelte";
  import { DEFAULT_CHEESE } from "../../lib/cheeses";
  import type { CheeseCardConfig } from "./config";

  // Set from outside, see mount-card.ts. Lovelace sets the config before the
  // card is added to the page.
  let config = $state.raw<CheeseCardConfig>({ type: "custom:cheese-card" });
  let language = $state<string>();

  export const setConfig = (value: CheeseCardConfig): void => {
    config = value;
  };
  export const setLanguage = (value: string): void => {
    language = value;
  };

  const strings = new CardStrings("cheese", () => language);

  const name = $derived(strings.current?.[config.cheese ?? DEFAULT_CHEESE]);
  const showName = $derived(config.show_name ?? true);
</script>

<Card.Root size="sm">
  <!-- Wraps the name below the cheese when the card is narrow. -->
  <Card.Content class="flex flex-wrap items-center gap-x-4 gap-y-2">
    {#if strings.failed}
      <p class="text-destructive">{STRINGS_LOAD_ERROR}</p>
    {:else if showName}
      <span class="text-5xl leading-none" aria-hidden="true">🧀</span>
      {#if name}
        <Card.Title class="min-w-0 text-lg wrap-break-word">{name}</Card.Title>
      {:else}
        <!-- Keeps the layout of the loaded card while the name loads. -->
        <Skeleton class="h-5 w-32" />
      {/if}
    {:else}
      <!-- Without the name next to it, the cheese is labeled with it. -->
      <span class="text-5xl leading-none" role="img" aria-label={name}>🧀</span>
    {/if}
  </Card.Content>
</Card.Root>
