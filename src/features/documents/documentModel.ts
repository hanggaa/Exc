import type {
  AppState,
  BinaryFiles,
  ExcalidrawInitialDataState,
} from "@excalidraw/excalidraw/types";

export const DOCUMENT_SCHEMA_VERSION = 1 as const;
export const DEFAULT_DOCUMENT_TITLE = "Untitled drawing";
export const MAX_DOCUMENT_TITLE_LENGTH = 120;

export interface PersistedExcalidrawScene {
  elements: NonNullable<ExcalidrawInitialDataState["elements"]>;
  appState: NonNullable<ExcalidrawInitialDataState["appState"]>;
  files: BinaryFiles;
}

export interface DocumentRecord {
  schemaVersion: typeof DOCUMENT_SCHEMA_VERSION;
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  scene: PersistedExcalidrawScene;
}

export function normalizeTitle(title: string): string {
  const normalized = title.trim();
  return normalized
    ? normalized.slice(0, MAX_DOCUMENT_TITLE_LENGTH)
    : DEFAULT_DOCUMENT_TITLE;
}

export function createEmptyScene(): PersistedExcalidrawScene {
  return {
    elements: [],
    appState: {},
    files: {},
  };
}

const PERSISTED_APP_STATE_KEYS = [
  "theme",
  "viewBackgroundColor",
  "scrollX",
  "scrollY",
  "zoom",
  "gridSize",
  "gridStep",
  "gridModeEnabled",
  "objectsSnapModeEnabled",
  "currentItemStrokeColor",
  "currentItemBackgroundColor",
  "currentItemFillStyle",
  "currentItemStrokeWidth",
  "currentItemStrokeStyle",
  "currentItemRoughness",
  "currentItemOpacity",
  "currentItemFontFamily",
  "currentItemFontSize",
  "currentItemTextAlign",
  "currentItemStartArrowhead",
  "currentItemEndArrowhead",
  "exportBackground",
  "exportEmbedScene",
  "exportWithDarkMode",
  "exportScale",
] as const satisfies readonly (keyof AppState)[];

export function toPersistedScene(
  elements: PersistedExcalidrawScene["elements"],
  appState: Partial<AppState>,
  files: BinaryFiles,
): PersistedExcalidrawScene {
  const persistedAppState: Record<string, unknown> = {};
  for (const key of PERSISTED_APP_STATE_KEYS) {
    const value = appState[key];
    if (value !== undefined) persistedAppState[key] = structuredClone(value);
  }

  return {
    elements: structuredClone(elements),
    appState: persistedAppState as PersistedExcalidrawScene["appState"],
    files: structuredClone(files),
  };
}

export function createDocument({
  id,
  now,
  title = DEFAULT_DOCUMENT_TITLE,
}: {
  id: string;
  now: number;
  title?: string;
}): DocumentRecord {
  return {
    schemaVersion: DOCUMENT_SCHEMA_VERSION,
    id,
    title: normalizeTitle(title),
    createdAt: now,
    updatedAt: now,
    scene: createEmptyScene(),
  };
}

export function duplicateDocument(
  source: DocumentRecord,
  { id, now }: { id: string; now: number },
): DocumentRecord {
  return {
    ...structuredClone(source),
    id,
    title: normalizeTitle(`${source.title} copy`),
    createdAt: now,
    updatedAt: now,
    scene: structuredClone(source.scene),
  };
}
