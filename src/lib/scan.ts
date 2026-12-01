/** Shared with the client scan form, so no server-only imports here. */
export type ScannedItem = {
  // A local id so React can key editable rows before anything is saved.
  key: string;
  name: string;
  quantity: number;
  unit: string;
  location: string;
  /** Estimated shelf life in days, from the model. */
  shelfLifeDays: number | null;
};

export type ScanResponse = { items: ScannedItem[] } | { error: string };
