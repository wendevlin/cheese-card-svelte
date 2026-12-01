/** Subset of an entity state of Home Assistant (`HassEntity`). */
export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: {
    friendly_name?: string;
    unit_of_measurement?: string;
    device_class?: string;
  };
}

/** The `states` context: all entity states by entity ID. */
export type HassStates = Record<string, HassEntity | undefined>;

/** Asks Home Assistant to open the more-info dialog of an entity, like other cards do on click. */
export const openMoreInfo = (from: HTMLElement, entityId: string): void => {
  from.dispatchEvent(
    new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }),
  );
};

/** Subset of the `hassFormatters` context. */
export interface HassFormatters {
  /** Formats `state`, or the state of `stateObj`, like Home Assistant shows that entity. */
  formatEntityStateToParts(
    stateObj: HassEntity,
    state?: string,
  ): { type: "value" | "literal" | "unit"; value: string }[];
}
