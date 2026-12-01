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

/** Subset of the `hassFormatters` context. */
export interface HassFormatters {
  formatEntityStateToParts(stateObj: HassEntity): { type: "value" | "literal" | "unit"; value: string }[];
}
