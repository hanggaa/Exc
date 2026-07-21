import Dexie, { type EntityTable } from "dexie";
import type { DocumentRecord } from "./documentModel";

export interface SettingRecord {
  key: string;
  value: unknown;
}

export class ExcDatabase extends Dexie {
  documents!: EntityTable<DocumentRecord, "id">;
  settings!: EntityTable<SettingRecord, "key">;

  constructor(name = "exc-local-workspace") {
    super(name);
    this.version(1).stores({
      documents: "&id, updatedAt, title",
      settings: "&key",
    });
  }
}

export function createDatabaseName(baseUrl: string) {
  return `exc-local-workspace:${encodeURIComponent(baseUrl)}`;
}

export const database = new ExcDatabase(createDatabaseName(import.meta.env.BASE_URL));
