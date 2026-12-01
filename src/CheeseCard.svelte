<script lang="ts">
  import * as Card from "$lib/components/ui/card";
  import { Skeleton } from "$lib/components/ui/skeleton";
  import { type CheeseCardConfig, cheeseOf } from "./config";
  import { loadTranslations, type Strings } from "./lib/localize";

  // Set from outside, see card.ts. Lovelace sets the config before the card
  // is added to the page.
  let config = $state<CheeseCardConfig>({ type: "custom:cheese-card" });
  let language = $state<string>();
  let strings = $state<Strings<"card">>();

  export const setConfig = (value: CheeseCardConfig): void => {
    config = value;
  };
  export const setLanguage = (value: string): void => {
    language = value;
  };

  // Loads the strings again when the language changes. Translations fall back
  // to English, so this only fails if even English can't be fetched.
  $effect(() => {
    if (!language) {
      return;
    }
    let current = true;
    loadTranslations("card", language).then(
      (loaded) => {
        if (current) {
          strings = loaded;
        }
      },
      (err) => console.warn("[cheese-card] Failed to load the translations", err),
    );
    return () => {
      current = false;
    };
  });

  const name = $derived(strings?.[cheeseOf(config)]);
  const showName = $derived(config.show_name ?? true);
</script>

<Card.Root size="sm">
  <Card.Content class="flex items-center gap-4">
    {#if showName}
      <span class="text-5xl leading-none" aria-hidden="true">🧀</span>
      {#if name}
        <Card.Title class="text-lg">{name}</Card.Title>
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
